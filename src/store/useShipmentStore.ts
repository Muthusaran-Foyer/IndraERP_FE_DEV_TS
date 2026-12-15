import { create } from 'zustand';
import { Shipment } from '@/types/trading';
import { storeShipmentService } from '@/services/store/storeServices';

interface ShipmentState {
  shipments: Shipment[];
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
    d_code?: string;
    shipmentCode?: string;
    customer?: number | string;
    customerId?: number | string;
    customerName?: string;
    salesPerson?: string | number;
    sales_person?: string | number;
    salesPersonName?: string;
    scheduleCode?: string;
    schedule_code?: string;
    orderCode?: string;
    order_code?: string;
    approvalstatus?: string;
    status?: string;
    [key: string]: any;
  };
  
  setFilters: (filters: Partial<ShipmentState['filters']>, replace?: boolean) => void;
  resetFilters: () => void;
  setPage: (page: number) => void;
  fetchShipments: (search?: string) => Promise<void>;
  deleteShipment: (id: string) => Promise<any>;
}

const getCodeOrIdStr = (obj: any, defaultPrefix = ''): string => {
  if (!obj) return '';
  if (typeof obj === 'object') {
    return obj.sh_code || obj.mo_code || obj.order_code || obj.schedule_code || obj.so_code || obj.code || obj.d_code || (obj.id ? `${defaultPrefix}${obj.id}` : '');
  }
  if (typeof obj === 'number' || typeof obj === 'string') {
    const str = String(obj).trim();
    if (!str || str === '0' || str === 'null' || str === 'undefined') return '';
    return str.startsWith('SCH-') || str.startsWith('ORD-') || str.startsWith('DES') || str.startsWith('S-') ? str : `${defaultPrefix}${str}`;
  }
  return '';
};

const getNameStr = (obj: any, fallback = '-'): string => {
  if (!obj) return fallback;
  if (typeof obj === 'object') {
    return obj.com_name || obj.sm_name || obj.com_displayname || obj.name || obj.display_name || obj.first_name || obj.username || fallback;
  }
  const str = String(obj).trim();
  return (str && str !== 'null' && str !== 'undefined') ? str : fallback;
};

export const useShipmentStore = create<ShipmentState>((set, get) => ({
  shipments: [],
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
    get().fetchShipments();
  },

  resetFilters: () => {
    set((state) => ({
      filters: { searchQuery: state.filters.searchQuery },
      page: 1,
    }));
    get().fetchShipments();
  },

  setPage: (page) => {
    set({ page });
    get().fetchShipments();
  },

  fetchShipments: async (search?: string) => {
    set({ loading: true });
    try {
      const page = get().page;
      const currentFilters = get().filters || {};
      
      const searchQuery = search !== undefined ? search : currentFilters.searchQuery;
      
      const serviceFilters: any = {
        ...currentFilters,
        searchQuery,
      };

      if (currentFilters.dateFrom) {
        const fromStr = currentFilters.dateFrom instanceof Date
          ? currentFilters.dateFrom.toISOString().split('T')[0]
          : String(currentFilters.dateFrom);
        serviceFilters.from = fromStr;
        serviceFilters.dateFrom = fromStr;
      }
      if (currentFilters.dateTo) {
        const toStr = currentFilters.dateTo instanceof Date
          ? currentFilters.dateTo.toISOString().split('T')[0]
          : String(currentFilters.dateTo);
        serviceFilters.to = toStr;
        serviceFilters.dateTo = toStr;
      }
      if (currentFilters.from) {
        serviceFilters.from = String(currentFilters.from).split('T')[0];
      }
      if (currentFilters.to) {
        serviceFilters.to = String(currentFilters.to).split('T')[0];
      }
      if (currentFilters.code) {
        serviceFilters.shipmentCode = currentFilters.code;
        serviceFilters.d_code = currentFilters.code;
      }
      if (currentFilters.customer) {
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

      const response = await storeShipmentService.getAll(page, serviceFilters);
      const rawData = response?.results || response?.data?.results || (Array.isArray(response) ? response : []);

      const mapped = rawData.map((item: any) => {
        const storeObj = typeof item.d_store_id === 'object' ? item.d_store_id : null;
        const custObj = typeof item.d_customer_id === 'object' ? item.d_customer_id : null;
        const salesObj = typeof item.d_sales_person === 'object' ? item.d_sales_person : null;
        const orderObj = typeof item.d_order_id === 'object' ? item.d_order_id : null;
        const scheduleObj = typeof item.d_supplier_schedule_id === 'object' ? item.d_supplier_schedule_id : null;

        const scheduleCodeVal = getCodeOrIdStr(scheduleObj, 'SCH-') || getCodeOrIdStr(item.d_supplier_schedule_id, 'SCH-') || getCodeOrIdStr(item.scheduleCode, 'SCH-');
        const orderCodeVal = getCodeOrIdStr(orderObj, 'ORD-') || getCodeOrIdStr(item.d_order_id, 'ORD-') || getCodeOrIdStr(item.orderCode, 'ORD-');

        const custNameVal = getNameStr(custObj) !== '-' ? getNameStr(custObj) : (typeof item.customerName === 'string' && item.customerName ? item.customerName : (typeof item.d_customer_id === 'string' ? item.d_customer_id : '-'));
        const salesNameVal = getNameStr(salesObj) !== '-' ? getNameStr(salesObj) : (typeof item.salesPerson === 'string' && item.salesPerson ? item.salesPerson : (typeof item.d_sales_person === 'string' ? item.d_sales_person : '-'));
        const storeNameVal = getNameStr(storeObj) !== '-' ? getNameStr(storeObj) : (typeof item.storeName === 'string' && item.storeName ? item.storeName : '-');

        const transporterVal = item.d_transporter_name || item.transporterName || '-';
        const customerPoVal = orderObj?.so_cus_pono || orderObj?.customer_po || orderObj?.po_no || item.customerPo || '-';

        const rawDetails = item.TblMasterProductinTblDespatchdetailsStore || item.items || item.TblDespatchdetailsStore || [];
        const itemsList = rawDetails.map((det: any, idx: number) => {
          const prodObj = typeof det.dd_product_id === 'object' ? det.dd_product_id : (typeof det.dd_pid === 'object' ? det.dd_pid : null);
          const pCode = prodObj?.p_code || prodObj?.pm_product_code || prodObj?.p_article_no || prodObj?.code || det.articleNo || det.dd_product_id || `ART-${idx + 1}`;
          const pName = prodObj?.p_name || prodObj?.pm_product_name || prodObj?.p_description || prodObj?.name || det.productName || det.description || `Article Line #${idx + 1}`;
          const pCat = prodObj?.p_category?.name || prodObj?.category || 'General';

          return {
            id: String(det.id || idx + 1),
            sNo: idx + 1,
            orderCode: det.dd_order_code || det.orderCode || orderCodeVal || '-',
            articleNo: String(pCode),
            productName: String(pName),
            uom: String(det.dd_uom || det.uom || prodObj?.p_uom?.name || 'PCS'),
            orderQuantity: Number(det.dd_order_quantity || det.orderQuantity || 0),
            pendingQuantity: Number(det.pendingQuantity || 0),
            availableStock: Number(det.availableStock || 0),
            shipmentQuantity: Number(det.dd_despatch_quantity || det.shipmentQuantity || 0),
            category: String(pCat)
          };
        });

        return {
          id: String(item.id || ''),
          shipmentCode: item.d_code || item.shipmentCode || `DES${item.id}`,
          shipmentDate: item.d_despatch_date || item.shipmentDate || new Date().toISOString(),
          customerName: custNameVal,
          storeName: storeNameVal,
          scheduleCode: scheduleCodeVal || '-',
          salesPerson: salesNameVal,
          modeOfTransport: item.d_mode_of_transport || item.modeOfTransport || 'Road',
          vehicleNo: item.d_vechile_no || item.vehicleNo || '-',
          transporterName: transporterVal,
          deliveryFrom: item.d_delivery_from || item.deliveryFrom || '-',
          deliveryTo: item.d_delivery_to || item.deliveryTo || '-',
          remarks: item.d_remarks || item.remarks || '',
          orderCode: orderCodeVal || '-',
          customerPo: customerPoVal,
          items: itemsList,
          rawItem: item
        };
      });

      let finalMapped = mapped;
      const q = (searchQuery || '').trim().toLowerCase();
      if (q) {
        finalMapped = mapped.filter((item: any) =>
          (item.shipmentCode && item.shipmentCode.toLowerCase().includes(q)) ||
          (item.customerName && item.customerName.toLowerCase().includes(q)) ||
          (item.orderCode && item.orderCode.toLowerCase().includes(q)) ||
          (item.scheduleCode && item.scheduleCode.toLowerCase().includes(q)) ||
          (item.transporterName && item.transporterName.toLowerCase().includes(q)) ||
          (item.customerPo && item.customerPo.toLowerCase().includes(q)) ||
          (item.storeName && item.storeName.toLowerCase().includes(q))
        );
      }

      set({
        shipments: finalMapped,
        totalRecords: q ? finalMapped.length : (response?.count || mapped.length),
        loading: false
      });
    } catch (error) {
      console.error('Failed to fetch store shipments:', error);
      set({ shipments: [], totalRecords: 0, loading: false });
    }
  },

  deleteShipment: async (id) => {
    set({ loading: true });
    try {
      const res: any = await storeShipmentService.delete(id);
      await get().fetchShipments();
      return res;
    } catch (error) {
      console.error('Failed to delete store shipment:', error);
      set({ loading: false });
      throw error;
    }
  }
}));
