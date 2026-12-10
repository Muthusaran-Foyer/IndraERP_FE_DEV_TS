import { create } from 'zustand';
import { GoodsInward } from '@/types/trading';
import { storeGoodsInwardService } from '@/services/store/storeServices';
import { resolveApprovalStatus } from '@/utils/approvalStatusUtils';

interface GoodsInwardState {
  goodsInwards: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    giCode?: string;
    supplierName?: string;
    store_id?: string;
    storeId?: string;
    scNo?: string;
    supplierInvoiceNo?: string;
    poCode?: string;
    approvalstatus?: string;
  };

  setFilters: (filters: Partial<GoodsInwardState['filters']>) => void;
  setPage: (page: number) => void;
  fetchGoodsInwards: (search?: string) => Promise<void>;
  deleteGoodsInward: (id: string) => Promise<any>;
}

export const useGoodsInwardStore = create<GoodsInwardState>((set, get) => ({
  goodsInwards: [],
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

  fetchGoodsInwards: async (search?: string) => {
    set({ loading: true });
    try {
      const page = get().page;
      const currentFilters = get().filters;

      const searchQuery = search !== undefined ? search : currentFilters.searchQuery;

      const serviceFilters: any = {
        searchQuery,
        giCode: currentFilters.giCode,
        supplierName: currentFilters.supplierName,
        store_id: currentFilters.store_id || currentFilters.storeId,
        storeId: currentFilters.store_id || currentFilters.storeId,
        scNo: currentFilters.scNo,
        supplierInvoiceNo: currentFilters.supplierInvoiceNo,
        poCode: currentFilters.poCode,
        approvalstatus: currentFilters.approvalstatus,
      };

      if (currentFilters.dateFrom) {
        serviceFilters.from = currentFilters.dateFrom.toISOString().split('T')[0];
      }
      if (currentFilters.dateTo) {
        serviceFilters.to = currentFilters.dateTo.toISOString().split('T')[0];
      }

      const response = await storeGoodsInwardService.getAll(page, serviceFilters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = rawData.map((item: any) => {
        const itemsList = item.TblGoodsinwardheaderinTblGoodsinwarddetailStore || item.items || [];
        const calculatedVal = itemsList.reduce((sum: number, det: any) => {
          const qty = Number(det.gd_gi_quantity || 0);
          const price = Number(det.gd_unit_price || 0);
          return sum + (qty * price);
        }, 0);

        const storeId = String(
          item.gi_store_code?.id ||
          (typeof item.gi_store_code !== 'object' ? item.gi_store_code : '') ||
          item.store_id ||
          item.storeId ||
          ''
        );

        return {
          id: String(item.id || ''),
          giCode: item.gi_code || item.giCode || '',
          giDate: item.gi_date || item.giDate || '',
          scNo: item.gi_challan_no || item.s_schedule_id || item.scNo || '',
          supplierInvoiceNo: item.gi_challan_no || item.supplierInvoiceNo || '',
          supplierName: item.gi_supplier_code?.com_name || item.gi_supplier_code?.com_displayname || item.gi_supplier_code?.name || item.supplierName || 'Unknown',
          storeName: item.gi_store_code?.sm_name || item.gi_store_code?.name || item.gi_store_code?.store_name || item.gi_store_code?.sm_store_name || item.storeName || '',
          storeId,
          store_id: storeId,
          poCode: item.gi_po_code?.po_code || String(item.gi_po_code || '') || item.poCode || '',
          poDate: item.gi_po_date || item.poDate || '',
          totalValue: Number(item.totalValue || calculatedVal || 0),
          status: resolveApprovalStatus(item),
          raw: item,
          items: itemsList.map((det: any) => {
            return {
              id: String(det.id || ''),
              sNo: Number(det.gd_id || 0),
              articleNo: String(det.gd_product_id?.id || det.gd_product_id || det.gd_article_no || ''),
              productName: det.gd_product_id?.p_name || det.gd_product_id?.p_description || det.productName || '',
              uom: det.gd_uom || 'PCS',
              unitPrice: Number(det.gd_unit_price || 0),
              lotNo: det.gd_lot_no || '',
              poQty: Number(det.gd_po_quantity || 0),
              challanQty: Number(det.gd_challan_qty || 0),
              giQty: Number(det.gd_gi_quantity || 0),
              balanceQty: Number(det.gd_balance_qty || 0)
            };
          })
        };
      });

      let finalMapped = mapped;
      const targetStore = currentFilters.store_id || currentFilters.storeId;
      if (targetStore && targetStore !== 'all') {
        finalMapped = finalMapped.filter((item: any) =>
          String(item.storeId || '').trim() === String(targetStore).trim() ||
          String(item.raw?.gi_store_code?.id || item.raw?.gi_store_code || '').trim() === String(targetStore).trim()
        );
      }

      if (currentFilters.supplierInvoiceNo) {
        finalMapped = finalMapped.filter((item: any) =>
          String(item.supplierInvoiceNo || '').toLowerCase().includes(String(currentFilters.supplierInvoiceNo).toLowerCase())
        );
      }

      set({
        goodsInwards: finalMapped,
        totalRecords: targetStore && targetStore !== 'all' ? finalMapped.length : (response?.count || mapped.length),
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store Goods Inwards:', error);
      set({ goodsInwards: [], totalRecords: 0, loading: false });
    }
  },

  deleteGoodsInward: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeGoodsInwardService.delete(id);
      await get().fetchGoodsInwards();
      return res;
    } catch (error) {
      console.error('Failed to delete store Goods Inward:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
