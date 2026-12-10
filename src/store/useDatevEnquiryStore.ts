import { create } from 'zustand';
import { Enquiry, EnquiryFilters } from '@/types/agency';
import { datevEnquiryService } from '@/services/datev/datevEnquiryService';

interface DatevEnquiryState {
  enquiries: Enquiry[];
  totalRecords: number;
  loading: boolean;
  page: number;
  pageSize: number;
  filters: EnquiryFilters;

  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setFilters: (filters: Partial<EnquiryFilters>) => void;
  fetchEnquiries: () => Promise<void>;
  deleteEnquiry: (id: string) => Promise<void>;
}

export const useDatevEnquiryStore = create<DatevEnquiryState>((set, get) => ({
  enquiries: [],
  totalRecords: 0,
  loading: false,
  page: 1,
  pageSize: 10,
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
  },

  setPage: (page) => {
    set({ page });
  },

  setPageSize: (pageSize) => {
    set({ pageSize, page: 1 });
  },

  setFilters: (newFilters) => {
    set((state) => ({
      filters: { ...state.filters, ...newFilters },
      page: 1
    }));
  },

  fetchEnquiries: async () => {
    set({ loading: true });
    try {
      const response = await datevEnquiryService.getEnquiries(get().page, get().pageSize, get().filters);
      set({
        enquiries: response.data || [],
        totalRecords: response.total ?? 0,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch DATEV enquiries:', error);
      set({ loading: false });
    }
  },

  deleteEnquiry: async (id) => {
    set({ loading: true });
    try {
      await datevEnquiryService.deleteEnquiry(id);
      set((state) => ({
        enquiries: state.enquiries.filter(e => String(e.id) !== String(id)),
        totalRecords: Math.max(0, state.totalRecords - 1),
        loading: false
      }));
    } catch (error) {
      console.error('Failed to delete DATEV enquiry:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
