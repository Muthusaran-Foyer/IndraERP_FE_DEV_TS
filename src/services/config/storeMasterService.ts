import { apiClient } from '@/lib/api-client';

export const storeMasterService = {
  getStores: async (page: number, searchQuery: string) => {
    try {
      let data;
      if (searchQuery.trim() !== '') {
        data = await apiClient.get<any>('/api/configapp/tblstoremaster/search/', {
          params: { page, search: searchQuery },
        });
      } else {
        data = await apiClient.get<any>('/api/configapp/tblstoremaster/additional/', {
          params: { page },
        });
      }

      let results = data?.results || data || [];
      const count = data?.count || results.length || 0;

      return {
        results,
        count
      };
    } catch (error) {
      console.error("Error fetching stores:", error);
      return { results: [], count: 0 };
    }
  },
  getStoreDropdown: async () => {
    try {
      const response = await apiClient.get<any>('/api/configapp/tblstoremaster/dropdown/');
      return response;
    } catch (error) {
      console.error("Error fetching store master dropdown:", error);
      throw error;
    }
  },
  getStoreById: async (id: number | string) => {
    return await apiClient.get<any>(`/api/configapp/tblstoremaster/?id=${id}`);
  },
  createStore: async (data: any) => {
    return await apiClient.post<any>(`/api/configapp/tblstoremaster/`, data);
  },
  updateStore: async (id: number | string, data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblstoremaster/`, {
      ...data,
      id: id
    });
  },
  deleteStore: async (id: number | string) => {
    return await apiClient.delete<any>(`/api/configapp/tblstoremaster/`, {
      params: { id }
    });
  },
  getStoreItems: async (store_id: string | number) => {
    return await apiClient.get<any>('/api/agencyapp/dropdown/store-details/', { params: { store_id } });
  },
  createStoreItem: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblstoredetails/', data);
  },
  updateStoreItem: async (id: number | string, data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblstoredetails/`, {
      ...data,
      id: id
    });
  },
  exportStores: async (params?: { search?: string }) => {
    return await apiClient.get<Blob>('/api/configapp/tblstoremaster/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  }
};
