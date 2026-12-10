import { apiClient } from '@/lib/api-client';

export interface RFQRecord {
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

export interface GenerateRFQPayload {
  enquiry_id: number;
  supplier_ids: number[];
  remarks?: string;
  products_data?: any[];
  custom_html?: string;
  email_content?: any;
}

export const agencyRFQService = {
  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const searchQuery = filters.searchQuery ?? filters.search;
      const isSearch = searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '';

      const isFilter = Boolean(
        filters.isFilter ||
        filters.filters ||
        filters.rfq_date ||
        filters.rfq_code ||
        filters.code ||
        filters.supplier ||
        filters.enquiry ||
        filters.enquiry_ref ||
        filters.status ||
        filters.from_date ||
        filters.to_date ||
        filters.from ||
        filters.to
      );

      if (isSearch && !isFilter) {
        return await agencyRFQService.search(String(searchQuery).trim(), page);
      }

      if (isFilter) {
        return await agencyRFQService.filter({ page, paginate: true, ...filters });
      }

      const params: any = { page, paginate: 'true', ...filters };
      const response = await apiClient.get<any>('/api/agencyapp/tblrfqagency/filter/', { params });
      return response;
    } catch (error) {
      console.error('Failed to fetch agency RFQs', error);
      throw error;
    }
  },

  search: async (searchTerm: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/agencyapp/tblrfqagency/search/', {
        params: { page, search: searchTerm, paginate: true }
      });
      return response;
    } catch (error) {
      console.error('Failed to search agency RFQs', error);
      throw error;
    }
  },

  filter: async (payload: any = {}): Promise<any> => {
    try {
      const params: any = {
        page: payload?.page || 1,
        paginate: true,
        ...payload
      };
      const response = await apiClient.get<any>('/api/agencyapp/tblrfqagency/filter/', { params });
      return response;
    } catch (error) {
      console.error('Failed to filter agency RFQs', error);
      throw error;
    }
  },

  getKPI: async (params: { from_date?: string; to_date?: string; com_key?: string } = {}): Promise<any> => {
    try {
      try {
        const response = await apiClient.get<any>('/api/agencyapp/tblrfqagency/kpi/', { params });
        return (response as any)?.data || response;
      } catch {
        const response = await apiClient.get<any>('/api/kpi/store-rfq/', {
          params: { business_type: 'agency', ...params }
        });
        return (response as any)?.data || response;
      }
    } catch (error) {
      console.error('Failed to fetch agency RFQ KPI', error);
      return null;
    }
  },

  getById: async (id: number | string): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/agencyapp/tblrfqagency/`, { params: { id } });
      return response;
    } catch (error) {
      console.error(`Failed to fetch agency RFQ ${id}`, error);
      throw error;
    }
  },

  create: async (data: any): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/agencyapp/tblrfqagency/', data);
      return response;
    } catch (error) {
      console.error('Failed to create agency RFQ', error);
      throw error;
    }
  },

  update: async (id: number | string, data: any): Promise<any> => {
    try {
      const response = await apiClient.put<any>('/api/agencyapp/tblrfqagency/', { id, ...data });
      return response;
    } catch (error) {
      console.error(`Failed to update agency RFQ ${id}`, error);
      throw error;
    }
  },

  delete: async (id: number | string): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/agencyapp/tblrfqagency/', { params: { id } });
      return response;
    } catch (error) {
      console.error(`Failed to delete agency RFQ ${id}`, error);
      throw error;
    }
  },

  generateRFQ: async (payload: GenerateRFQPayload): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/agencyapp/tblrfqagency/generate-rfq/', payload);
      return response;
    } catch (error) {
      console.error('Failed to generate agency RFQs', error);
      throw error;
    }
  },

  exportCSV: async (filters: any = {}): Promise<Blob> => {
    try {
      const response = await apiClient.get('/api/agencyapp/tblrfqagency/export/', {
        params: filters,
        responseType: 'blob'
      });
      return response as unknown as Blob;
    } catch (error) {
      console.error('Failed to export agency RFQ CSV', error);
      throw error;
    }
  }
};
