import { apiClient } from '@/lib/api-client';

export interface PaginatedOneOneInvoiceResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: any[];
}

export const tradingOneOneInvoiceService = {
  getInvoices: async (page: number, searchQuery?: string, filters?: any): Promise<PaginatedOneOneInvoiceResponse> => {
    const hasAdvancedFilters = filters && Object.entries(filters).some(([key, val]) => {
      if (key === 'status' || key === 'paginate') return false;
      if (val === undefined || val === null || val === '' || val === 'all') return false;
      if (Array.isArray(val)) return val.length > 0;
      return true;
    });

    if (hasAdvancedFilters) {
      const payload: any = {
        page,
        paginate: true
      };

      if (searchQuery && searchQuery.trim() !== '') {
        payload.search = searchQuery.trim();
      }

      const fromVal = filters.from || filters.startDate;
      if (fromVal && String(fromVal).trim()) {
        payload.from = String(fromVal).trim().split('T')[0].split(' ')[0];
      }

      const toVal = filters.to || filters.endDate;
      if (toVal && String(toVal).trim()) {
        payload.to = String(toVal).trim().split('T')[0].split(' ')[0];
      }

      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
        if (!isNaN(num) && num > 0) payload.customer = num;
      }

      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal !== undefined && supVal !== null && supVal !== '') {
        const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
        if (!isNaN(num) && num > 0) payload.supplier = num;
      }

      const shipmentVal = filters.shipment || filters.shipmentId || filters.shipmentCode;
      if (shipmentVal && String(shipmentVal).trim()) {
        payload.shipment = String(shipmentVal).trim();
      }

      const containerVal = filters.container_no || filters.containerNo;
      if (containerVal && String(containerVal).trim()) {
        payload.container_no = String(containerVal).trim();
      }

      const codeVal = filters.code !== undefined ? filters.code : (filters.invoiceCode || filters.otoi_code);
      if (codeVal !== undefined && codeVal !== null && String(codeVal).trim() !== '') {
        payload.code = String(codeVal).trim();
      }

      const statusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (statusVal && String(statusVal).trim() && statusVal !== 'all') {
        payload.approvalstatus = String(statusVal).trim();
      }

      try {
        const res = await apiClient.post<any>('/api/tradingapp/tblonetooneinvoicetrading/filter/', payload);
        return {
          count: res?.count ?? res?.total ?? (Array.isArray(res?.results) ? res.results.length : (Array.isArray(res?.data?.results) ? res.data.results.length : 0)),
          next: res?.next ?? null,
          previous: res?.previous ?? null,
          results: res?.results ?? res?.data?.results ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
        };
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          const res = await apiClient.get<any>('/api/tradingapp/tblonetooneinvoicetrading/filter/', {
            params: payload
          });
          return {
            count: res?.count ?? res?.total ?? (Array.isArray(res?.results) ? res.results.length : (Array.isArray(res?.data?.results) ? res.data.results.length : 0)),
            next: res?.next ?? null,
            previous: res?.previous ?? null,
            results: res?.results ?? res?.data?.results ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
          };
        }
        throw postErr;
      }
    } else if (searchQuery && searchQuery.trim() !== '') {
      return apiClient.get<PaginatedOneOneInvoiceResponse>('/api/tradingapp/tblonetooneinvoicetrading/search/', { params: { page, search: searchQuery } });
    } else {
      return apiClient.get<PaginatedOneOneInvoiceResponse>('/api/tradingapp/tblonetooneinvoicetrading/additional/', { params: { page } });
    }
  },

  filterInvoices: async (payload: any): Promise<PaginatedOneOneInvoiceResponse> => {
    try {
      const res = await apiClient.post<any>('/api/tradingapp/tblonetooneinvoicetrading/filter/', {
        paginate: true,
        ...payload
      });
      return {
        count: res?.count ?? res?.total ?? (Array.isArray(res?.results) ? res.results.length : (Array.isArray(res?.data?.results) ? res.data.results.length : 0)),
        next: res?.next ?? null,
        previous: res?.previous ?? null,
        results: res?.results ?? res?.data?.results ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
      };
    } catch (postErr: any) {
      if (postErr?.response?.status === 405) {
        const res = await apiClient.get<any>('/api/tradingapp/tblonetooneinvoicetrading/filter/', {
          params: { paginate: true, ...payload }
        });
        return {
          count: res?.count ?? res?.total ?? (Array.isArray(res?.results) ? res.results.length : (Array.isArray(res?.data?.results) ? res.data.results.length : 0)),
          next: res?.next ?? null,
          previous: res?.previous ?? null,
          results: res?.results ?? res?.data?.results ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []))
        };
      }
      throw postErr;
    }
  },

  deleteInvoice: async (id: number): Promise<any> => {
    return apiClient.delete<any>(`/api/tradingapp/tblonetooneinvoicetrading/?id=${id}`);
  },

  exportInvoices: async (searchQuery?: string, filters?: any): Promise<Blob> => {
    const params: any = {};
    if (searchQuery && searchQuery.trim() !== '') {
      params.search = searchQuery;
    }
    if (filters) {
      if (filters.from || filters.startDate) params.from = filters.from || filters.startDate;
      if (filters.to || filters.endDate) params.to = filters.to || filters.endDate;
      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal) params.customer = custVal;
      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal) params.supplier = supVal;
      if (filters.shipment || filters.shipmentId) params.shipment = filters.shipment || filters.shipmentId;
      if (filters.container_no || filters.containerNo) params.container_no = filters.container_no || filters.containerNo;
      if (filters.code || filters.invoiceCode) params.code = filters.code || filters.invoiceCode;
      if (filters.approvalstatus) params.approvalstatus = filters.approvalstatus;
    }

    const response = await apiClient.get('/api/tradingapp/tblonetooneinvoicetrading/export/', {
      params,
      responseType: 'blob'
    });
    return response as unknown as Blob;
  },

  createInvoice: async (payload: any): Promise<any> => {
    return apiClient.post<any>('/api/tradingapp/tblonetooneinvoicetrading/', payload);
  },

  updateInvoice: async (id: number | string, payload: any): Promise<any> => {
    return apiClient.patch<any>('/api/tradingapp/tblonetooneinvoicetrading/', {
      ...payload,
      id: typeof id === 'number' ? id : Number(id)
    });
  },

  getInvoiceById: async (id: number | string): Promise<any> => {
    return apiClient.get<any>(`/api/tradingapp/tblonetooneinvoicetrading/?id=${id}`);
  },

  getInvoiceKPI: async (params?: any): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblonetooneinvoicetrading/kpi/', { params });
  },

  downloadEInvoice: async (id: number | string, format: 'pdf' | 'xml' = 'pdf', lang: 'de' | 'en' = 'de'): Promise<Blob> => {
    const response = await apiClient.get(`/api/services/zugferd/trading/invoices/one-to-one/${id}/zugferd/`, {
      params: { format, lang },
      responseType: 'blob'
    });
    return response as unknown as Blob;
  },

  getShipmentCurrency: async (businessType: 'trading' | 'agency' | 'store', shipmentId: number | string): Promise<{
    currency_id: number;
    currency_code: string;
    currency_name: string;
    conversion_factor: string;
  }> => {
    try {
      const res: any = await apiClient.get('/api/storeapp/validate/shipment-currency/', {
        params: {
          business_type: businessType,
          shipment_id: shipmentId
        }
      });
      return res?.data || res;
    } catch (error) {
      try {
        const resFallback: any = await apiClient.get('/storeapp/validate/shipment-currency/', {
          params: {
            business_type: businessType,
            shipment_id: shipmentId
          }
        });
        return resFallback?.data || resFallback;
      } catch (fallbackError) {
        console.error('Failed to validate shipment currency:', error);
        throw error;
      }
    }
  }
};
