import { create } from 'zustand';
import { StoreSupplierCreditNote } from '@/types/trading';
import { storeCreditNoteService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

export interface StoreDebitNoteRecord {
  id: string;
  scnCode: string;
  scnDate: string;
  storeName: string;
  adjustmentNo: string;
  adjustment_no?: string;
  stockAdjustmentId: string;
  stockAdjustmentStatus: string;
  totalItems: number | string;
  total_items?: number | string;
  createdBy: string;
  created_by?: string;
  sign?: string;
  quantity?: string | number;
  currentStock?: string;
  updatedStock?: string;
  differenceQty?: string;
  rawItem: any;
  raw?: any;
}

interface StoreCreditNoteState {
  notes: StoreDebitNoteRecord[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    approvalstatus?: string;
  };
  
  setFilters: (filters: { searchQuery: string; approvalstatus?: string }) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  fetchNotes: () => Promise<void>;
  deleteNote: (id: string) => Promise<any>;
}

export const useStoreCreditNoteStore = create<StoreCreditNoteState>((set, get) => ({
  notes: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
  },

  setFilters: (filters) => {
    set({ filters, page: 1 });
  },

  setPage: (page) => {
    set({ page });
  },

  setPageSize: (pageSize) => {
    set({ pageSize, page: 1 });
  },

  fetchNotes: async () => {
    set({ loading: true });
    try {
      const response = await storeCreditNoteService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);
      const count = response?.count ?? response?.data?.count ?? (Array.isArray(rawData) ? rawData.length : 0);

      const mapped: StoreDebitNoteRecord[] = rawData.map((item: any) => {
        const detailsList = Array.isArray(item.TblScnheaderinTblScndetailsStore) ? item.TblScnheaderinTblScndetailsStore : [];
        const details = detailsList.length > 0 ? detailsList[0] : null;

        const storeObj = typeof item.store_id === 'object' ? item.store_id : null;
        const adjObj = typeof item.stock_adjustment_id === 'object' ? item.stock_adjustment_id : null;

        const smName = storeObj?.sm_name || item.store_name || item.storeName || 'Main Store';
        
        // Map adjustment_no properly
        const rawAdjNo = 
          item.adjustment_no ??
          adjObj?.adjustment_no ??
          item.stock_adjustment_no ??
          item.adj_no ??
          adjObj?.adj_no ??
          null;

        let adjDisplay = '-';
        if (rawAdjNo !== null && rawAdjNo !== undefined && rawAdjNo !== '') {
          adjDisplay = String(rawAdjNo);
        } else if (adjObj?.id) {
          adjDisplay = `#${adjObj.id}`;
        } else if (item.stock_adjustment_id && typeof item.stock_adjustment_id !== 'object') {
          adjDisplay = `#${item.stock_adjustment_id}`;
        }

        const adjStatus = adjObj?.status || 'Approved';

        // Map total_items
        const totalItemsVal = item.total_items ?? (detailsList.length > 0 ? detailsList.length : (item.quantity ?? 1));

        // Map created_by
        let createdByVal = '-';
        if (typeof item.created_by === 'object' && item.created_by !== null) {
          createdByVal = item.created_by.username || item.created_by.first_name || item.created_by.name || (item.created_by.id ? `User #${item.created_by.id}` : '-');
        } else if (typeof item.created_by === 'string' && item.created_by.trim() !== '') {
          createdByVal = item.created_by;
        } else if (typeof item.created_by === 'number') {
          createdByVal = `User #${item.created_by}`;
        } else if (item.created_by_username || item.creator_name) {
          createdByVal = item.created_by_username || item.creator_name;
        }

        const signVal = details?.sign || (parseFloat(item.total_increase_qty || '0') > 0 ? '+' : '-');
        const qtyVal = details?.quantity ?? totalItemsVal;
        const curStock = details?.current_stock ?? '0.000';
        const updStock = details?.updated_stock ?? '0.000';
        const diffQty = details?.difference_qty ?? item.total_increase_qty ?? '0.000';

        return {
          id: String(item.id || ''),
          scnCode: item.scn_code || '',
          scnDate: item.scn_date || '',
          storeName: smName,
          adjustmentNo: adjDisplay,
          adjustment_no: adjDisplay,
          stockAdjustmentId: adjDisplay,
          stockAdjustmentStatus: adjStatus,
          totalItems: totalItemsVal,
          total_items: totalItemsVal,
          createdBy: createdByVal,
          created_by: createdByVal,
          sign: signVal,
          quantity: qtyVal,
          currentStock: curStock,
          updatedStock: updStock,
          differenceQty: diffQty,
          rawItem: item,
          raw: item
        };
      });

      set({ 
        notes: mapped, 
        totalRecords: count,
        loading: false 
      });
    } catch (error) {
      console.error('Failed to fetch store debit notes:', error);
      set({ loading: false });
    }
  },

  deleteNote: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeCreditNoteService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchNotes();
      } else {
        set((state) => ({
          notes: state.notes.filter(n => String(n.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store debit note:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
