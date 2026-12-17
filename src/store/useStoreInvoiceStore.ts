import { create } from 'zustand';
import { storeInvoiceService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { isDeleteApprovalRequired, resolveApprovalStatus } from '@/utils/approvalStatusUtils';
import { getCurrencySymbol } from '@/utils/currencyUtils';

interface StoreInvoiceState {
  invoices: any[];
  salesPersons: any[];
  paymentTerms: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    from?: string;
    to?: string;
    startDate?: string;
    endDate?: string;
    dateFrom?: Date | string;
    dateTo?: Date | string;
    code?: string;
    paymentCode?: string;
    invoiceCode?: string;
    otmi_code?: string;
    customer?: number | string;
    customerId?: number | string;
    customerName?: string;
    supplier?: number | string;
    supplierId?: number | string;
    salesPerson?: string | number;
    sales_person?: string | number;
    salesPersonName?: string;
    salesPersonId?: number | string;
    container_no?: string;
    containerNo?: string;
    despatch?: string;
    shipment?: string;
    shipmentId?: string;
    approvalstatus?: string;
    status?: string;
    [key: string]: any;
  };

  setFilters: (filters: Partial<StoreInvoiceState['filters']>, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchInvoices: () => Promise<void>;
  deleteInvoice: (id: string) => Promise<any>;
}

export const useStoreInvoiceStore = create<StoreInvoiceState>((set, get) => ({
  invoices: [],
  salesPersons: [],
  paymentTerms: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
  },

  setFilters: (filters, replace = false) => {
    set((state) => ({
      filters: replace ? { searchQuery: state.filters.searchQuery, ...filters } : { ...state.filters, ...filters },
      page: 1,
    }));
  },

  resetFilters: () => {
    set({
      filters: { searchQuery: '' },
      page: 1,
    });
  },

  setPage: (page) => {
    set({ page });
  },

  fetchInvoices: async () => {
    set({ loading: true });
    try {
      let paymentTerms = get().paymentTerms || [];
      if (paymentTerms.length === 0) {
        const ptRes = await dropdownService.getPaymentTerms().catch(() => []);
        const rawPt = Array.isArray(ptRes) ? ptRes : (ptRes?.data || ptRes?.results || []);
        paymentTerms = Array.isArray(rawPt) ? rawPt : [];
        set({ paymentTerms });
      }

      const page = get().page;
      const currentFilters = get().filters || {};

      const serviceFilters: any = {
        ...currentFilters,
        searchQuery: currentFilters.searchQuery,
      };

      if (currentFilters.dateFrom) {
        const fromStr = currentFilters.dateFrom instanceof Date
          ? currentFilters.dateFrom.toISOString().split('T')[0]
          : String(currentFilters.dateFrom);
        serviceFilters.dateFrom = fromStr;
        serviceFilters.from = fromStr;
      }
      if (currentFilters.dateTo) {
        const toStr = currentFilters.dateTo instanceof Date
          ? currentFilters.dateTo.toISOString().split('T')[0]
          : String(currentFilters.dateTo);
        serviceFilters.dateTo = toStr;
        serviceFilters.to = toStr;
      }
      if (currentFilters.from) {
        serviceFilters.from = String(currentFilters.from).split('T')[0];
      }
      if (currentFilters.to) {
        serviceFilters.to = String(currentFilters.to).split('T')[0];
      }
      if (currentFilters.code) {
        serviceFilters.code = currentFilters.code;
        serviceFilters.invoiceCode = currentFilters.code;
        serviceFilters.otmi_code = currentFilters.code;
      }
      if (currentFilters.customer) {
        serviceFilters.customer = currentFilters.customer;
        if (typeof currentFilters.customer === 'number' || !isNaN(Number(currentFilters.customer))) {
          serviceFilters.customerId = Number(currentFilters.customer);
        } else {
          serviceFilters.customerName = String(currentFilters.customer);
        }
      }
      if (currentFilters.sales_person) {
        serviceFilters.salesPerson = currentFilters.sales_person;
        serviceFilters.sales_person = currentFilters.sales_person;
      }

      const response = await storeInvoiceService.getAll(page, serviceFilters);
      const rawData = Array.isArray(response?.data)
        ? response.data
        : (Array.isArray(response?.data?.results)
          ? response.data.results
          : (Array.isArray(response?.results)
            ? response.results
            : (Array.isArray(response) ? response : [])));

      const totalCount = response?.count || response?.data?.count || (Array.isArray(response?.data) ? response.data.length : rawData.length);

      const data = rawData.map((item: any) => {
        let customerName = '-';
        const custRef = item.otmi_customer_id || item.customer_id || item.ip_customer_id;
        if (custRef) {
          if (typeof custRef === 'object' && custRef !== null) {
            customerName = custRef.com_name || custRef.com_displayname || custRef.name || '-';
          } else {
            customerName = String(custRef || '-');
          }
        }

        let salesPersonName = '-';
        const spRef = item.otmi_sales_person || item.sales_person || item.ip_sales_person;
        if (spRef) {
          if (typeof spRef === 'object' && spRef !== null) {
            salesPersonName = spRef.display_name || spRef.username || spRef.first_name || spRef.name || '-';
          } else {
            const salesPersonsList = get().salesPersons || [];
            const user = salesPersonsList.find((u: any) => String(u.id) === String(spRef));
            salesPersonName = user ? (user.display_name || user.username || user.first_name || user.name) : String(spRef || '-');
          }
        }

        let invoiceCode = '-';
        const codeRef = item.otmi_code || item.code || item.ip_code;
        if (codeRef) {
          if (typeof codeRef === 'object' && codeRef !== null) {
            invoiceCode = codeRef.otmi_code || codeRef.code || String(codeRef.id || '-');
          } else {
            invoiceCode = String(codeRef);
          }
        }

        let otmiCode = invoiceCode;
        if (item.ip_invoice_id) {
          const invRef = item.ip_invoice_id;
          if (typeof invRef === 'object' && invRef !== null) {
            otmiCode = invRef.otmi_code || invRef.code || otmiCode;
          } else {
            otmiCode = String(invRef);
          }
        }

        let refNo = '-';
        const refObj = item.otmi_despatch_i_ds || item.shipment_code || item.reference_no || item.ip_reference_no;
        if (refObj) {
          if (typeof refObj === 'object' && refObj !== null) {
            refNo = refObj.s_code || refObj.s_inv_no || refObj.d_code || refObj.code || refObj.name || String(refObj.id || '-');
          } else {
            refNo = String(refObj);
          }
        }

        let paymentModeStr = '-';
        const ptRef = item.otmi_payment_terms || item.ip_payment_mode || item.payment_terms || item.payment_mode;
        if (ptRef) {
          if (typeof ptRef === 'object' && ptRef !== null) {
            paymentModeStr = ptRef.pt_name || ptRef.name || ptRef.pt_terms || ptRef.code || String(ptRef.id || '-');
          } else {
            const foundPt = paymentTerms.find((p: any) => String(p.id) === String(ptRef));
            paymentModeStr = foundPt ? (foundPt.pt_name || foundPt.name || foundPt.pt_terms || foundPt.code || String(foundPt.id)) : String(ptRef);
          }
        }

        let statusStr = '-';
        const stRef = item.otmi_status || item.ip_status || item.status;
        if (stRef) {
          if (typeof stRef === 'object' && stRef !== null) {
            statusStr = stRef.name || stRef.status_name || stRef.label || String(stRef.id || '-');
          } else {
            statusStr = String(stRef);
          }
        }

        const rawAmount = item.otmi_invoice_amount ?? item.otmi_order_amount ?? item.ip_amount ?? item.invoice_amount ?? item.amount ?? 0;
        const rawDate = item.otmi_invoice_date || item.ip_payment_date || item.invoice_date || item.created_date || item.created_at || '';

        const customerPoNo =
          item.order_id?.so_cus_pono ||
          item.order_id?.customer_po_no ||
          item.order_id?.co_po_no ||
          item.otmi_order_id?.so_cus_pono ||
          item.otmi_order_id?.co_po_no ||
          item.otmi_customer_po_no ||
          item.otmi_po_no ||
          item.customer_po_no ||
          item.po_no ||
          '-';

        const orderCode =
          item.order_id?.so_code ||
          item.order_id?.co_code ||
          item.otmi_order_id?.so_code ||
          item.otmi_order_id?.co_code ||
          (typeof item.otmi_order_code === 'object' && item.otmi_order_code !== null
            ? (item.otmi_order_code?.so_code || item.otmi_order_code?.co_code)
            : item.otmi_order_code) ||
          item.order_code ||
          item.order_no ||
          item.otmi_despatch_i_ds?.d_order_code ||
          '-';

        const discount = Number(item.otmi_discount_amt || item.discount_amount || item.discount || 0);
        const dueDate = item.otmi_delivery_date || item.otmi_due_date || item.due_date || '';
        const approvalStatus = resolveApprovalStatus(item);

        const rawCurrency = item.otmi_currency || item.currency || item.otoi_currency || item.currency_code || item.otmi_currency_id || null;
        const currencySymbol = getCurrencySymbol(rawCurrency);

        return {
          id: String(item.otmi_id || item.id || item.ip_id || ''),
          code: invoiceCode,
          otmiCode: otmiCode,
          date: typeof rawDate === 'string' ? rawDate : String(rawDate),
          customerName: String(customerName),
          customerPoNo: String(customerPoNo),
          orderCode: String(orderCode),
          currency: rawCurrency,
          currencySymbol,
          discount,
          dueDate: typeof dueDate === 'string' ? dueDate : String(dueDate),
          salesPerson: String(salesPersonName),
          invoiceAmount: Number(rawAmount || 0),
          netAmount: Number(item.otmi_order_amount || item.net_amount || 0),
          taxPercent: Number(item.otmi_tax_per || item.tax_per || 0),
          taxAmount: Number(item.otmi_tax_amount || item.tax_amount || 0),
          shipmentCode: refNo,
          paymentMode: paymentModeStr,
          referenceNo: refNo,
          bankName: String(item.ip_bank_name || '-'),
          branchName: String(item.ip_branch_name || '-'),
          chequeDate: String(item.ip_cheque_date || '-'),
          status: statusStr,
          approvalStatus: String(approvalStatus),
          remarks: typeof item.remarks === 'string' ? item.remarks : (typeof item.ip_remarks === 'string' ? item.ip_remarks : '-'),
          isVerified: !!(item.is_verified || item.otmi_approval),
          rawItem: item,
        };
      });

      set({
        invoices: data,
        totalRecords: totalCount,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store invoices (payments):', error);
      set({ loading: false });
    }
  },

  deleteInvoice: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeInvoiceService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchInvoices();
      } else {
        set((state) => ({
          invoices: state.invoices.filter(inv => String(inv.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store invoice (payment):', error);
      set({ loading: false });
      throw error;
    }
  }
}));