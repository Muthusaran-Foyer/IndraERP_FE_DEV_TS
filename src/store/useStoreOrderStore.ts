import { create } from 'zustand';
import { storeOrderService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { resolveApprovalStatus, isDeleteApprovalRequired } from '@/utils/approvalStatusUtils';

interface StoreOrderState {
  orders: any[];
  salesPersons: any[];
  currencies: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    from_date?: string;
    to_date?: string;
    from?: string;
    to?: string;
    status?: string;
    soCode?: string;
    code?: string;
    customer?: number | string;
    customerId?: number | string;
    supplier?: number | string;
    supplierId?: number | string;
    quotation?: number | string;
    quotationId?: number | string;
    sales_person?: number | string;
    salesPersonId?: number | string;
    customerNames?: string[];
    salesPersons?: string[];
    sales_person_name?: string;
    approvalstatus?: string;
    [key: string]: any;
  };
  
  setFilters: (filters: Record<string, any>, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchOrders: () => Promise<void>;
  deleteOrder: (id: string) => Promise<any>;
}

const formatStr = (val: any, defaultVal = '') => {
  if (!val) return defaultVal;
  if (typeof val === 'object') {
    return val.sm_name || val.com_name || val.com_displayname || val.name || val.code || defaultVal;
  }
  return String(val);
};

export const useStoreOrderStore = create<StoreOrderState>((set, get) => ({
  orders: [],
  salesPersons: [],
  currencies: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
    dateFrom: undefined,
    dateTo: undefined,
    status: 'all',
    soCode: '',
    customerNames: [],
    salesPersons: [],
    sales_person_name: undefined,
  },

  setFilters: (newFilters, replace = false) => {
    set((state) => ({
      filters: replace
        ? { searchQuery: state.filters.searchQuery, ...newFilters }
        : { ...state.filters, ...newFilters },
      page: 1
    }));
  },

  resetFilters: () => {
    set({
      filters: {
        searchQuery: '',
        status: 'all',
      },
      page: 1
    });
  },

  setPage: (page) => {
    set({ page });
  },

  fetchOrders: async () => {
    set({ loading: true });
    try {
      let salesPersons = get().salesPersons;
      if (salesPersons.length === 0) {
        salesPersons = await dropdownService.getSalesPersons().catch(() => []);
        set({ salesPersons });
      }

      let currencies = get().currencies;
      if (currencies.length === 0) {
        currencies = await dropdownService.getCurrencies().catch(() => []);
        set({ currencies });
      }

      const response = await storeOrderService.getAll(get().page, get().filters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = rawData.map((item: any) => {
        let customerName = '-';
        if (item.so_cutomer_id) {
          if (typeof item.so_cutomer_id === 'object') {
            customerName = item.so_cutomer_id.com_name || item.so_cutomer_id.com_displayname || '-';
          } else {
            customerName = String(item.so_cutomer_id || '-');
          }
        }

        let salesPersonName = '-';
        if (item.so_sales_person_id) {
          if (typeof item.so_sales_person_id === 'object') {
            salesPersonName = item.so_sales_person_id.display_name || item.so_sales_person_id.username || '-';
          } else {
            const user = salesPersons.find((u: any) => String(u.id) === String(item.so_sales_person_id));
            salesPersonName = user ? (user.display_name || user.username || String(user.id)) : String(item.so_sales_person_id || '-');
          }
        }

        let currency = 'INR';
        const rawCur = item.so_cus_currency || item.so_currency || item.currency || item.currency_code || item.currency_id;
        if (rawCur) {
          if (typeof rawCur === 'object') {
            currency = rawCur.currency_code || rawCur.code || rawCur.cc_name || rawCur.name || 'INR';
          } else {
            const matched = currencies.find((c: any) => String(c.id) === String(rawCur) || c.currency_code === rawCur || c.code === rawCur || c.name === rawCur);
            if (matched) {
              currency = matched.currency_code || matched.code || matched.name || String(rawCur);
            } else if (isNaN(Number(rawCur))) {
              currency = String(rawCur);
            } else {
              currency = String(rawCur);
            }
          }
        }

        const details = item.agen_trad_po_idFROMTblMasterOrderStore || [];
        const totalValue = details.reduce((sum: number, line: any) => {
          const qty = Number(line.quantity || 0);
          const price = Number(line.price || 0);
          return sum + (qty * price);
        }, 0);

        return {
          id: String(item.id || ''),
          orderDate: formatStr(item.so_order_date, '-'),
          orderCode: formatStr(item.so_code, '-'),
          custPO: formatStr(item.so_cus_pono, '-'),
          custPODate: formatStr(item.so_cus_po_date, '-'),
          scNo: formatStr(item.so_sup_scno, '-'),
          scDate: formatStr(item.so_sup_sc_date, '-'),
          customer: customerName,
          salesPerson: salesPersonName,
          currency,
          discount: Number(item.so_discount || 0),
          totalValue: totalValue,
          remarks: formatStr(item.so_remarks, '-'),
          status: resolveApprovalStatus(item),
          raw: item,
          is_schedule: !!(item.is_schedule || item.is_scheduled),
          agen_trad_po_idFROMTblMasterOrderStore: details
        };
      });

      set({
        orders: mapped,
        totalRecords: response?.count || mapped.length,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store orders:', error);
      set({ loading: false });
    }
  },

  deleteOrder: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeOrderService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchOrders();
      } else {
        set((state) => ({
          orders: state.orders.filter(o => String(o.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store order:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
