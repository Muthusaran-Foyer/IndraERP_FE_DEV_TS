import { apiClient } from '@/lib/api-client';

export const salesTargetService = {
  getSalesTargets: async (page: number, searchQuery: string) => {
    try {
      let data;
      if (searchQuery.trim() !== '') {
        data = await apiClient.get<any>('/api/configapp/tblsalestarget/search/', {
          params: { page, search: searchQuery },
        });
      } else {
        data = await apiClient.get<any>('/api/configapp/tblsalestarget/additional/', {
          params: { page },
        });
      }

      const results = data?.results || data || [];
      const count = data?.count || results.length || 0;

      return {
        results,
        count
      };
    } catch (error) {
      console.error("Error fetching sales targets:", error);
      return { results: [], count: 0 };
    }
  },
  deleteSalesTarget: async (id: string) => {
    return await apiClient.delete<any>('/api/configapp/tblsalestarget/', {
      params: { id },
    });
  },

  createSalesTarget: async (payload: any) => {
    return await apiClient.post<any>('/api/configapp/tblsalestarget/', payload);
  },
  updateSalesTarget: async (id: number | string, payload: any) => {
    return await apiClient.put<any>(`/api/configapp/tblsalestarget/`, { ...payload, id: id });
  },
  getSalesTargetById: async (id: string) => {
    const response = await apiClient.get<any>('/api/configapp/tblsalestarget/', {
      params: { id }
    });
    // The backend might return a single object or an array, so extract accordingly
    return response?.results?.[0] || response?.data?.[0] || response?.[0] || response?.results || response?.data || response;
  },
  getSalesOrganizationsDropdown: async () => {
    return await apiClient.get<any>('/api/agencyapp/dropdown/sales-organization/');
  },
  exportSalesTargets: async (params?: { search?: string; financial_year?: string }) => {
    return await apiClient.get<Blob>('/api/configapp/tblsalestarget/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  }
};
