import { apiClient } from '@/lib/api-client';

export interface CustomerOverviewDetailsPayload {
  customer_id: number | string;
  industry_type: 'all' | 'agency' | 'trading' | 'store' | string;
  fetch_type?: string;
  page?: number;
  page_size?: number;
}

export interface CustomerOverviewDetails {
  id: number;
  name: string;
  display_name: string;
  customer_code: string;
  customer_type: string;
  gst_no: string;
  pan_no: string;
  primary_contact: string;
  designation: string;
  phone: string;
  email: string;
  address: string;
  status: string;
}

export const dashboardService = {
  getCustomerOverviewDetails: async (payload: CustomerOverviewDetailsPayload): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/customer-overview/details/', {
        customer_id: Number(payload.customer_id) || payload.customer_id,
        industry_type: payload.industry_type.toLowerCase()
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to fetch customer overview details:", error);
      throw error;
    }
  },

  getCustomerOverviewFinancials: async (payload: CustomerOverviewDetailsPayload): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/customer-overview/financials/', {
        customer_id: Number(payload.customer_id) || payload.customer_id,
        industry_type: payload.industry_type.toLowerCase()
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error: any) {
      console.warn("Failed to fetch customer overview financials, falling back to empty financials:", error?.message || error);
      return { data: { kpi_cards: {} } };
    }
  },

  getCustomerOverviewCardsSummary: async (payload: { customer_id: number | string; industry_type: string; fromDate: string; toDate: string }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/customer-overview/cards-summary/', {
        customer_id: String(payload.customer_id),
        industry_type: payload.industry_type.toLowerCase(),
        fromDate: payload.fromDate,
        toDate: payload.toDate
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error: any) {
      console.warn("Failed to fetch customer overview cards summary, falling back to empty breakdown:", error?.message || error);
      return { data: { monthly_creation_breakdown: [] } };
    }
  },

  getCustomerOverviewTreeFlow: async (payload: CustomerOverviewDetailsPayload): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/customer-overview/tree-flow/', {
        customer_id: Number(payload.customer_id) || payload.customer_id,
        industry_type: payload.industry_type.toLowerCase(),
        fetch_type: payload.fetch_type ? payload.fetch_type.toLowerCase() : 'all',
        page: payload.page || 1,
        page_size: payload.page_size || 50
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to fetch customer overview tree flow:", error);
      throw error;
    }
  },

  searchCustomerOverviewPO: async (payload: { customer_id: number | string; search_query: string; industry_type: string; fetch_type?: string; page?: number; page_size?: number }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/customer-overview/po-search/', {
        customer_id: Number(payload.customer_id) || payload.customer_id,
        search_query: payload.search_query,
        industry_type: payload.industry_type.toLowerCase(),
        fetch_type: payload.fetch_type ? payload.fetch_type.toLowerCase() : 'all',
        page: payload.page || 1,
        page_size: payload.page_size || 50
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to search customer overview PO:", error);
      throw error;
    }
  },

  getSupplierOverviewDetails: async (payload: { supplier_id: number | string; industry_type: string }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/supplier-overview/details/', {
        supplier_id: Number(payload.supplier_id) || payload.supplier_id,
        industry_type: payload.industry_type.toLowerCase()
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to fetch supplier overview details:", error);
      throw error;
    }
  },

  getSupplierOverviewFinancials: async (payload: { supplier_id: number | string; industry_type: string }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/supplier-overview/financials/', {
        supplier_id: Number(payload.supplier_id) || payload.supplier_id,
        industry_type: payload.industry_type.toLowerCase()
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error: any) {
      console.warn("Failed to fetch supplier overview financials, falling back to empty financials:", error?.message || error);
      return { data: { kpi_cards: {} } };
    }
  },

  getSupplierOverviewCardsSummary: async (payload: { supplier_id: number | string; industry_type: string; fromDate: string; toDate: string }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/supplier-overview/cards-summary/', {
        supplier_id: String(payload.supplier_id),
        industry_type: payload.industry_type.toLowerCase(),
        fromDate: payload.fromDate,
        toDate: payload.toDate
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error: any) {
      console.warn("Failed to fetch supplier overview cards summary, falling back to empty breakdown:", error?.message || error);
      return { data: { monthly_creation_breakdown: [] } };
    }
  },

  getSupplierOverviewTreeFlow: async (payload: { supplier_id: number | string; industry_type: string; fetch_type?: string; page?: number; page_size?: number }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/supplier-overview/tree-flow/', {
        supplier_id: Number(payload.supplier_id) || payload.supplier_id,
        industry_type: payload.industry_type.toLowerCase(),
        fetch_type: payload.fetch_type ? payload.fetch_type.toLowerCase() : 'all',
        page: payload.page || 1,
        page_size: payload.page_size || 50
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to fetch supplier overview tree flow:", error);
      throw error;
    }
  },

  searchSupplierOverviewPO: async (payload: { supplier_id: number | string; search_query: string; industry_type: string; fetch_type?: string; page?: number; page_size?: number }): Promise<any> => {
    try {
      const response: any = await apiClient.post('/api/supplier-overview/po-search/', {
        supplier_id: Number(payload.supplier_id) || payload.supplier_id,
        search_query: payload.search_query,
        industry_type: payload.industry_type.toLowerCase(),
        fetch_type: payload.fetch_type ? payload.fetch_type.toLowerCase() : 'all',
        page: payload.page || 1,
        page_size: payload.page_size || 50
      }, { skipInvalidation: true });
      return response?.data || response;
    } catch (error) {
      console.error("Failed to search supplier overview PO:", error);
      throw error;
    }
  }
};

