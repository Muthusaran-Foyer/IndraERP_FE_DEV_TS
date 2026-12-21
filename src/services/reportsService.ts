import { apiClient } from '@/lib/api-client';

export interface BookingDetailsParams {
  order_type?: number | string;
  from_date?: string;
  to_date?: string;
  salesperson_id?: number | string;
  customer_id?: number | string;
  supplier_id?: number | string;
  duration?: string | number;
}

export interface AllScheduleDetailsParams {
  order_type?: number | string;
  from_date?: string;
  to_date?: string;
  customer_id?: number | string;
  supplier_id?: number | string;
  product_id?: number | string;
  duration?: string | number;
}

export interface PendingScheduleParams {
  order_type?: number | string;
  duration?: number | string;
  from_date?: string;
  to_date?: string;
  customer_id?: number | string;
  supplier_id?: number | string;
  product_id?: number | string;
}

export const reportsService = {
  getBookingDetailsReport: async (params: BookingDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/reports/booking-details/', {
        params: params as any,
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch booking details report:", error);
      throw error;
    }
  },

  getAllScheduleDetailsReport: async (params: AllScheduleDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/reports/all-schedule-details/', {
        params: params as any,
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch all schedule details report:", error);
      throw error;
    }
  },

  getPendingScheduleReport: async (params: PendingScheduleParams): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/reports/pending-schedule-details/', {
        params: params as any,
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch pending schedule report:", error);
      throw error;
    }
  },

  getPendingShipmentDetailsReport: async (data: PendingShipmentDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/pending-shipment-details/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch pending shipment details report:", error);
      throw error;
    }
  },

  getCommissionReceiptDetailsReport: async (data: CommissionReceiptDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/commission-receipt-details/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch commission receipt details report:", error);
      throw error;
    }
  },

  getPendingCommissionDetailsReport: async (data: PendingCommissionDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/pending-commission-details/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch pending commission details report:", error);
      throw error;
    }
  },

  getCheckStockQtyOfItemReport: async (data: CheckStockQtyOfItemParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/check-stock-qty-item/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch check stock qty of item report:", error);
      throw error;
    }
  },

  getStockSummaryReport: async (data: StockSummaryParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/stock-summary/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch stock summary report:", error);
      throw error;
    }
  },

  getStockAdjustmentReport: async (data: StockAdjustmentParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/stock-adjustment/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch stock adjustment report:", error);
      throw error;
    }
  },

  getSupplierPOStatusReport: async (data: SupplierPOStatusParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/supplier-po-status/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch supplier po status report:", error);
      throw error;
    }
  },

  getArticleReport: async (data: ArticleReportParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/article-report/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch article report:", error);
      throw error;
    }
  },

  getArticleReportDetails: async (data: ArticleReportDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/article-report-details/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch article report details:", error);
      throw error;
    }
  },

  getShipmentDetailsReport: async (data: ShipmentDetailsParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/shipment-details/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch shipment details report:", error);
      throw error;
    }
  },

  getShipmentOrderStatusTrackerReport: async (data: ShipmentOrderStatusTrackerParams): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/shipment-order-status-tracker/', data);
      return response;
    } catch (error) {
      console.error("Failed to fetch shipment & order status tracker report:", error);
      throw error;
    }
  },

  getShipmentReport: async (data: ShipmentReportPayload): Promise<ShipmentReportAPIResponse> => {
    try {
      const response = await apiClient.post<any>('/api/reports/shipment-report/', data);
      return response.data || response;
    } catch (error) {
      console.error("Failed to fetch shipment report:", error);
      throw error;
    }
  },

  getSupplierOpenOrderStatusReport: async (data: ShipmentReportPayload): Promise<OpenOrderStatusAPIResponse | any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/supplier-open-order-status/', data);
      return response.data || response;
    } catch (error) {
      // Fallback if backend endpoint uses alternative route
      try {
        const fallbackRes = await apiClient.post<any>('/api/reports/shipment-report/', { ...data, status_type: 'open_supplier' });
        return fallbackRes.data || fallbackRes;
      } catch (err) {
        console.error("Failed to fetch supplier open order status report:", error);
        throw error;
      }
    }
  },

  getSupplierOpenOrderStatusDetails: async (params: {
    detail_id: number | string;
    business_type: string;
    master_order_id?: number | string | null;
    po_id?: number | string | null;
    product_id?: number | string | null;
  }): Promise<any[]> => {
    const response = await apiClient.post<any>('/api/reports/supplier-open-order-status/details/', params);
    const d = response?.data || response;
    return Array.isArray(d?.results) ? d.results : (Array.isArray(d) ? d : []);
  },

  getCustomerOpenOrderStatusReport: async (data: ShipmentReportPayload): Promise<OpenOrderStatusAPIResponse | any> => {
    try {
      const response = await apiClient.post<any>('/api/reports/customer-open-order-status/', data);
      return response.data || response;
    } catch (error) {
      // Fallback if backend endpoint uses alternative route
      try {
        const fallbackRes = await apiClient.post<any>('/api/reports/shipment-report/', { ...data, status_type: 'open_customer' });
        return fallbackRes.data || fallbackRes;
      } catch (err) {
        console.error("Failed to fetch customer open order status report:", error);
        throw error;
      }
    }
  },

  getCustomerOpenOrderStatusDetails: async (params: {
    detail_id: number | string;
    business_type: string;
    master_order_id?: number | string | null;
    po_id?: number | string | null;
    product_id?: number | string | null;
  }): Promise<any[]> => {
    const response = await apiClient.post<any>('/api/reports/customer-open-order-status/details/', params);
    const d = response?.data || response;
    return Array.isArray(d?.results) ? d.results : (Array.isArray(d) ? d : []);
  },
};

export interface ShipmentDetailsParams {
  order_type?: number | string | null;
  salesperson?: number | string | null;
  customer?: number | string | null;
  supplier?: number | string | null;
  product?: number | string | null;
  duration?: number | string | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface ArticleReportParams {
  store_id: number;
  from_date: string;
  to_date: string;
  category_id?: number | null;
  group_id?: number | null;
  product_id?: number | null;
}

export interface ArticleReportDetailsParams {
  product_id?: number | null;
  store_id?: number | null;
  from_date: string;
  to_date: string;
}

export interface SupplierPOStatusParams {
  order_type: number;
  supplier?: number | null;
  po_number?: string | null;
  duration?: number | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface CheckStockQtyOfItemParams {
  store_id?: number | null;
  category_id?: number | null;
  group_id?: number | null;
  product_id?: number | null;
}

export interface StockSummaryParams {
  order_type: number;
  store_id?: number | null;
  category_id?: number | null;
  subcategory_id?: number | null;
  product_id?: number | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface StockAdjustmentParams {
  from_date: string;
  to_date: string;
}

export interface PendingShipmentDetailsParams {
  order_type?: number | string | null;
  salesperson?: number | string | null;
  customer?: number | string | null;
  supplier?: number | string | null;
  product?: number | string | null;
  duration?: number | string | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface CommissionReceiptDetailsParams {
  order_type: number;
  register_type: number;
  salesperson?: number | null;
  customer?: number | null;
  supplier?: number | null;
  duration?: number | null;
  from_date?: string | null;
  to_date?: string | null;
  page?: number;
  page_size?: number;
}

export interface PendingCommissionDetailsParams {
  order_type?: number;
  customer?: number | null;
  supplier?: number | null;
}

export interface ShipmentOrderStatusTrackerParams {
  order_type?: number | string | null;
  supplier?: number | string | null;
  customer?: number | string | null;
  status_filter?: string | null;
  from_date?: string | null;
  to_date?: string | null;
}

export interface ShipmentReportPayload {
  duration?: string;
  from_date?: string;
  to_date?: string;
  start_date?: string;
  end_date?: string;
  business_type?: 'agency' | 'trading' | 'store' | 'all';
  customer_id?: number;
  customer_name?: string;
  supplier_id?: number;
  supplier_name?: string;
  sales_person_id?: number;
  sales_person_name?: string;
  sales_person?: string;
  product_id?: number;
  product_name?: string;
}

export interface ShipmentReportRow {
  business_type: string;
  customer_name: string;
  supplier_name: string;
  sales_person: string;
  product_name: string;
  
  sub_po: string;
  ertex_etd: string;
  inv_no: string;
  invoice_date: string;
  etd: string;
  eta: string;
  transit_time: string;
  container_no: string;
  liner: string;
  quantity: number;
  value: number;
  doc_status: string;
  payment_date: string;
  payment_status: string;
}

export interface ShipmentReportSummary {
  total_records: number;
  total_quantity: number;
  total_value: number;
}

export interface ShipmentReportAPIResponse {
  success: boolean;
  message: string;
  summary: ShipmentReportSummary;
  data: ShipmentReportRow[];
  errors?: any[];
}

// ─── Open Order Status Hierarchy Types ──────────────────────────────────────
export interface OpenOrderStatusSummary {
  total_records: number;
  total_product_quantity: number;
  total_scheduled_quantity: number;
  total_shipment_quantity: number;
  total_balance_quantity: number;
  business_type?: string;
}

export interface OpenOrderStatusMain {
  po_no: string;
  po_date: string;
  invoice_no?: string;
  inv_date?: string;
  product?: string;
  items?: string;
  product_qty?: number;
  schedule_qty?: number;
  shipment_qty?: number;
  balance_qty?: number;
  uom?: string;
  customer_name?: string;
  supplier_name?: string;
  business_type?: string;
  order_status?: string;
}

export interface OpenOrderStatusSubPO {
  po_id?: number;
  po_no?: string;
  po_date?: string;
  ordered_qty?: number;
  unit_price?: number;
  total_value?: number;
  uom?: string;
}

export interface OpenOrderStatusSchedule {
  schedule_id?: number;
  schedule_no?: string;
  scheduled_date?: string;
  scheduled_qty?: number;
  status?: string;
  shipments?: OpenOrderStatusShipment[];
}

export interface OpenOrderStatusPayment {
  payment_id?: number;
  payment_no?: string;
  payment_date?: string;
  paid_amount?: number;
  payment_status?: string;
}

export interface OpenOrderStatusInvoice {
  invoice_id?: number;
  invoice_no?: string;
  invoice_date?: string;
  invoice_amount?: number;
  status?: string;
  payments?: OpenOrderStatusPayment[];
}

export interface OpenOrderStatusShipment {
  shipment_id?: number;
  shipment_no?: string;
  shipment_date?: string;
  shipped_qty?: number;
  container_no?: string;
  vessel_liner?: string;
  status?: string;
  schedules?: OpenOrderStatusSchedule[];
  invoices?: OpenOrderStatusInvoice[];
}

export interface OpenOrderStatusSub {
  po?: OpenOrderStatusSubPO;
  schedules?: OpenOrderStatusSchedule[];
  shipments?: OpenOrderStatusShipment[];
}

export interface OpenOrderStatusItem {
  main: OpenOrderStatusMain;
  sub?: OpenOrderStatusSub;
  [key: string]: any;
}

export interface OpenOrderStatusAPIResponse {
  success: boolean;
  message: string;
  summary: OpenOrderStatusSummary;
  data: OpenOrderStatusItem[];
  errors?: any[];
}



