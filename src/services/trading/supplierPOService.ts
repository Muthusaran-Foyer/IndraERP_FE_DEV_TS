import { apiClient, BASE_URL } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

export const supplierPOService = {
  getPOs: async (page: number, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/additional/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching supplier purchase orders:', error);
      throw error;
    }
  },

  filterPOs: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblpurchaseorderheadertrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering supplier purchase orders:', error);
      throw error;
    }
  },

  searchPOs: async (page: number, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/search/', {
        params: { page, search }
      });
      return response;
    } catch (error) {
      console.error(`Error searching supplier purchase orders for "${search}":`, error);
      throw error;
    }
  },

  getPOById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblpurchaseorderheadertrading/`, {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching supplier purchase order by id ${id}:`, error);
      throw error;
    }
  },

  createPO: async (payload: any): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/tradingapp/tblpurchaseorderheadertrading/', payload);
      return response;
    } catch (error) {
      console.error('Error creating supplier purchase order:', error);
      throw error;
    }
  },

  updatePO: async (id: string | number, payload: any): Promise<any> => {
    try {
      const response = await apiClient.patch<any>('/api/tradingapp/tblpurchaseorderheadertrading/', {
        ...payload,
        id: typeof id === 'number' ? id : Number(id)
      });
      return response;
    } catch (error) {
      console.error(`Error updating supplier purchase order ${id}:`, error);
      throw error;
    }
  },

  deletePO: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>(`/api/tradingapp/tblpurchaseorderheadertrading/`, {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting supplier purchase order ${id}:`, error);
      throw error;
    }
  },

  exportPOs: async (searchQuery?: string): Promise<Blob> => {
    try {
      const token = useAuthStore.getState().accessToken;
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      let url = `${BASE_URL}/api/tradingapp/tblpurchaseorderheadertrading/export/`;
      if (searchQuery) {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        throw new Error('Failed to export supplier purchase orders');
      }

      return await response.blob();
    } catch (error) {
      console.error('Error exporting supplier purchase orders:', error);
      throw error;
    }
  },

  getSupplierPOKPI: async (params?: any): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/kpi/', { params });
  },

  getAmendHistory: async (poId: string | number, page: number = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/amend-history/', {
        params: { order_id: poId, po_id: poId, page }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch supplier PO amend history", error);
      return { data: [] };
    }
  }
};
