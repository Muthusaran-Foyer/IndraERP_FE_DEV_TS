import { apiClient } from '@/lib/api-client';

export const companyMasterService = {
  getCompanies: async (page: number, searchQuery: string, custSupp?: string, pageSize: number = 10) => {
    try {
      const hasTypeFilter = custSupp !== undefined && custSupp !== null && custSupp !== '' && custSupp !== 'All';
      let data;
      if (searchQuery.trim() !== '') {
        const params: Record<string, any> = { page, page_size: pageSize, search: searchQuery };
        if (hasTypeFilter) params.cust_supp = custSupp;
        data = await apiClient.get<any>('/api/configapp/tblmastercompanydetails/search/', {
          params,
        });
      } else {
        const params: Record<string, any> = { page, page_size: pageSize };
        if (hasTypeFilter) params.cust_supp = custSupp;
        data = await apiClient.get<any>('/api/configapp/tblmastercompanydetails/additional/', {
          params,
        });
      }

      let results = data?.results || data || [];
      const count = data?.count ?? (Array.isArray(results) ? results.length : 0);

      return {
        results,
        count
      };
    } catch (error) {
      console.error("Error fetching companies:", error);
      return { results: [], count: 0 };
    }
  },
  deleteCompany: async (id: number | string) => {
    return await apiClient.delete<any>(`/api/configapp/tblmastercompanydetails/`, {
      params: { id }
    });
  },
  getCompanyById: async (id: string | number) => {
    return await apiClient.get<any>(`/api/configapp/tblmastercompanydetails/`, { params: { id } });
  },
  getCustomerOverviewDetails: async (payload: { customer_id: number; from_date: string; to_date: string }) => {
    return await apiClient.post<any>(`/api/customer-overview/details/`, payload);
  },
  getCustomerOverviewFinancials: async (payload: { customer_id: number; from_date: string; to_date: string; period?: string }) => {
    return await apiClient.post<any>(`/api/customer-overview/financials/`, payload);
  },
  getCustomerOverviewInteractions: async (payload: { customer_id: number; from_date: string; to_date: string }) => {
    return await apiClient.post<any>(`/api/customer-overview/interactions/`, payload);
  },
  getCustomerOverviewRecords: async (payload: {
    customer_id: number;
    record_type: 'orders' | 'shipments' | 'invoices';
    page?: number;
    page_size?: number;
    search?: string;
    industry_type?: string;
  }) => {
    return await apiClient.post<any>(`/api/customer-overview/records/`, payload);
  },
  createCustomerOverviewNote: async (payload: { customer_id: number; content: string }) => {
    return await apiClient.post<any>(`/api/customer-overview/notes/`, payload);
  },
  getSupplierOverviewDetails: async (payload: { supplier_id: number; from_date: string; to_date: string }) => {
    return await apiClient.post<any>(`/api/supplier-overview/details/`, payload);
  },
  getSupplierOverviewFinancials: async (payload: { supplier_id: number; from_date: string; to_date: string }) => {
    return await apiClient.post<any>(`/api/supplier-overview/financials/`, payload);
  },
  getSupplierOverviewInteractions: async (payload: { supplier_id: number; from_date: string; to_date: string }) => {
    return await apiClient.post<any>(`/api/supplier-overview/interactions/`, payload);
  },
  createCompany: async (data: any) => {
    return await apiClient.post<any>(`/api/configapp/tblmastercompanydetails/`, data);
  },
  updateCompany: async (data: any) => {
    return await apiClient.put<any>(`/api/configapp/tblmastercompanydetails/`, data);
  },
  getAllContacts: async () => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanycontacts/');
  },
  getContactById: async (id: string | number, signal?: AbortSignal) => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanycontacts/', { params: { id }, signal });
  },
  createContact: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblmastercompanycontacts/', data);
  },
  updateContact: async (data: any) => {
    return await apiClient.put<any>('/api/configapp/tblmastercompanycontacts/', data);
  },
  deleteContact: async (id: string | number) => {
    return await apiClient.delete<any>('/api/configapp/tblmastercompanycontacts/', { params: { id } });
  },
  getAllBanks: async () => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanybank/');
  },
  createBank: async (data: any) => {
    return await apiClient.post<any>('/api/configapp/tblmastercompanybank/', data);
  },
  updateBank: async (data: any) => {
    return await apiClient.put<any>('/api/configapp/tblmastercompanybank/', data);
  },
  deleteBank: async (id: string | number) => {
    return await apiClient.delete<any>('/api/configapp/tblmastercompanybank/', { params: { id } });
  },
  getAdditionalContacts: async (page = 1, signal?: AbortSignal) => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanycontacts/additional/', {
      params: { page },
      signal
    });
  },
  searchContacts: async (searchQuery: string, page = 1, signal?: AbortSignal) => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanycontacts/search/', {
      params: { search: searchQuery, page },
      signal
    });
  },
  exportCompanies: async (search?: string): Promise<Blob> => {
    const params: any = {};
    if (search && search.trim()) {
      params.search = search.trim();
    }
    return await apiClient.get<Blob>('/api/configapp/tblmastercompanydetails/export/', {
      params,
      responseType: 'blob',
      skipCache: true,
    });
  },
  exportContacts: async (search?: string): Promise<Blob> => {
    const params: any = {};
    if (search && search.trim()) {
      params.search = search.trim();
    }
    return await apiClient.get<Blob>('/api/configapp/tblmastercompanycontacts/export/', {
      params,
      responseType: 'blob'
    });
  },
  getContactsKPI: async (params?: { com_id?: number | string; from?: string; to?: string }): Promise<any> => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanycontacts/kpi/', {
      params
    });
  },
  getAccountAttachments: async (comId: string | number) => {
    return await apiClient.get<any>('/api/configapp/tblmastercompanydetails/attachments/', {
      params: { com_id: comId }
    });
  },
  addAccountAttachment: async (comId: string | number, mediaId: string) => {
    return await apiClient.post<any>('/api/configapp/tblmastercompanydetails/attachments/', {
      com_id: comId,
      media_id: mediaId
    });
  },
  deleteAccountAttachment: async (comId: string | number, mediaId: string) => {
    return await apiClient.delete<any>('/api/configapp/tblmastercompanydetails/attachments/', {
      params: { com_id: comId, media_id: mediaId }
    });
  }
};
