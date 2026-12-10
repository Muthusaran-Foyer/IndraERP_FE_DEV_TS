import { create } from 'zustand';
import { ItemTransfer } from '@/types/trading';
import { storeItemTransferService } from '@/services/store/storeServices';

interface ItemTransferState {
  transfers: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    itCode?: string;
    approvalstatus?: string;
    fromStore?: string;
    toStore?: string;
    receivedBy?: string;
  };

  setFilters: (filters: Partial<ItemTransferState['filters']>) => void;
  setPage: (page: number) => void;
  fetchTransfers: (search?: string) => Promise<void>;
  deleteTransfer: (id: string) => Promise<any>;
}

export const useItemTransferStore = create<ItemTransferState>((set, get) => ({
  transfers: [],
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

  fetchTransfers: async (search?: string) => {
    set({ loading: true });
    try {
      const page = get().page;
      const currentFilters = get().filters;

      const searchQuery = search !== undefined ? search : currentFilters.searchQuery;

      const serviceFilters: any = {
        searchQuery,
        itCode: currentFilters.itCode,
        approvalstatus: currentFilters.approvalstatus,
        fromStore: currentFilters.fromStore,
        toStore: currentFilters.toStore,
        receivedBy: currentFilters.receivedBy,
      };

      if (currentFilters.dateFrom) {
        serviceFilters.from = currentFilters.dateFrom.toISOString().split('T')[0];
      }
      if (currentFilters.dateTo) {
        serviceFilters.to = currentFilters.dateTo.toISOString().split('T')[0];
      }

      const response = await storeItemTransferService.getAll(page, serviceFilters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = rawData.map((item: any) => {
        const detailsList = item.TblItemtransfersStoreinTblItemtransfersdetailsStore || item.items || [];
        return {
          id: String(item.id || ''),
          transferCode: item.it_code || item.transferCode || '',
          transferDate: item.it_transfer_date || item.transferDate || '',
          fromStore: item.it_transfer_from_store?.sm_name || item.it_transfer_from_store?.name || String(item.it_transfer_from_store || '') || item.fromStore || '',
          toStore: item.it_transfer_to_store?.sm_name || item.it_transfer_to_store?.name || String(item.it_transfer_to_store || '') || item.toStore || '',
          receivedBy: item.it_transfer_received_by || item.receivedBy || '',
          transferNote: item.it_transfer_note || item.transferNote || '',
          items: detailsList.map((det: any) => {
            return {
              id: String(det.id || ''),
              articleNo: det.gd_article_no || '',
              productName: det.td_product_id?.p_name || det.td_product_id?.p_description || det.productName || '',
              uom: det.gd_uom || 'PCS',
              transferQty: Number(det.gd_transfer_qty || 0),
              availableQty: Number(det.gd_transfer_available_qty || 0)
            };
          })
        };
      });

      set({
        transfers: mapped,
        totalRecords: response?.count || mapped.length,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store Item Transfers:', error);
      set({ transfers: [], totalRecords: 0, loading: false });
    }
  },

  deleteTransfer: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeItemTransferService.delete(id);
      await get().fetchTransfers();
      return res;
    } catch (error) {
      console.error('Failed to delete store Item Transfer:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
