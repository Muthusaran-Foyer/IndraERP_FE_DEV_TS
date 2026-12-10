import { create } from 'zustand';
import { SupplierOffer, SupplierOfferFilters } from '@/types/agency';
import { storeSupplierOfferService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired, resolveApprovalStatus } from '@/utils/approvalStatusUtils';

interface SupplierOfferState {
  offers: SupplierOffer[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: SupplierOfferFilters;

  setFilters: (filters: Partial<SupplierOfferFilters>) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  fetchOffers: () => Promise<void>;
  deleteOffer: (id: number) => Promise<any>;
}

export const useStoreSupplierOfferStore = create<SupplierOfferState>((set, get) => ({
  offers: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
    status: 'all',
    approvalstatus: undefined,
    dateFrom: undefined,
    dateTo: undefined,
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

  setPageSize: (pageSize) => {
    set({ pageSize, page: 1 });
  },

  fetchOffers: async () => {
    set({ loading: true });
    try {
      const response = await storeSupplierOfferService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped: any[] = rawData.map((item: any) => {
        const detailItems = item.OFFER_ID_inTblOffersMasterStore || item.TblSupplierQuotationheaderinSupplierQuotationdetailsStore || item.items || item.details || [];
        const totalAmount = Array.isArray(detailItems)
          ? detailItems.reduce((sum: number, det: any) => sum + (Number(det.price || det.sqd_unit_price || 0) * Number(det.quantity || det.sqd_quantity || 0)), 0)
          : 0;

        const approvalStatus = resolveApprovalStatus(item);

        return {
          id: String(item.id ?? item.offer_id ?? item.OFFER_ID ?? ''),
          offerDate: item.offer_date || '',
          offerNo: item.offer_no || '-',
          offerCode: item.offer_code || item.offer_no || (item.id || item.offer_id ? `SOF-${item.id || item.offer_id}` : '-'),
          supplierName: item.com_id?.com_displayname || item.com_id?.com_name || item.com_id?.name || '-',
          description: item.description || '-',
          validityDays: Number(item.validity_days || 0),
          validityDate: item.validity_date || '',
          validUntil: item.validity_date ? new Date(item.validity_date).toLocaleDateString('en-GB') : (item.validity_days ? `${item.validity_days} Days` : '-'),
          approvalflow: item.approvalflow ?? false,
          approvalstatus: item.approvalstatus ?? null,
          approvalStatus,
          status: approvalStatus,
          is_order: Boolean(item.is_order || item.hasOrder),
          amount: totalAmount,
          currency: (item.currency && item.currency !== '-') ? item.currency : (item.currency_code && item.currency_code !== '-') ? item.currency_code : (item.currency_id?.currency_code && item.currency_id?.currency_code !== '-') ? item.currency_id?.currency_code : '',
          OFFER_ID_inTblOffersMasterStore: detailItems,
          rawItem: item,
          raw: item,
        };
      });

      set({
        offers: mapped,
        totalRecords: response?.count || mapped.length,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store supplier offers:', error);
      set({ loading: false });
    }
  },

  deleteOffer: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeSupplierOfferService.delete(id.toString());
      if (isDeleteApprovalRequired(res)) {
        await get().fetchOffers();
      } else {
        set((state) => ({
          offers: state.offers.filter(o => String(o.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store supplier offer:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
