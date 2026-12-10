import { create } from 'zustand';
import { SupplierSchedule } from '@/types/trading';
import { storeSupplierScheduleService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

interface SupplierScheduleState {
  schedules: SupplierSchedule[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    scheduleCode?: string;
    supplierName?: string;
    approvalstatus?: string;
  };
  
  setFilters: (filters: Partial<SupplierScheduleState['filters']>) => void;
  setPage: (page: number) => void;
  fetchSchedules: () => Promise<void>;
  deleteSchedule: (id: string) => Promise<any>;
}

export const useSupplierScheduleStore = create<SupplierScheduleState>((set, get) => ({
  schedules: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
  },

  setFilters: (filters) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
      page: 1,
    }));
  },

  setPage: (page) => {
    set({ page });
  },

  fetchSchedules: async () => {
    set({ loading: true });
    try {
      const page = get().page;
      const currentFilters = get().filters;

      const serviceFilters: any = {
        searchQuery: currentFilters.searchQuery,
        scheduleCode: currentFilters.scheduleCode,
        supplierName: currentFilters.supplierName,
        approvalstatus: currentFilters.approvalstatus,
      };

      if (currentFilters.dateFrom) {
        serviceFilters.dateFrom = currentFilters.dateFrom;
      }
      if (currentFilters.dateTo) {
        serviceFilters.dateTo = currentFilters.dateTo;
      }

      const response = await storeSupplierScheduleService.getAll(page, serviceFilters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      let mapped = rawData.map((item: any) => {
        let supplierName = '-';
        if (item.ssch_supplier_id && typeof item.ssch_supplier_id === 'object') {
          supplierName = item.ssch_supplier_id.com_name || item.ssch_supplier_id.com_displayname || item.ssch_supplier_id.name || '-';
        } else if (item.ssch_order_id?.so_supplier_id && typeof item.ssch_order_id.so_supplier_id === 'object') {
          supplierName = item.ssch_order_id.so_supplier_id.com_name || item.ssch_order_id.so_supplier_id.com_displayname || item.ssch_order_id.so_supplier_id.name || '-';
        } else if (item.supplier_name) {
          supplierName = typeof item.supplier_name === 'object' 
            ? item.supplier_name.com_name || item.supplier_name.com_displayname || item.supplier_name.name 
            : String(item.supplier_name);
        } else if (item.po_no && typeof item.po_no === 'object' && item.po_no.po_supplierkey) {
          supplierName = typeof item.po_no.po_supplierkey === 'object'
            ? item.po_no.po_supplierkey.com_name || item.po_no.po_supplierkey.com_displayname || item.po_no.po_supplierkey.name || '-'
            : String(item.po_no.po_supplierkey);
        } else if (item.po_supplierkey) {
          supplierName = typeof item.po_supplierkey === 'object'
            ? item.po_supplierkey.com_name || item.po_supplierkey.com_displayname || item.po_supplierkey.name
            : String(item.po_supplierkey);
        }

        const poNo = item.ssch_order_id?.so_sup_scno || 
          item.ssch_order_id?.so_code || 
          item.po_no?.po_code || 
          item.po_code || 
          item.po_number || 
          (item.po_no !== undefined && item.po_no !== null ? String(item.po_no) : '-');

        const poDate = item.pd_date || item.po_schdate || item.ssch_order_id?.so_sup_sc_date || item.po_date || item.po_no?.po_date || item.po_no?.created_date || null;
        const scheduleDate = item.po_schdate || item.sup_sh_date || item.pd_date || item.schedule_date || item.sh_date || null;

        return {
          id: String(item.id || ''),
          scheduleCode: item.schedule_code || item.sh_code || '-',
          scheduleDate: scheduleDate,
          poNo: poNo || '-',
          poDate: poDate,
          supplierName: supplierName || '-',
          poScheduleDate: scheduleDate,
          items: []
        };
      });

      const q = (currentFilters.searchQuery || '').trim().toLowerCase();
      if (q) {
        mapped = mapped.filter((item: any) => 
          (item.scheduleCode && item.scheduleCode.toLowerCase().includes(q)) ||
          (item.poNo && item.poNo.toLowerCase().includes(q)) ||
          (item.supplierName && item.supplierName.toLowerCase().includes(q))
        );
      }

      set({ 
        schedules: mapped, 
        totalRecords: q ? mapped.length : (response?.count || mapped.length),
        loading: false 
      });
    } catch (error) {
      console.error('Failed to fetch supplier schedules:', error);
      set({ loading: false });
    }
  },

  deleteSchedule: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeSupplierScheduleService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchSchedules();
      } else {
        set((state) => ({
          schedules: state.schedules.filter(s => String(s.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete supplier schedule:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
