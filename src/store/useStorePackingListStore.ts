import { create } from 'zustand';
import { storePackingListService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

interface StorePackingListState {
  packingLists: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    from?: string;
    to?: string;
    startDate?: string;
    endDate?: string;
    customer?: number | string;
    customerId?: any;
    supplier?: number | string;
    supplierId?: any;
    order?: string;
    orderNo?: string;
    code?: string;
    plCode?: string;
    pl_code?: string;
    customerNames?: string[];
    salesPersons?: string[];
    approvalstatus?: string;
    status?: string;
    [key: string]: any;
  };
  
  setFilters: (filters: any, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchPackingLists: () => Promise<void>;
  deletePackingList: (id: string | number) => Promise<any>;
}

export const useStorePackingListStore = create<StorePackingListState>((set, get) => ({
  packingLists: [],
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

  fetchPackingLists: async () => {
    set({ loading: true });
    try {
      const response = await storePackingListService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []));

      const mapped = rawData.map((item: any) => {
        const details = item.PD_PIDinTblPackingListStore || item.items || item.details || [];
        const cust = item.pl_customer_name || item.pl_customer_id || item.customer;
        let customerName = '-';
        if (typeof cust === 'object' && cust !== null) {
          customerName = cust.com_displayname || cust.com_name || cust.com_code || cust.id || '-';
        } else if (cust) {
          customerName = String(cust);
        }

        const orderNo =
          typeof item.pl_order_no === 'object' && item.pl_order_no !== null
            ? item.pl_order_no.so_code || item.pl_order_no.id || '-'
            : item.pl_order_no || '-';

        return {
          id: item.id,
          pl_id: item.id,
          packingListId: String(item.id || ''),
          pl_code: item.pl_code || '',
          plCode: item.pl_code || '',
          pl_date: item.pl_date || item.created_date || '',
          plDate: item.pl_date || item.created_date || '',
          pl_customer_id: item.pl_customer_id,
          customerName,
          pl_customer_name: customerName,
          pl_shipment_code: item.pl_shipment_code || '',
          shipmentCode: item.pl_shipment_code || '',
          pl_order_no: item.pl_order_no,
          orderNo,
          pl_remarks: item.pl_remarks || '',
          remarks: item.pl_remarks || '',
          approvalstatus: item.approvalstatus || 'PENDING',
          items: details,
          PD_PIDinTblPackingListStore: details,
          rawItem: item,
        };
      });

      let finalMapped = mapped;
      const q = (get().filters.searchQuery || '').trim().toLowerCase();
      if (q) {
        finalMapped = mapped.filter((item: any) =>
          (item.pl_code && item.pl_code.toLowerCase().includes(q)) ||
          (item.customerName && item.customerName.toLowerCase().includes(q)) ||
          (item.orderNo && String(item.orderNo).toLowerCase().includes(q)) ||
          (item.pl_shipment_code && item.pl_shipment_code.toLowerCase().includes(q)) ||
          (item.pl_remarks && item.pl_remarks.toLowerCase().includes(q))
        );
      }

      set({
        packingLists: finalMapped,
        totalRecords: q ? finalMapped.length : (response?.count ?? response?.total ?? mapped.length),
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store packing lists:', error);
      set({ loading: false });
    }
  },

  deletePackingList: async (id) => {
    set({ loading: true });
    try {
      const cleanId = typeof id === 'string' && id.includes('-') ? id.split('-')[0] : id;
      const numericId = Number(cleanId);
      const pkId = !isNaN(numericId) && numericId > 0 ? numericId : cleanId;

      const res: any = await storePackingListService.delete(pkId);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchPackingLists();
      } else {
        set((state) => ({
          packingLists: state.packingLists.filter(p => String(p.id) !== String(pkId) && String(p.packingListId) !== String(pkId)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store packing list:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
