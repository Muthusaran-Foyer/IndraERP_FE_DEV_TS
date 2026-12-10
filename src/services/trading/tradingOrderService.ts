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

export const tradingOrderService = {
  getOrders: async (page: number, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblmasterordertrading/additional/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching trading customer orders:', error);
      throw error;
    }
  },

  filterOrders: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblmasterordertrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblmasterordertrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering trading customer orders:', error);
      throw error;
    }
  },

  searchOrders: async (page: number, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblmasterordertrading/search/', {
        params: { page, search }
      });
      return response;
    } catch (error) {
      console.error(`Error searching trading customer orders for "${search}":`, error);
      throw error;
    }
  },

  getOrderById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblmasterordertrading/?id=${id}`);
      return response;
    } catch (error) {
      console.error(`Error fetching trading customer order by id ${id}:`, error);
      throw error;
    }
  },

  createOrder: async (payload: any): Promise<any> => {
    try {
      const data = { ...payload };
      const userId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      if (!data.created_by) data.created_by = userId;
      data.last_updated_by = data.last_updated_by || userId;
      data.last_updated_date = data.last_updated_date || nowIso;
      enrichDetailsWithTracking(data, userId, nowIso);

      const response = await apiClient.post<any>('/api/tradingapp/tblmasterordertrading/', data);
      return response;
    } catch (error) {
      console.error('Error creating trading customer order:', error);
      throw error;
    }
  },

  updateOrder: async (id: string | number, payload: any): Promise<any> => {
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

      const response = await apiClient.patch<any>('/api/tradingapp/tblmasterordertrading/', data);
      return response;
    } catch (error) {
      console.error(`Error updating trading customer order ${id}:`, error);
      throw error;
    }
  },

  deleteOrder: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/tradingapp/tblmasterordertrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting trading customer order ${id}:`, error);
      throw error;
    }
  },

  exportOrders: async (searchQuery?: string): Promise<Blob> => {
    try {
      const token = useAuthStore.getState().accessToken;
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      let url = `${BASE_URL}/api/tradingapp/tblmasterordertrading/export/`;
      if (searchQuery) {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers,
      });

      if (!response.ok) {
        throw new Error('Failed to export trading customer orders');
      }

      return await response.blob();
    } catch (error) {
      console.error('Error exporting trading customer orders:', error);
      throw error;
    }
  },

  getCustomerOrderKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblmasterordertrading/kpi/');
  },

  getTransactionWorkflow: async (id: string | number): Promise<any> => {
    return apiClient.get<any>(`/api/tradingapp/transaction-workflow/${id}/`, {
      params: { type: 'order' }
    });
  },

  getAmendHistory: async (orderId: string | number, page: number = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblmasterordertrading/amend-history/', {
        params: { order_id: orderId, page }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch trading customer order amend history", error);
      throw error;
    }
  },
};
