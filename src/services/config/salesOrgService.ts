import { apiClient } from '@/lib/api-client';

export const salesOrgService = {
  getSalesOrgs: async (page: number, searchQuery: string, typeFilter: string, entriesPerPage: number) => {
    try {
      let data;
      if (searchQuery.trim() !== '') {
        data = await apiClient.get<any>('/api/configapp/tblsalesorganization/search/', {
          params: { page, search: searchQuery },
          forceRefresh: true,
        });
      } else {
        data = await apiClient.get<any>('/api/configapp/tblsalesorganization/additional/', {
          params: { page },
          forceRefresh: true,
        });
      }

      // If the backend returns data.results, we use it. 
      // If we need to filter by type locally (since API might not support type filter):
      let results = data?.results || data || [];
      const count = data?.count || results.length || 0;

      if (typeFilter !== 'All') {
        // Fallback local filter if the API doesn't support typeFilter
        // You might need to adjust field names to match your actual backend fields.
        results = results.filter((item: any) => {
          let t = item.org_type || item.type || item.Org_Type || item.Type || '';
          if (t === '1') t = 'Parent';
          if (t === '2') t = 'Child';
          return t === typeFilter;
        });
      }

      return {
        results,
        count
      };
    } catch (error) {
      console.error("Error fetching sales organizations:", error);
      return { results: [], count: 0 };
    }
  },
  getSalesOrgById: async (id: string) => {
    return await apiClient.get<any>(`/api/configapp/tblsalesorganization/?id=${id}`);
  },
  deleteSalesOrg: async (id: string | number) => {
    return await apiClient.delete(`/api/configapp/tblsalesorganization/`, { params: { id } });
  },
  createSalesOrg: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblsalesorganization/', data);
  },
  updateSalesOrg: async (id: string | number, data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblsalesorganization/`, { ...data, "id": id });
  },
  getOrgNameDropdown: async (userId?: string | number, userModule: string = 'Agency') => {
    const currentUserId = userId || localStorage.getItem('user_id') || localStorage.getItem('userId') || '30029';
    return await apiClient.get<any>('/api/configapp/tblsalesorganization/org-name-dropdown/', {
      params: {
        user_id: currentUserId,
        user_module: userModule
      }
    });
  }
};
