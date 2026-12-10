import { apiClient } from '@/lib/api-client';

export const tradingPackingListService = {
  getPackingLists: async (page = 1, search = '', filters = {} as any) => {
    const payload: any = {
      page,
      paginate: true
    };

    if (filters.from) payload.from = filters.from;
    else if (filters.startDate) payload.from = filters.startDate;

    if (filters.to) payload.to = filters.to;
    else if (filters.endDate) payload.to = filters.endDate;

    const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
    if (custVal !== undefined && custVal !== null && custVal !== '') {
      const num = Number(custVal);
      if (!isNaN(num) && num > 0) payload.customer = num;
    }

    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal !== undefined && supVal !== null && supVal !== '') {
      const num = Number(supVal);
      if (!isNaN(num) && num > 0) payload.supplier = num;
    }

    const orderVal = filters.order || filters.orderNo || filters.order_code;
    if (orderVal && String(orderVal).trim()) {
      payload.order = String(orderVal).trim();
    }

    const codeVal = filters.code || filters.shipmentCode;
    if (codeVal && String(codeVal).trim()) {
      payload.code = String(codeVal).trim();
    }

    const statusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
    if (statusVal && String(statusVal).trim() && statusVal !== 'all') {
      payload.approvalstatus = String(statusVal).trim();
    }

    let response: any;
    if (search) {
      response = await apiClient.get('/api/tradingapp/tblpackinglisttrading/search/', {
        params: { page, search }
      });
    } else {
      const hasFilters = Object.keys(payload).some(k => k !== 'page' && k !== 'paginate');
      if (hasFilters) {
        try {
          response = await apiClient.post('/api/tradingapp/tblpackinglisttrading/filter/', payload);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405) {
            response = await apiClient.get('/api/tradingapp/tblpackinglisttrading/filter/', {
              params: payload
            });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get('/api/tradingapp/tblpackinglisttrading/additional/', {
          params: { page }
        });
      }
    }

    return {
      data: response?.results || response?.data?.results || response?.data || (Array.isArray(response) ? response : []),
      total: response?.count || response?.total || (Array.isArray(response) ? response.length : 0),
    };
  },

  filterPackingLists: async (pageOrPayload: number | any = 1, filters = {} as any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = { paginate: true, ...pageOrPayload };
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblpackinglisttrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblpackinglisttrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering packing lists:', error);
      throw error;
    }
  },

  getPackingListById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblpackinglisttrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching trading packing list by id ${id}:`, error);
      throw error;
    }
  },

  getPackingListAdditional: async (id: string | number): Promise<any> => {
    return apiClient.get('/api/tradingapp/tblpackinglisttrading/additional/', { params: { id } });
  },

  searchPackingList: async (search: string | number): Promise<any> => {
    return apiClient.get('/api/tradingapp/tblpackinglisttrading/search/', { params: { search } });
  },

  getPackingListWorkflow: async (id: string | number): Promise<any> => {
    return apiClient.get<any>(`/api/tradingapp/transaction-workflow/${id}/`, {
      params: { type: 'packing_list' }
    });
  },

  createPackingList: async (payload: any): Promise<any> => {
    return apiClient.post('/api/tradingapp/tblpackinglisttrading/', payload);
  },

  updatePackingList: async (id: string | number, payload: any): Promise<any> => {
    return apiClient.patch('/api/tradingapp/tblpackinglisttrading/', {
      ...payload,
      id: typeof id === 'number' ? id : Number(id)
    });
  },

  deletePackingList: async (id: string | number) => {
    return await apiClient.delete('/api/tradingapp/tblpackinglisttrading/', {
      params: { id }
    });
  },

  exportPackingLists: async (search = '', filters = {} as any): Promise<Blob> => {
    const params: any = {};
    if (search) params.search = search;
    if (filters.from) params.from = filters.from;
    else if (filters.startDate) params.from = filters.startDate;

    if (filters.to) params.to = filters.to;
    else if (filters.endDate) params.to = filters.endDate;

    const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
    if (custVal) params.customer = custVal;

    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal) params.supplier = supVal;

    const ordVal = filters.order || filters.orderNo;
    if (ordVal) params.order = ordVal;

    if (filters.code) params.code = filters.code;

    const statusVal = filters.approvalstatus || filters.status;
    if (statusVal && statusVal !== 'all') params.approvalstatus = statusVal;

    const response = await apiClient.get('/api/tradingapp/tblpackinglisttrading/export/', {
      params,
      responseType: 'blob'
    });
    return response as unknown as Blob;
  },

  getPackingListKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblpackinglisttrading/kpi/');
  },
};
