import { apiClient } from '@/lib/api-client';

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

export const tradingScheduleService = {
  filterSchedules: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblscheduletrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblscheduletrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering trading schedules:', error);
      throw error;
    }
  },

  exportSchedules: async (searchQuery?: string, filters?: any): Promise<Blob> => {
    try {
      const params: any = {};
      if (searchQuery) params.search = searchQuery;
      if (filters) {
        if (filters.from) params.from = filters.from;
        if (filters.to) params.to = filters.to;
        if (filters.customer) params.customer = filters.customer;
        if (filters.supplier) params.supplier = filters.supplier;
        if (filters.order) params.order = filters.order;
        if (filters.approvalstatus) params.approvalstatus = filters.approvalstatus;
        if (filters.code) params.code = filters.code;
      }
      try {
        const response = await apiClient.get<Blob>('/api/tradingapp/tblscheduletrading/export/', {
          params,
          responseType: 'blob'
        });
        return response as unknown as Blob;
      } catch (getErr: any) {
        if (getErr?.status === 405 || getErr?.response?.status === 405) {
          const postRes = await apiClient.post<Blob>('/api/tradingapp/tblscheduletrading/export/', params, {
            responseType: 'blob'
          });
          return postRes as unknown as Blob;
        }
        throw getErr;
      }
    } catch (error) {
      console.error('Error exporting trading schedules:', error);
      throw error;
    }
  },

  getSchedule: async (id: string | number) => {
    try {
      const res: any = await apiClient.get('/api/tradingapp/tblscheduletrading/', {
        params: { id }
      });
      return res.data || res;
    } catch (error) {
      console.error(`Error fetching schedule ${id}:`, error);
      throw error;
    }
  },

  getScheduleByCode: async (code: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/tblscheduletrading/by-code/${code}`);
      return response.data || response;
    } catch (error) {
      console.error(`Error fetching schedule by code ${code}:`, error);
      throw error;
    }
  },

  getScheduleById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblscheduletrading/', {
        params: { id }
      });
      return response.data || response;
    } catch (error) {
      console.error(`Error fetching schedule by id ${id}:`, error);
      throw error;
    }
  },

  createSchedule: async (payload: any) => {
    return apiClient.post('/api/tradingapp/tblscheduletrading/', payload);
  },

  updateSchedule: async (id: string | number | null | undefined, payload: any) => {
    let resolvedId: number | null = null;
    if (typeof id === 'number' && !isNaN(id)) {
      resolvedId = id;
    } else if (typeof id === 'string' && !isNaN(Number(id)) && Number(id) > 0) {
      resolvedId = Number(id);
    } else if (payload?.id !== undefined && payload?.id !== null && !isNaN(Number(payload.id)) && Number(payload.id) > 0) {
      resolvedId = Number(payload.id);
    }

    const data: any = {
      ...payload,
      id: resolvedId
    };
    const userId = getCurrentUserId();
    const nowIso = new Date().toISOString();

    delete data.created_by;

    data.last_updated_by = data.last_updated_by || userId;
    data.last_updated_date = data.last_updated_date || nowIso;
    enrichDetailsWithTracking(data, userId, nowIso);

    try {
      return await apiClient.patch('/api/tradingapp/tblscheduletrading/', data);
    } catch (patchErr: any) {
      if (patchErr?.response?.status === 405 || patchErr?.status === 405) {
        return await apiClient.put('/api/tradingapp/tblscheduletrading/', data);
      }
      throw patchErr;
    }
  },

  getScheduleKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblscheduletrading/kpi/');
  },

  getOrderScheduleAnalytics: async (customerOrderId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/reports/order-schedule-analytics/', {
        params: {
          bussiness_type: 'trading',
          customer_order_id: customerOrderId
        }
      });
      return response?.data || response;
    } catch (error) {
      console.error(`Error fetching order schedule analytics for ${customerOrderId}:`, error);
      throw error;
    }
  }
};
