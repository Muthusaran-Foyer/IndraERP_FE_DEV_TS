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

const toPk = (val: any, fallback: number): number => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'number') return !isNaN(val) && val > 0 ? val : fallback;
  if (typeof val === 'object') {
    const pk = val.id ?? val.pk ?? val.user_id ?? val.userId;
    if (pk !== undefined && pk !== null && pk !== '') {
      const parsed = parseInt(String(pk), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return fallback;
  }
  const parsed = parseInt(String(val), 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : fallback;
};

const enrichDetailsWithTracking = (payload: any, userId: number, today: string) => {
  if (!payload || typeof payload !== 'object') return;
  Object.keys(payload).forEach(key => {
    if (Array.isArray(payload[key])) {
      payload[key] = payload[key].map((item: any) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            ...item,
            created_by: toPk(item.created_by, userId),
            created_date: typeof item.created_date === 'string' ? item.created_date.split('T')[0] : today,
            last_updated_by: toPk(item.last_updated_by, userId),
            last_updated_date: typeof item.last_updated_date === 'string' ? item.last_updated_date.split('T')[0] : today
          };
        }
        return item;
      });
    }
  });
};

export const supplierPriceListService = {
  getPriceLists: async (page: number, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblsupplierpricelisttrading/additional/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching supplier price lists:', error);
      throw error;
    }
  },

  filterPriceLists: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblsupplierpricelisttrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblsupplierpricelisttrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering supplier price lists:', error);
      throw error;
    }
  },

  searchPriceLists: async (page: number, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblsupplierpricelisttrading/search/', {
        params: { page, search }
      });
      return response;
    } catch (error) {
      console.error(`Error searching supplier price lists for "${search}":`, error);
      throw error;
    }
  },

  getPriceListById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblsupplierpricelisttrading/`, {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching supplier price list by id ${id}:`, error);
      throw error;
    }
  },

  createPriceList: async (payload: any): Promise<any> => {
    try {
      const userId = getCurrentUserId();
      const today = new Date().toISOString().split('T')[0];
      const data = {
        ...payload,
        created_by: toPk(payload.created_by, userId),
        created_date: typeof payload.created_date === 'string' ? payload.created_date.split('T')[0] : today,
        last_updated_by: toPk(payload.last_updated_by, userId),
        last_updated_date: typeof payload.last_updated_date === 'string' ? payload.last_updated_date.split('T')[0] : today,
      };
      enrichDetailsWithTracking(data, userId, today);

      const response = await apiClient.post<any>('/api/tradingapp/tblsupplierpricelisttrading/', data);
      return response;
    } catch (error) {
      console.error('Error creating supplier price list:', error);
      throw error;
    }
  },

  updatePriceList: async (id: string | number, payload: any): Promise<any> => {
    try {
      const userId = getCurrentUserId();
      const today = new Date().toISOString().split('T')[0];
      const data: any = {
        ...payload,
        id: typeof id === 'number' ? id : Number(id),
        created_by: toPk(payload.created_by, userId),
        created_date: typeof payload.created_date === 'string' ? payload.created_date.split('T')[0] : today,
        last_updated_by: toPk(payload.last_updated_by, userId),
        last_updated_date: typeof payload.last_updated_date === 'string' ? payload.last_updated_date.split('T')[0] : today,
      };
      enrichDetailsWithTracking(data, userId, today);

      const response = await apiClient.patch<any>('/api/tradingapp/tblsupplierpricelisttrading/', data);
      return response;
    } catch (error) {
      console.error(`Error updating supplier price list ${id}:`, error);
      throw error;
    }
  },

  deletePriceList: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/tradingapp/tblsupplierpricelisttrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting supplier price list ${id}:`, error);
      throw error;
    }
  },

  exportPriceLists: async (filters?: any): Promise<Blob> => {
    try {
      const response = await apiClient.get<Blob>('/api/tradingapp/tblsupplierpricelisttrading/export/', {
        params: filters,
        responseType: 'blob'
      });
      return response;
    } catch (error) {
      console.error('Error exporting supplier price lists:', error);
      throw error;
    }
  },

  getSupplierPriceListKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblsupplierpricelisttrading/kpi/');
  }
};
