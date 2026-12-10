import { create } from 'zustand';
import { storeSupplierPriceListService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

interface SupplierPriceListState {
  priceLists: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    splCode?: string;
    supplierNames?: string[];
    approvalstatus?: string;
  };

  setFilters: (filters: Partial<SupplierPriceListState['filters']>) => void;
  setPage: (page: number) => void;
  fetchPriceLists: () => Promise<void>;
  deletePriceList: (id: string) => Promise<any>;
}

export const useStoreSupplierPriceListStore = create<SupplierPriceListState>((set, get) => ({
  priceLists: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
    dateFrom: undefined,
    dateTo: undefined,
    splCode: '',
    supplierNames: [],
  },

  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
      page: 1
    }));
  },

  setPage: (page) => {
    set({ page });
  },

  fetchPriceLists: async () => {
    set({ loading: true });
    try {
      const response = await storeSupplierPriceListService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = Array.isArray(rawData) ? rawData.map((item: any) => {
        let supplierName = '-';
        if (item.spl_supplier_key) {
          const supplierRef = item.spl_supplier_key;
          if (typeof supplierRef === 'object' && supplierRef !== null) {
            supplierName = supplierRef.com_displayname || supplierRef.com_name || supplierRef.name || '-';
          } else {
            supplierName = String(supplierRef || '-');
          }
        }

        let itemsCount = 0;
        if (item.sld_idinTblSupplierpricelistStore) {
          if (Array.isArray(item.sld_idinTblSupplierpricelistStore)) {
            itemsCount = item.sld_idinTblSupplierpricelistStore.length;
          } else if (typeof item.sld_idinTblSupplierpricelistStore === 'object' && item.sld_idinTblSupplierpricelistStore !== null) {
            itemsCount = 1;
          }
        }

        const createdDate = item.created_date
          ? (item.created_date.includes('T') ? new Date(item.created_date).toLocaleDateString('en-GB') : item.created_date)
          : '-';

        return {
          id: String(item.id || ''),
          priceListCode: item.spl_code || '-',
          supplierName,
          createdAt: createdDate,
          itemsCount
        };
      }) : [];

      set({
        priceLists: mapped,
        totalRecords: response?.count || mapped.length,
        loading: false
      });
    } catch (error) {
      console.warn('Failed to fetch store supplier price lists:', (error as Error)?.message || error);
      set({ priceLists: [], totalRecords: 0, loading: false });
    }
  },

  deletePriceList: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeSupplierPriceListService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchPriceLists();
      } else {
        set((state) => ({
          priceLists: state.priceLists.filter(p => String(p.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store supplier price list:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
