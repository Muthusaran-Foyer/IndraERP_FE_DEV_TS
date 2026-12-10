import { create } from 'zustand';
import { CustomerOffer, CustomerOfferFilters } from '@/types/agency';
import { storeCustomerOfferService } from '@/services/store/storeServices';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { isDeleteApprovalRequired, resolveApprovalStatus } from '@/utils/approvalStatusUtils';

interface CustomerOfferState {
  offers: CustomerOffer[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: CustomerOfferFilters;

  setFilters: (filters: Partial<CustomerOfferFilters>) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  fetchOffers: () => Promise<void>;
  deleteOffer: (id: string) => Promise<any>;
}

export const useStoreCustomerOfferStore = create<CustomerOfferState>((set, get) => ({
  offers: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
    status: 'all',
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
      const response = await storeCustomerOfferService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mappedOffers: CustomerOffer[] = rawData.map((item: any) => {
        const customerName = 
          item.q_customer_id?.com_name || 
          item.q_customer_id?.com_displayname || 
          item.q_customer_id?.com_legalname ||
          item.q_customer_id?.name || 
          item.customerName || 
          item.customer_name || 
          item.q_customer_name || 
          item.customer || 
          (typeof item.q_customer_id === 'string' ? item.q_customer_id : '') || 
          'N/A';

        const rawValidity = item.validity_date || item.q_validity_date || item.q_valid_till || item.valid_until || item.validUntil;
        let validUntil = '';
        if (rawValidity) {
          const parsed = new Date(rawValidity);
          validUntil = !isNaN(parsed.getTime()) ? parsed.toLocaleDateString('en-GB').replace(/\//g, '-') : String(rawValidity);
        } else if (item.q_validity_days || item.validity_days) {
          validUntil = `${item.q_validity_days || item.validity_days} Days`;
        } else {
          validUntil = '30 Days';
        }

        let rawTotal = item.q_total_value ?? item.q_total_amount ?? item.total_amount ?? item.total_value ?? item.grand_total ?? item.q_estimated_value ?? item.q_amount ?? item.totalValue;

        const detailItems = 
          item.TblQuotationheaderinQuotationdetailsStore || 
          item.TblquotationheaderinQuotationdetailsStore || 
          item.items || 
          item.details || 
          [];

        if ((rawTotal === undefined || rawTotal === null || Number(rawTotal) === 0) && Array.isArray(detailItems) && detailItems.length > 0) {
          rawTotal = detailItems.reduce((sum: number, det: any) => {
            const qty = Number(det.qd_quantity ?? det.quantity ?? 0);
            const price = Number(det.qd_unit_price ?? det.qd_price ?? det.unit_price ?? det.price ?? 0);
            const disc = Number(det.qd_catalog_price_type ?? det.qd_discount ?? det.discount ?? det.discountPercentage ?? 0);
            const lineAmt = det.qd_amount !== undefined && det.qd_amount !== null && Number(det.qd_amount) > 0 
              ? Number(det.qd_amount) 
              : qty * price * (1 - disc / 100);
            return sum + lineAmt;
          }, 0);
        }

        const numericTotal = typeof rawTotal === 'number' 
          ? rawTotal 
          : parseFloat(String(rawTotal || 0).replace(/[^0-9.-]/g, '')) || 0;
        const totalValue = isNaN(numericTotal) ? 0 : numericTotal;

        const rawCurrency = 
          item.q_currency_code || 
          item.currency_code ||
          item.currency_symbol ||
          item.q_currency_symbol ||
          (typeof item.q_currency_id === 'object' && item.q_currency_id !== null ? (item.q_currency_id.currency_code || item.q_currency_id.code || item.q_currency_id.symbol) : item.q_currency_id) ||
          (typeof item.q_currency === 'object' && item.q_currency !== null ? (item.q_currency.currency_code || item.q_currency.code || item.q_currency.symbol) : item.q_currency) ||
          (typeof item.qh_currency === 'object' && item.qh_currency !== null ? (item.qh_currency.currency_code || item.qh_currency.code || item.qh_currency.symbol) : item.qh_currency) ||
          item.qh_currency_code ||
          item.currency_id ||
          item.currency ||
          '';

        const currency = typeof rawCurrency === 'object' && rawCurrency !== null
          ? (rawCurrency.currency_code || rawCurrency.code || rawCurrency.symbol || '')
          : String(rawCurrency || '');

        const currencySymbol = item.currency_symbol || item.q_currency_symbol || getCurrencySymbol(rawCurrency);

        return {
          id: String(item.id || ''),
          offerDate: item.q_date || item.created_date || '',
          quotationCode: item.q_code || item.quotationCode || `QTN-${item.id}`,
          q_code: item.q_code || item.quotationCode || `QTN-${item.id}`,
          q_customer_id: item.q_customer_id,
          enquiryCode: item.q_enquiry_no || item.q_enquiry_id?.e_code || String(item.q_enquiry_id || ''),
          customerName,
          salesPerson: item.q_sales_person?.username || item.q_sales_person?.display_name || item.salesPerson || 'N/A',
          paymentTerms: item.q_payment_terms?.pt_name || String(item.q_payment_terms || ''),
          deliveryTerms: item.q_delivery_terms || '',
          validUntil,
          enclosures: item.q_enclosures || '',
          quoteDescription: item.q_quotedescription || '',
          totalValue,
          currency,
          currencySymbol,
          approvalStatus: resolveApprovalStatus(item),
          hasEdit: true,
          TblQuotationheaderinQuotationdetailsStore: detailItems,
          items: detailItems,
          rawItem: item
        };
      });

      set({
        offers: mappedOffers,
        totalRecords: response?.count || mappedOffers.length,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store customer offers:', error);
      set({ loading: false, offers: [], totalRecords: 0 });
    }
  },

  deleteOffer: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeCustomerOfferService.delete(id);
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
      console.error('Failed to delete store customer offer:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
