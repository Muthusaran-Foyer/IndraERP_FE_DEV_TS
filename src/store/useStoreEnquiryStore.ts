import { create } from 'zustand';
import { Enquiry, EnquiryFilters } from '@/types/agency';
import { storeEnquiryService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired, resolveApprovalStatus } from '@/utils/approvalStatusUtils';

interface EnquiryState {
  enquiries: Enquiry[];
  totalRecords: number;
  loading: boolean;
  page: number;
  pageSize: number;
  filters: EnquiryFilters;
  lastFetchedAt: number | null;

  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setFilters: (filters: Partial<EnquiryFilters>, replace?: boolean) => void;
  fetchEnquiries: (force?: boolean) => Promise<void>;
  deleteEnquiry: (id: string) => Promise<any>;
  invalidateCache: () => void;
}

export const useStoreEnquiryStore = create<EnquiryState>((set, get) => ({
  enquiries: [],
  totalRecords: 0,
  loading: false,
  page: 1,
  pageSize: 10,
  lastFetchedAt: null,
  filters: {
    searchQuery: '',
    salesPerson: 'all',
    filterField: 'enquiryDate',
    dateFrom: undefined,
    dateTo: undefined,
    enquiryNo: '',
    customerNames: [],
    contactName: '',
    salesPersons: [],
    minQuantity: undefined,
    maxQuantity: undefined,
    status: '',
    from_date: undefined,
    to_date: undefined,
    code: undefined,
    enquiry_code: undefined,
    customer: undefined,
    customer_id: undefined,
    customer_ids: undefined,
    customerName: undefined,
    customer_name: undefined,
    sales_person: undefined,
    sales_person_name: undefined,
    min_qty: undefined,
    max_qty: undefined,
    qty: undefined,
    approvalstatus: undefined,
  },

  setPage: (page) => {
    set({ page, lastFetchedAt: null });
  },

  setPageSize: (pageSize) => {
    set({ pageSize, page: 1, lastFetchedAt: null });
  },

  setFilters: (newFilters, replace = false) => {
    set((state) => ({
      filters: replace ? (newFilters as EnquiryFilters) : { ...state.filters, ...newFilters },
      page: 1,
      lastFetchedAt: null
    }));
  },

  invalidateCache: () => {
    set({ lastFetchedAt: null, page: 1 });
  },

  fetchEnquiries: async (force?: boolean) => {
    const { loading, enquiries, lastFetchedAt } = get();
    if (loading && !force) return;

    const now = Date.now();
    if (!force && enquiries.length > 0 && lastFetchedAt && (now - lastFetchedAt < 10 * 1000)) {
      return;
    }

    set({ loading: true });
    try {
      const response = await storeEnquiryService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      // Defensive filtering: Include only non-deleted records
      const activeRecords = rawData.filter((item: any) => {
        if (!item) return false;
        if (item.deleted === true || item.deleted === 1 || item.deleted === 'true') return false;
        if (item.is_deleted === true || item.is_deleted === 1 || item.is_deleted === 'true') return false;
        if (item.deleted_date && String(item.deleted_date).trim() !== '' && item.deleted_date !== null) return false;
        return true;
      });

      const data = activeRecords.map((item: any) => {
        let totalQty = 0;
        if (item.TblEnquiryheaderindetailsStore && Array.isArray(item.TblEnquiryheaderindetailsStore)) {
          totalQty = item.TblEnquiryheaderindetailsStore
            .filter((det: any) => !det.deleted && !det.deleted_date && !det.is_deleted)
            .reduce((sum: number, detail: any) => {
              return sum + (parseFloat(detail.ed_quantity) || 0);
            }, 0);
        }
        return {
          ...item,
          raw: item,
          id: item.id || '',
          enquiryDate: item.e_date || '',
          enquiryCode: item.e_code || '-',
          customerName: item.e_customer_id?.com_displayname || item.e_customer_id?.com_name || '-',
          contactPerson: item.e_contact_id
            ? ((item.e_contact_id.first_name && item.e_contact_id.last_name && item.e_contact_id.first_name !== '-'
                ? `${item.e_contact_id.first_name} ${item.e_contact_id.last_name}`.trim()
                : (item.e_contact_id.last_name && item.e_contact_id.last_name !== '-' ? item.e_contact_id.last_name : '') || (item.e_contact_id.first_name && item.e_contact_id.first_name !== '-' ? item.e_contact_id.first_name : '')) ||
                item.e_contact_id.display_name || '-')
            : '-',
          contactNumber: item.e_contact_id
            ? (item.e_contact_id.mobile || item.e_contact_id.phone || item.e_contact_id.email || '-')
            : '-',
          salesPerson: item.e_sales_person?.display_name || item.e_sales_person?.username || item.e_sales_person?.first_name || item.e_sales_person?.name || '-',
          totalQuantity: totalQty,
          status: resolveApprovalStatus(item),
          approvalStatus: resolveApprovalStatus(item),
          // Backend payload matching fields
          enquiry_code: item.e_code || '-',
          customer_name: item.e_customer_id?.com_displayname || item.e_customer_id?.com_name || '-',
          contact_name: item.e_contact_id
            ? ((item.e_contact_id.first_name && item.e_contact_id.last_name && item.e_contact_id.first_name !== '-'
                ? `${item.e_contact_id.first_name} ${item.e_contact_id.last_name}`.trim()
                : (item.e_contact_id.last_name && item.e_contact_id.last_name !== '-' ? item.e_contact_id.last_name : '') || (item.e_contact_id.first_name && item.e_contact_id.first_name !== '-' ? item.e_contact_id.first_name : '')) ||
                item.e_contact_id.display_name || '-')
            : '-',
          sales_person: item.e_sales_person?.display_name || item.e_sales_person?.username || item.e_sales_person?.first_name || item.e_sales_person?.name || '-',
          qty: totalQty,
        };
      });

      set({
        enquiries: data,
        totalRecords: response?.count || data.length,
        loading: false,
        lastFetchedAt: Date.now()
      });
    } catch (error) {
      console.error('Failed to fetch store enquiries:', error);
      set({ loading: false });
    }
  },

  deleteEnquiry: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeEnquiryService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchEnquiries(true);
      } else {
        set((state) => ({
          enquiries: state.enquiries.filter(e => String(e.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false,
          lastFetchedAt: Date.now()
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store enquiry:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
