import { apiClient } from '@/lib/api-client';

export interface UserDetail {
  id: number;
  LeadId?: string;
  Salutation?: string;
  LeadFirstName?: string;
  LeadLastName?: string;
  CompanyName?: string;
  PhoneNo?: string;
  EmailId?: string;
  [key: string]: any;
}

export interface PrintTemplate {
  id?: number;
  template_code: string;
  template_name: string;
  menu_type: string;
  language: string;
  description: string;
  header_template?: string;
  footer_template?: string;
  machine_name?: string;
  ipaddress?: string;
  created_date?: string;
  last_updated_date?: string;
  deleted_date?: string | null;
  deleted?: boolean;
  com_key?: string;
  created_by?: number | UserDetail | null;
  last_updated_by?: number | UserDetail | null;
  deleted_by?: number | UserDetail | null;
}

export interface PaginatedPrintTemplateResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: PrintTemplate[];
}

export const printTemplateService = {
  // List with pagination
  getPrintTemplates: async (page: number = 1): Promise<PaginatedPrintTemplateResponse> => {
    const res = await apiClient.get<any>('/api/configapp/tblprinttemplate/additional/', {
      params: { page }
    });
    const target = res?.data || res;
    if (Array.isArray(target)) {
      return { count: target.length, next: null, previous: null, results: target };
    }
    if (target?.results) {
      return {
        count: target.count || target.results.length,
        next: target.next || null,
        previous: target.previous || null,
        results: target.results
      };
    }
    return { count: 0, next: null, previous: null, results: [] };
  },

  // Search API
  searchPrintTemplates: async (search: string, page: number = 1): Promise<PaginatedPrintTemplateResponse> => {
    const res = await apiClient.get<any>('/api/configapp/tblprinttemplate/search/', {
      params: { search, page }
    });
    const target = res?.data || res;
    if (Array.isArray(target)) {
      return { count: target.length, next: null, previous: null, results: target };
    }
    if (target?.results) {
      return {
        count: target.count || target.results.length,
        next: target.next || null,
        previous: target.previous || null,
        results: target.results
      };
    }
    return { count: 0, next: null, previous: null, results: [] };
  },

  // Filter API by date range
  filterPrintTemplates: async (fromDate?: string, toDate?: string, page: number = 1): Promise<PaginatedPrintTemplateResponse> => {
    const params: Record<string, any> = { page };
    if (fromDate) params.from = fromDate;
    if (toDate) params.to = toDate;
    const res = await apiClient.get<any>('/api/configapp/tblprinttemplate/filter/', {
      params
    });
    const target = res?.data || res;
    if (Array.isArray(target)) {
      return { count: target.length, next: null, previous: null, results: target };
    }
    if (target?.results) {
      return {
        count: target.count || target.results.length,
        next: target.next || null,
        previous: target.previous || null,
        results: target.results
      };
    }
    return { count: 0, next: null, previous: null, results: [] };
  },

  // Get Template by ID
  getPrintTemplateById: async (id: number | string): Promise<PrintTemplate> => {
    const res = await apiClient.get<any>(`/api/configapp/tblprinttemplate/?id=${id}`);
    const dataObj = res?.data !== undefined ? res.data : res;
    if (Array.isArray(dataObj)) return dataObj[0];
    if (dataObj?.results && Array.isArray(dataObj.results)) return dataObj.results[0];
    return dataObj;
  },

  // Get Templates by Menu Type
  getPrintTemplatesByMenuType: async (menuType: string): Promise<PrintTemplate[]> => {
    const res = await apiClient.get<any>('/api/configapp/tblprinttemplate/', {
      params: { menu_type: menuType }
    });
    const target = res?.data !== undefined ? res.data : res;
    if (Array.isArray(target)) return target;
    if (target?.results && Array.isArray(target.results)) return target.results;
    return target ? [target] : [];
  },


  // Create or Update Print Template
  savePrintTemplate: async (data: PrintTemplate): Promise<PrintTemplate> => {
    if (data.id) {
      try {
        return await apiClient.put<PrintTemplate>(`/api/configapp/tblprinttemplate/?id=${data.id}`, data);
      } catch {
        return await apiClient.post<PrintTemplate>(`/api/configapp/tblprinttemplate/?id=${data.id}`, data);
      }
    }
    return await apiClient.post<PrintTemplate>('/api/configapp/tblprinttemplate/', data);
  },

  // Create explicitly
  createPrintTemplate: async (data: Omit<PrintTemplate, 'id'>): Promise<PrintTemplate> => {
    return await apiClient.post<PrintTemplate>('/api/configapp/tblprinttemplate/', data);
  },

  // Update explicitly (id passed in URL query param and payload)
  updatePrintTemplate: async (data: PrintTemplate): Promise<PrintTemplate> => {
    try {
      return await apiClient.put<PrintTemplate>(`/api/configapp/tblprinttemplate/?id=${data.id}`, data);
    } catch {
      return await apiClient.post<PrintTemplate>(`/api/configapp/tblprinttemplate/?id=${data.id}`, data);
    }
  },

  // Delete Template (DELETE method with id query parameter)
  deletePrintTemplate: async (id: number | string): Promise<any> => {
    try {
      return await apiClient.delete(`/api/configapp/tblprinttemplate/?id=${id}`);
    } catch {
      return await apiClient.delete(`/api/configapp/tblprinttemplate/${id}/`);
    }
  }
};
