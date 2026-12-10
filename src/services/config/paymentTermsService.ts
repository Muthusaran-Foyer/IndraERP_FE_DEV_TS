import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const getCurrentUserId = () => {
  const user = useAuthStore.getState().user;
  const rawId = user?.id || user?.user_id || (typeof window !== 'undefined' ? (localStorage.getItem('userId') || localStorage.getItem('user_id')) : null);
  const parsed = parseInt(String(rawId), 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : null;
};

export const paymentTermsService = {
  getPaymentTerms: async (page: number, searchQuery: string) => {
    try {
      let data;
      if (searchQuery.trim() !== '') {
        data = await apiClient.get<any>('/api/configapp/tblpaymentterms/search/', {
          params: { page, search: searchQuery },
        });
      } else {
        data = await apiClient.get<any>('/api/configapp/tblpaymentterms/additional/', {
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
      console.error("Error fetching payment terms:", error);
      return { results: [], count: 0 };
    }
  },
  getPaymentTermById: async (id: number | string) => {
    return await apiClient.get<any>(`/api/configapp/tblpaymentterms/?id=${id}`);
  },
  createPaymentTerm: async (data: any) => {
    const currentUserId = getCurrentUserId();
    const nowIso = new Date().toISOString();
    const payload = {
      deleted: false,
      created_by: currentUserId,
      last_updated_by: currentUserId,
      created_date: nowIso,
      last_updated_date: nowIso,
      ...data,
      ...(data?.created_by !== undefined ? { created_by: data.created_by } : { created_by: currentUserId }),
      ...(data?.last_updated_by !== undefined ? { last_updated_by: data.last_updated_by } : { last_updated_by: currentUserId }),
      ...(data?.created_date !== undefined ? { created_date: data.created_date } : { created_date: nowIso }),
      ...(data?.last_updated_date !== undefined ? { last_updated_date: data.last_updated_date } : { last_updated_date: nowIso }),
      ...(data?.deleted !== undefined ? { deleted: data.deleted } : { deleted: false })
    };
    return await apiClient.post<any>(`/api/configapp/tblpaymentterms/`, payload);
  },
  updatePaymentTerm: async (id: number | string, data: any) => {
    const currentUserId = getCurrentUserId();
    const nowIso = new Date().toISOString();
    return await apiClient.put<any>(`/api/configapp/tblpaymentterms/`, {
      ...data,
      id: id,
      last_updated_by: data?.last_updated_by !== undefined ? data.last_updated_by : currentUserId,
      last_updated_date: data?.last_updated_date !== undefined ? data.last_updated_date : nowIso
    });
  },
  deletePaymentTerm: async (id: number | string) => {
    return await apiClient.delete<any>(`/api/configapp/tblpaymentterms/`, {
      params: { id }
    });
  },
  exportPaymentTerms: async (params?: { search?: string }) => {
    return await apiClient.get<Blob>('/api/configapp/tblpaymentterms/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  }
};
