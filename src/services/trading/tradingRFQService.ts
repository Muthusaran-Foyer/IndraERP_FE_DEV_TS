import { apiClient } from '@/lib/api-client';

export interface TradingRFQRecord {
  id: number;
  rfq_code: string;
  rfq_date: string;
  customer_id: any;
  supplier_id: any;
  enquiry_id: any;
  customer_offer_id: any;
  products_data: any[];
  is_mail_sent: boolean;
  is_rfq_generated: boolean;
  status: string;
  remarks: string;
  created_by: any;
  created_date: string;
}

export interface GenerateTradingRFQPayload {
  enquiry_id: number;
  supplier_ids?: number[];
  contact_ids?: number[];
  custom_emails?: string[];
  remarks?: string;
  products_data?: any[];
  custom_html?: string;
  email_content?: any;
}

export const tradingRFQService = {
  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page, paginate: true, ...filters };
      const response = await apiClient.get<any>('/api/tradingapp/tblrfqtrading/additional/', { params });
      return response;
    } catch (error) {
      console.error('Failed to fetch trading RFQs', error);
      throw error;
    }
  },

  getAdditional: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page, paginate: true, ...filters };
      const response = await apiClient.get<any>('/api/tradingapp/tblrfqtrading/additional/', { params });
      return response;
    } catch (error) {
      console.error('Failed to fetch trading RFQs (additional)', error);
      throw error;
    }
  },

  search: async (page = 1, search = '', extraParams: any = {}): Promise<any> => {
    try {
      const params: any = { page, search, paginate: true, ...extraParams };
      const response = await apiClient.get<any>('/api/tradingapp/tblrfqtrading/search/', { params });
      return response;
    } catch (error) {
      console.error('Failed to search trading RFQs', error);
      throw error;
    }
  },

  filter: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page, paginate: true, ...filters };
      const response = await apiClient.get<any>('/api/tradingapp/tblrfqtrading/filter/', { params });
      return response;
    } catch (error) {
      console.error('Failed to filter trading RFQs', error);
      throw error;
    }
  },

  getById: async (id: number | string): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblrfqtrading/`, { params: { id } });
      return response;
    } catch (error) {
      console.error(`Failed to fetch trading RFQ ${id}`, error);
      throw error;
    }
  },

  create: async (data: any): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/tradingapp/tblrfqtrading/', data);
      return response;
    } catch (error) {
      console.error('Failed to create trading RFQ', error);
      throw error;
    }
  },

  update: async (id: number | string, data: any): Promise<any> => {
    try {
      const response = await apiClient.put<any>('/api/tradingapp/tblrfqtrading/', { id, ...data });
      return response;
    } catch (error) {
      console.error(`Failed to update trading RFQ ${id}`, error);
      throw error;
    }
  },

  delete: async (id: number | string): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/tradingapp/tblrfqtrading/', { params: { id } });
      return response;
    } catch (error) {
      console.error(`Failed to delete trading RFQ ${id}`, error);
      throw error;
    }
  },

  generateRFQ: async (payload: GenerateTradingRFQPayload): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/tradingapp/tblrfqtrading/generate-rfq/', payload);
      return response;
    } catch (error) {
      console.error('Failed to generate trading RFQs', error);
      throw error;
    }
  },

  exportCSV: async (filters: any = {}): Promise<Blob> => {
    try {
      const response = await apiClient.get('/api/tradingapp/tblrfqtrading/export/', {
        params: filters,
        responseType: 'blob'
      });
      return response as unknown as Blob;
    } catch (error) {
      console.error('Failed to export trading RFQ CSV', error);
      throw error;
    }
  }
};
