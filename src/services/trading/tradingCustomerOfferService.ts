import { apiClient, BASE_URL } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const getCurrentUserId = (): number => {
  try {
    const userIdStr = localStorage.getItem('userId') || localStorage.getItem('user_id');
    if (userIdStr) {
      const parsed = parseInt(userIdStr, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userObj = JSON.parse(userStr);
      const parsed = parseInt(userObj?.id || userObj?.user_id || userObj?.userId || '0', 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch {}
  return 1;
};

const enrichDetailsWithTracking = (payload: any, userId: number, nowIso: string) => {
  if (!payload || typeof payload !== 'object') return;
  Object.keys(payload).forEach(key => {
    if (Array.isArray(payload[key])) {
      payload[key] = payload[key].map((item: any) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            ...item,
            last_updated_by: item.last_updated_by || userId,
            last_updated_date: item.last_updated_date || nowIso
          };
        }
        return item;
      });
    }
  });
};

export const tradingCustomerOfferService = {
  getOffers: async (page: number, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblquotationheadertrading/additional/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching trading customer offers:', error);
      throw error;
    }
  },

  filterOffers: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, ...filters };
      }
      const response = await apiClient.post<any>('/api/tradingapp/tblquotationheadertrading/filter/', payload);
      return response;
    } catch (error) {
      console.error('Error filtering trading customer offers:', error);
      throw error;
    }
  },

  searchOffers: async (page: number, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblquotationheadertrading/search/', {
        params: { page, search }
      });
      return response;
    } catch (error) {
      console.error(`Error searching trading customer offers for "${search}":`, error);
      throw error;
    }
  },

  getOfferById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblquotationheadertrading/`, {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching trading customer offer by id ${id}:`, error);
      throw error;
    }
  },

  createOffer: async (payload: any): Promise<any> => {
    try {
      const data = { ...payload };
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      if (!data.created_by) data.created_by = userId;
      data.last_updated_by = data.last_updated_by || userId;
      data.last_updated_date = data.last_updated_date || nowIso;
      enrichDetailsWithTracking(data, userId, nowIso);

      const response = await apiClient.post<any>('/api/tradingapp/tblquotationheadertrading/', data);
      return response;
    } catch (error) {
      console.error('Error creating trading customer offer:', error);
      throw error;
    }
  },

  updateOffer: async (id: string | number, payload: any): Promise<any> => {
    try {
      const data: any = {
        ...payload,
        id: typeof id === 'number' ? id : Number(id)
      };
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();

      delete data.created_by;

      data.last_updated_by = data.last_updated_by || userId;
      data.last_updated_date = data.last_updated_date || nowIso;
      enrichDetailsWithTracking(data, userId, nowIso);

      const response = await apiClient.patch<any>('/api/tradingapp/tblquotationheadertrading/', data);
      return response;
    } catch (error) {
      console.error(`Error updating trading customer offer ${id}:`, error);
      throw error;
    }
  },

  deleteOffer: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/tradingapp/tblquotationheadertrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting trading customer offer ${id}:`, error);
      throw error;
    }
  },

  exportOffers: async (searchQuery?: string, filters?: any): Promise<Blob> => {
    try {
      const params: any = {};
      if (searchQuery) params.search = searchQuery;
      if (filters) {
        Object.assign(params, filters);
      }
      
      return await apiClient.get<Blob>('/api/tradingapp/tbloffersmastertrading/export/', {
        params,
        responseType: 'blob'
      });
    } catch (error) {
      console.error('Error exporting trading customer offers:', error);
      throw error;
    }
  },

  getCustomerOfferKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblquotationheadertrading/kpi/');
  },

  getTransactionWorkflow: async (id: string | number): Promise<any> => {
    return apiClient.get<any>(`/api/tradingapp/transaction-workflow/${id}/`, {
      params: { type: 'customer_offer' }
    });
  },
};
