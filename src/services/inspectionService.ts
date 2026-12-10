import { apiClient } from '@/lib/api-client';

export interface InspectionReportPayload {
  container_no: string;
  buyer?: string;
  buyer_name?: string;
  supplier?: string;
  supplier_name?: string;
  fabric_quality?: string;
  vgn?: string;
  order_no?: string;
  inspection_site?: string;
  acceptance_limit?: number;
  location_captured?: string;
  inspector_name?: string;
  status?: string;
  result?: string;
  rolls?: any[];
  notes?: string;
}

export const inspectionService = {
  getReports: async (params?: Record<string, any>) => {
    const response: any = await apiClient.get('/api/inspectionapp/reports/', { params });
    return response.data;
  },

  getReportById: async (id: string | number) => {
    const response: any = await apiClient.get(`/api/inspectionapp/reports/${id}/`);
    return response.data;
  },

  createReport: async (payload: InspectionReportPayload) => {
    const response: any = await apiClient.post('/api/inspectionapp/reports/', payload);
    return response.data;
  },

  updateReport: async (id: string | number, payload: Partial<InspectionReportPayload>) => {
    const response: any = await apiClient.patch(`/api/inspectionapp/reports/${id}/`, payload);
    return response.data;
  },

  deleteReport: async (id: string | number) => {
    const response: any = await apiClient.delete(`/api/inspectionapp/reports/${id}/`);
    return response.data;
  },

  getKPIs: async () => {
    const response: any = await apiClient.get('/api/inspectionapp/reports/kpi/');
    return response.data;
  },

  submitForReview: async (id: string | number) => {
    const response: any = await apiClient.post(`/api/inspectionapp/reports/${id}/submit-for-review/`);
    return response.data;
  },

  approveReport: async (id: string | number) => {
    const response: any = await apiClient.post(`/api/inspectionapp/reports/${id}/approve/`);
    return response.data;
  },

  exportReports: async (params?: Record<string, any>) => {
    return await apiClient.get<Blob>('/api/inspectionapp/reports/export/', {
      params,
      responseType: 'blob'
    });
  },

  saveDraft: async (payload: { container_no: string; draft_data: any }) => {
    const response: any = await apiClient.post('/api/inspectionapp/drafts/', payload);
    return response.data;
  }
};
