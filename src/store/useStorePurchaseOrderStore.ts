import { create } from 'zustand';
import { storePurchaseOrderService } from '@/services/store/storeServices';
import { isDeleteApprovalRequired, resolveApprovalStatus } from '@/utils/approvalStatusUtils';

interface StorePurchaseOrderState {
  purchaseOrders: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;
  filters: {
    searchQuery: string;
    dateFrom?: Date;
    dateTo?: Date;
    fromDate?: string;
    toDate?: string;
    from?: string;
    to?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    poCode?: string;
    code?: string;
    supplier?: number | string;
    supplierId?: number | string | (number | string)[];
    supplierNames?: string[];
    customer?: number | string;
    customerId?: number | string;
    customerNames?: string[];
    order?: number | string;
    orderReference?: string;
    approvalstatus?: string;
    [key: string]: any;
  };
  
  setFilters: (filters: Record<string, any>, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchPurchaseOrders: () => Promise<void>;
  deletePurchaseOrder: (id: string) => Promise<any>;
}

const formatStr = (val: any, defaultVal = '-') => {
  if (!val) return defaultVal;
  if (typeof val === 'object') {
    return val.so_code || val.order_code || val.code || val.sm_name || val.com_name || val.com_displayname || val.name || defaultVal;
  }
  return String(val);
};

export const useStorePurchaseOrderStore = create<StorePurchaseOrderState>((set, get) => ({
  purchaseOrders: [],
  loading: false,
  page: 1,
  pageSize: 10,
  totalRecords: 0,
  filters: {
    searchQuery: '',
    dateFrom: undefined,
    dateTo: undefined,
    fromDate: undefined,
    toDate: undefined,
    status: 'all',
    poCode: '',
    supplierNames: [],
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

  fetchPurchaseOrders: async () => {
    set({ loading: true });
    try {
      const activeFilters = get().filters;
      const response = await storePurchaseOrderService.getAll(get().page, activeFilters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = rawData.map((item: any) => {
        let supplierName = '-';
        if (item.po_supplierkey) {
          if (typeof item.po_supplierkey === 'object') {
            supplierName = item.po_supplierkey.com_name || item.po_supplierkey.com_displayname || item.po_supplierkey.name || '-';
          } else {
            supplierName = String(item.po_supplierkey || '-');
          }
        }

        let orderReference = '-';
        if (item.po_order_reference) {
          if (typeof item.po_order_reference === 'object') {
            orderReference = item.po_order_reference.so_code || item.po_order_reference.code || item.po_order_reference.name || '-';
          } else {
            orderReference = String(item.po_order_reference || '-');
          }
        }

        const typeStr = String(item.po_type) === '1' 
          ? 'Import' 
          : String(item.po_type) === '2' 
          ? 'Export' 
          : String(item.po_type) === '3'
          ? 'Local'
          : (typeof item.po_type === 'string' && item.po_type ? item.po_type : (item.po_type_name || item.po_type || '-'));

        const scNo = item.po_sc_no || item.po_scno || item.po_order_reference?.so_sup_scno || item.sc_no || '-';
        const scDate = item.po_sc_date || item.po_scdate || item.po_order_reference?.so_sup_sc_date || item.sc_date || null;
        const customerPo = item.po_customer_po || item.po_cus_pono || item.po_order_reference?.so_cus_pono || item.po_cus_po_no || item.customer_po_no || '-';

        let supplierAddress = formatStr(item.po_supplier_address || item.po_supplier_addr || item.supplier_address, '');
        if ((!supplierAddress || supplierAddress === '-') && item.po_supplierkey && typeof item.po_supplierkey === 'object') {
          const addrParts = [
            item.po_supplierkey.com_street,
            item.po_supplierkey.com_city,
            item.po_supplierkey.com_zip,
            item.po_supplierkey.com_state && item.po_supplierkey.com_state !== '-' ? item.po_supplierkey.com_state : ''
          ].filter(Boolean);
          if (addrParts.length > 0) {
            supplierAddress = addrParts.join(', ');
          }
        }
        if (!supplierAddress) supplierAddress = '-';

        const approvalVal = item.po_approval_status !== undefined && item.po_approval_status !== null 
          ? Number(item.po_approval_status) 
          : (item.po_approval !== undefined ? Number(item.po_approval) : null);
        
        let approvalStatus = 'Pending';
        if (approvalVal === 1 || item.status === 'Approved') {
          approvalStatus = 'Approved';
        } else if (approvalVal === 2 || item.status === 'Rejected') {
          approvalStatus = 'Rejected';
        } else if (approvalVal === 0) {
          approvalStatus = 'Pending';
        } else if (item.po_status === true) {
          approvalStatus = 'Approved';
        }

        const currencyVal = item.po_currency_key?.currency_code || item.po_currency_key?.code || item.po_currency_key || item.currency_code || item.currency || item.po_currency || item.po_order_reference?.so_cus_currency || '';

        return {
          id: String(item.id || ''),
          poCode: formatStr(item.po_code || item.code || (item.id ? `PO${String(item.id).padStart(6, '0')}` : ''), '-'),
          poDate: item.po_date || item.created_date || null,
          type: typeStr,
          poScNo: formatStr(scNo, '-'),
          poScDate: scDate,
          orderReference: orderReference,
          customerPo: formatStr(customerPo, '-'),
          supplierName: supplierName,
          supplierAddress: supplierAddress,
          shippingAddress: formatStr(item.po_shipping_address || item.po_shipping_addr || item.shipping_address, '-'),
          deliveryDate: item.po_delivery_date || item.po_delivery_shedule || item.delivery_date || item.PD_PIDinTblPurchaseorderdetailsStore?.[0]?.pd_delivery_date || null,
          totalAmount: Number(item.po_total_amount || item.total_amount || 0),
          currency: currencyVal,
          approvalStatus: resolveApprovalStatus(item),
          status: item.po_status ? 'active' : 'inactive',
          raw: item,
        };
      });

      set({
        purchaseOrders: mapped,
        totalRecords: response?.count || mapped.length,
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store purchase orders:', error);
      set({ loading: false });
    }
  },

  deletePurchaseOrder: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storePurchaseOrderService.delete(id);
      if (isDeleteApprovalRequired(res)) {
        await get().fetchPurchaseOrders();
      } else {
        set((state) => ({
          purchaseOrders: state.purchaseOrders.filter(po => String(po.id) !== String(id)),
          totalRecords: Math.max(0, state.totalRecords - 1),
          loading: false
        }));
      }
      return res;
    } catch (error) {
      console.error('Failed to delete store purchase order:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
