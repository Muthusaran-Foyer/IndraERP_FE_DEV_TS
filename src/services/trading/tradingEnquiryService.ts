import { apiClient, BASE_URL } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

export interface TradingEnquiryDetail {
  id: number;
  ed_quantity: string;
  ed_description: string;
  ed_pid: number;
  ed_product_id: number;
}

export interface RawTradingEnquiry {
  id: number;
  TblEnquiryheaderindetailsTrading: TradingEnquiryDetail[];
  e_code: string;
  e_date: string;
  e_type: number;
  created_date: string;
  last_updated_date: string | null;
  deleted_date: string | null;
  deleted: boolean;
  com_key: string;
  e_customer_id: number;
  e_contact_id: number | null;
  e_sales_person: number;
  created_by: number;
  last_updated_by: number;
  deleted_by: number | null;
  status?: string;
}

export interface PaginatedTradingEnquiryResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: RawTradingEnquiry[];
}

const getCurrentUserId = (): number | undefined => {
  try {
    const authUser = useAuthStore.getState().user;
    const storeId = parseInt(String(authUser?.id || authUser?.user_id || '0'), 10);
    if (!isNaN(storeId) && storeId > 0) return storeId;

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
    const authStorageStr = localStorage.getItem('auth-storage');
    if (authStorageStr) {
      const authStorage = JSON.parse(authStorageStr);
      const u = authStorage?.state?.user;
      const parsed = parseInt(u?.id || u?.user_id || '0', 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
  } catch {}
  return undefined;
};

const enrichDetailsWithTracking = (payload: any, userId: number | undefined, nowIso: string) => {
  if (!payload || typeof payload !== 'object') return;
  Object.keys(payload).forEach(key => {
    if (Array.isArray(payload[key])) {
      payload[key] = payload[key].map((item: any) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            ...item,
            ...(item.last_updated_by || userId ? { last_updated_by: item.last_updated_by || userId } : {}),
            last_updated_date: item.last_updated_date || nowIso
          };
        }
        return item;
      });
    }
  });
};

export const tradingEnquiryService = {
  getTradingEnquiries: async (page: number, searchQuery?: string, filters?: any): Promise<PaginatedTradingEnquiryResponse> => {
    let params: any = { page };
    if (filters) {
      params = { ...params, ...filters };
    }
    
    if (searchQuery && searchQuery.trim() !== '') {
      params.search = searchQuery;
      return apiClient.get<PaginatedTradingEnquiryResponse>('/api/tradingapp/tblenquiryheadertrading/search/', {
        params,
      });
    } else {
      return apiClient.get<PaginatedTradingEnquiryResponse>('/api/tradingapp/tblenquiryheadertrading/additional/', {
        params,
      });
    }
  },

  filterTradingEnquiries: async (page: number, filters: any): Promise<PaginatedTradingEnquiryResponse> => {
    return apiClient.get<PaginatedTradingEnquiryResponse>('/api/tradingapp/tblenquiryheadertrading/filter/', {
      params: { page, ...filters },
    });
  },

  deleteTradingEnquiry: async (id: number): Promise<any> => {
    return apiClient.delete<any>('/api/tradingapp/tblenquiryheadertrading/', {
      params: { id },
    });
  },

  exportTradingEnquiries: async (searchQuery?: string, filters?: any): Promise<Blob> => {
    const token = useAuthStore.getState().accessToken;
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let url = `${BASE_URL}/api/tradingapp/tblenquiryheadertrading/export/`;
    const params = new URLSearchParams();
    
    if (searchQuery) {
      params.append('search', searchQuery);
    }
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, String(value));
        }
      });
    }

    const queryString = params.toString();
    if (queryString) {
      url += `?${queryString}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
    });
    if (!response.ok) {
      throw new Error('Failed to export enquiries');
    }
    return response.blob();
  },

  createTradingEnquiry: async (payload: any): Promise<any> => {
    const data = { ...payload };
    const userId = getCurrentUserId();
    const nowIso = new Date().toISOString();
    if (!data.created_by && userId) data.created_by = userId;
    if (!data.last_updated_by && userId) data.last_updated_by = userId;
    data.last_updated_date = data.last_updated_date || nowIso;
    enrichDetailsWithTracking(data, userId, nowIso);

    return apiClient.post('/api/tradingapp/tblenquiryheadertrading/', data);
  },

  createEnquiry: async (payload: any): Promise<any> => {
    return tradingEnquiryService.createTradingEnquiry(payload);
  },

  getTradingEnquiryById: async (id: string): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblenquiryheadertrading/', {
      params: { id }
    });
  },

  updateTradingEnquiry: async (id: string | number, payload: any): Promise<any> => {
    const data: any = {
      ...payload,
      id: typeof id === 'number' ? id : Number(id)
    };
    const userId = getCurrentUserId();
    const nowIso = new Date().toISOString();

    delete data.created_by;

    if (!data.last_updated_by && userId) data.last_updated_by = userId;
    data.last_updated_date = data.last_updated_date || nowIso;
    enrichDetailsWithTracking(data, userId, nowIso);

    return apiClient.patch('/api/tradingapp/tblenquiryheadertrading/', data);
  },

  exportRFQ: async (id: string): Promise<Blob> => {
    try {
      const response = await fetch(`${BASE_URL}/api/tradingapp/tblenquiryheadertrading/${id}/export_rfq/`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${useAuthStore.getState().accessToken}`
        }
      });
      if (!response.ok) throw new Error('Failed to generate RFQ');
      return await response.blob();
    } catch (error) {
      console.error("Failed to export RFQ", error);
      throw error;
    }
  },

  dispatchRFQMail: async (payload: FormData): Promise<any> => {
    const token = useAuthStore.getState().accessToken;
    const response = await fetch(`${BASE_URL}/api/mailapp/messages/send/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: payload
    });
    if (!response.ok) {
      throw new Error('Failed to send RFQ mail');
    }
    return response.json();
  },

  getTradingEnquiryKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblenquiryheadertrading/kpi/');
  },

  getTransactionWorkflow: async (id: string | number): Promise<any> => {
    return apiClient.get<any>(`/api/tradingapp/transaction-workflow/${id}/`, {
      params: { type: 'enquiry' }
    });
  },
};
