import { create } from 'zustand';
import { storeScheduleService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

interface StoreScheduleState {
  schedules: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    [key: string]: any;
  };
  
  setFilters: (filters: any, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchSchedules: () => Promise<void>;
  deleteSchedule: (id: string) => Promise<any>;
}

const formatExtract = (val: any): string => {
  if (val === undefined || val === null || val === '') return '-';
  if (typeof val === 'object') {
    return val.sm_name || val.sm_code || val.com_name || val.com_displayname || val.so_code || val.code || val.name || val.label || '-';
  }
  return String(val);
};

export const useStoreScheduleStore = create<StoreScheduleState>((set, get) => ({
  schedules: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
  },

  setFilters: (newFilters, replace = false) => {
    set((state) => ({
      filters: replace ? { searchQuery: state.filters.searchQuery, ...newFilters } : { ...state.filters, ...newFilters },
      page: 1
    }));
  },

  resetFilters: () => {
    set({
      filters: {
        searchQuery: '',
      },
      page: 1
    });
  },

  setPage: (page) => {
    set({ page });
  },

  fetchSchedules: async () => {
    set({ loading: true });
    try {
      const activeFilters = get().filters;
      const response = await storeScheduleService.getAll(get().page, activeFilters);
      const rawResults = response.results || response.data?.results || response.data || (Array.isArray(response) ? response : []);
      let results = rawResults.map((item: any) => {
        const customerName = formatExtract(
          item.customer_name ||
          item.customer ||
          item.sh_order_id?.so_cutomer_id || 
          item.sh_customer_id
        );

        const supplierName = formatExtract(
          item.supplier_name ||
          item.supplier ||
          item.sh_order_id?.so_supplier_id || 
          item.sh_supplier_id
        );

        const orderNo = formatExtract(
          item.order_no ||
          item.orderNo ||
          item.sh_order_id?.so_code || 
          item.sh_order_id
        );

        const customerPoNo = formatExtract(
          item.customer_po_no ||
          item.customerPoNo ||
          item.sh_order_id?.so_cus_pono || 
          item.po_no?.so_cus_pono
        );

        const supplierPoNo = formatExtract(
          item.supplier_po_no ||
          item.supplierPoNo ||
          item.sh_order_id?.so_sup_scno || 
          item.po_no?.po_code || 
          item.po_no
        );

        const rawStore = item.sh_store_code || item.sh_store_name || item.store_name || item.store;
        const storeName = typeof rawStore === 'object' && rawStore !== null
          ? (rawStore.sm_name || rawStore.sm_code || formatExtract(rawStore))
          : (rawStore ? String(rawStore) : '-');

        const scheduleCode = typeof item.sh_code === 'object' ? formatExtract(item.sh_code) : (item.sh_code || '-');

        return {
          id: String(item.id || ''),
          scheduleDate: item.sh_date || null,
          scheduleCode: scheduleCode,
          orderNo: orderNo,
          customerPoNo: customerPoNo,
          customerName: customerName,
          supplierPoNo: supplierPoNo,
          supplierName: supplierName,
          customerScheduleDate: item.sh_date || null,
          supplierScheduleDate: item.sup_sh_date || null,
          storeName: storeName,
          totalProducts: item.total_products || (Array.isArray(item.products) ? item.products.length : 0),
          totalOrderQuantity: item.sh_order_quantity !== undefined ? Number(item.sh_order_quantity) : 0,
          totalScheduledQuantity: item.sh_sheduled_quantity !== undefined ? Number(item.sh_sheduled_quantity) : 0,
          status: item.sh_record_status || (item.sh_status ? 'Active' : 'Inactive'),
          is_despatch: item.is_despatch,
          products: item.products || [],
          raw: item
        };
      });

      const q = (activeFilters.searchQuery || '').trim().toLowerCase();
      if (q) {
        results = results.filter((item: any) => {
          return (
            (item.scheduleCode && String(item.scheduleCode).toLowerCase().includes(q)) ||
            (item.orderNo && String(item.orderNo).toLowerCase().includes(q)) ||
            (item.customerName && String(item.customerName).toLowerCase().includes(q)) ||
            (item.customerPoNo && String(item.customerPoNo).toLowerCase().includes(q)) ||
            (item.supplierName && String(item.supplierName).toLowerCase().includes(q)) ||
            (item.supplierPoNo && String(item.supplierPoNo).toLowerCase().includes(q)) ||
            (item.storeName && String(item.storeName).toLowerCase().includes(q)) ||
            (item.status && String(item.status).toLowerCase().includes(q))
          );
        });
      }

      set({
        schedules: results,
        totalRecords: q ? results.length : (response.count !== undefined ? response.count : results.length),
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store schedules:', error);
      set({ loading: false });
    }
  },

  deleteSchedule: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeScheduleService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchSchedules();
      } else {
        set((state) => ({
          schedules: state.schedules.filter(s => String(s.id) !== String(id) && s.scheduleCode !== id),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store schedule:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
