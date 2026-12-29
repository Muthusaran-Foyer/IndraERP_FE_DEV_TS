import { apiClient, BASE_URL } from '@/lib/api-client';
import { useAuthStore, getLoggedInUserId, resolveCreatedBy } from '@/store/useAuthStore';

const getCurrentUserId = (): number | undefined => {
  return getLoggedInUserId();
};

const enrichDetailsWithTracking = (payload: any, userId: number | undefined, nowIso: string) => {
  if (!payload || typeof payload !== 'object') return;
  Object.keys(payload).forEach(key => {
    if (Array.isArray(payload[key])) {
      payload[key] = payload[key].map((item: any) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const itemCreatedBy = resolveCreatedBy(item.created_by, userId);
          const updated: any = {
            ...item,
            last_updated_date: nowIso,
          };
          if (userId && userId > 1) {
            updated.last_updated_by = userId;
          } else if (item.last_updated_by && Number(item.last_updated_by) > 1) {
            updated.last_updated_by = Number(item.last_updated_by);
          } else {
            delete updated.last_updated_by;
          }

          if (item.id) {
            if (itemCreatedBy && itemCreatedBy > 1) {
              updated.created_by = itemCreatedBy;
            }
          } else {
            if (itemCreatedBy && itemCreatedBy > 1) {
              updated.created_by = itemCreatedBy;
            }
            if (!updated.created_date) {
              updated.created_date = nowIso;
            }
          }
          return updated;
        }
        return item;
      });
    }
  });
};

const applyApprovalStatusParam = (params: Record<string, any>, filters: any = {}): boolean => {
  const approvalStatus = filters?.approvalstatus || filters?.approval_status;
  if (approvalStatus && approvalStatus !== 'all') {
    params.approvalstatus = approvalStatus;
    params.approval_status = approvalStatus;
    return true;
  }
  return false;
};

// Generic helper for standard store endpoints
const createStoreService = (endpoint: string) => {
  return {
    getAll: async (page = 1, filters: any = {}): Promise<any> => {
      try {
        const params: any = { page };
        let useFilterApi = applyApprovalStatusParam(params, filters);
        if (!useFilterApi && filters.status && filters.status !== 'all') {
          params.approvalstatus = filters.status;
          params.status = filters.status;
          useFilterApi = true;
        }
        if (filters.dateFrom) {
          const d = filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : String(filters.dateFrom);
          params.from = d;
          params.start_date = d;
          useFilterApi = true;
        }
        if (filters.dateTo) {
          const d = filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : String(filters.dateTo);
          params.to = d;
          params.end_date = d;
          useFilterApi = true;
        }
        if (filters.from) {
          params.from = filters.from;
          params.start_date = filters.from;
          useFilterApi = true;
        }
        if (filters.to) {
          params.to = filters.to;
          params.end_date = filters.to;
          useFilterApi = true;
        }

        const searchQuery = filters.searchQuery ?? filters.search;
        let url = `/api/storeapp/${endpoint}/additional/`;

        if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
          params.search = searchQuery;
          url = `/api/storeapp/${endpoint}/search/`;
        } else if (useFilterApi) {
          url = `/api/storeapp/${endpoint}/filter/`;
        }

        const response = await apiClient.get<any>(url, { params });
        return response;
      } catch (error) {
        console.error(`Failed to fetch ${endpoint} list`, error);
        return { results: [], count: 0 };
      }
    },

    getById: async (id: string): Promise<any> => {
      try {
        const response = await apiClient.get<any>(`/api/storeapp/${endpoint}/`, { params: { id } });
        const results = response?.results || response?.data?.results || response;
        return Array.isArray(results) ? results[0] : results;
      } catch (error) {
        console.error(`Failed to fetch ${endpoint} by ID`, error);
        throw error;
      }
    },

    create: async (data: any): Promise<any> => {
      try {
        const payload = { ...data };
        const userId = getCurrentUserId();
        const nowIso = new Date().toISOString();

        const validCreatedBy = resolveCreatedBy(payload.created_by, userId);
        if (validCreatedBy && validCreatedBy > 1) {
          payload.created_by = validCreatedBy;
        } else {
          delete payload.created_by;
        }

        if (userId && userId > 1) {
          payload.last_updated_by = userId;
        } else if (payload.last_updated_by && Number(payload.last_updated_by) > 1) {
          payload.last_updated_by = Number(payload.last_updated_by);
        } else {
          delete payload.last_updated_by;
        }

        payload.last_updated_date = payload.last_updated_date || nowIso;
        if (!payload.created_date) payload.created_date = nowIso;
        if (payload.approvalflow === undefined) payload.approvalflow = false;
        if (payload.approvalstatus === undefined) payload.approvalstatus = null;
        enrichDetailsWithTracking(payload, userId, nowIso);

        return await apiClient.post<any>(`/api/storeapp/${endpoint}/`, payload);
      } catch (error) {
        console.error(`Failed to create ${endpoint}`, error);
        throw error;
      }
    },

    update: async (id: string | number, data: any): Promise<any> => {
      try {
        const currentUserId = getCurrentUserId();
        const nowIso = new Date().toISOString();
        const numId = Number(id) || id;
        const body: any = typeof data === 'object' && data !== null ? { id: numId, ...data } : { id: numId, data };

        // Handle created_by in edit/update: keep original creator if valid, or fallback to logged-in user
        const validCreatedBy = resolveCreatedBy(body.created_by, currentUserId);
        if (validCreatedBy && validCreatedBy > 1) {
          body.created_by = validCreatedBy;
        } else {
          delete body.created_by;
        }

        // In edit/update, last_updated_by is ALWAYS the logged-in user performing the update
        if (currentUserId && currentUserId > 1) {
          body.last_updated_by = currentUserId;
        } else if (body.last_updated_by && Number(body.last_updated_by) > 1) {
          body.last_updated_by = Number(body.last_updated_by);
        } else {
          delete body.last_updated_by;
        }

        body.last_updated_date = nowIso;
        enrichDetailsWithTracking(body, currentUserId, nowIso);

        try {
          return await apiClient.put<any>(`/api/storeapp/${endpoint}/`, body);
        } catch (putErr) {
          try {
            return await apiClient.patch<any>(`/api/storeapp/${endpoint}/`, body);
          } catch (patchErr) {
            try {
              return await apiClient.put<any>(`/api/storeapp/${endpoint}/${numId}/`, body);
            } catch (putIdErr) {
              return await apiClient.patch<any>(`/api/storeapp/${endpoint}/${numId}/`, body);
            }
          }
        }
      } catch (error) {
        console.error(`Failed to update ${endpoint}`, error);
        throw error;
      }
    },

    patch: async (id: string | number, data: any): Promise<any> => {
      try {
        return await apiClient.patch<any>(`/api/storeapp/${endpoint}/`, { ...data, id: Number(id) }, { params: { id } });
      } catch (error) {
        try {
          return await apiClient.patch<any>(`/api/storeapp/${endpoint}/${id}/`, data);
        } catch (innerError) {
          console.error(`Failed to patch ${endpoint}`, innerError);
          throw innerError;
        }
      }
    },

    delete: async (id: string | number): Promise<any> => {
      try {
        const cleanId = typeof id === 'string' && id.includes('-') ? id.split('-')[0] : id;
        const numId = Number(cleanId);
        const finalId = !isNaN(numId) && numId > 0 ? numId : cleanId;
        return await apiClient.delete<any>(`/api/storeapp/${endpoint}/`, { params: { id: finalId } });
      } catch (error) {
        console.error(`Failed to delete ${endpoint}`, error);
        throw error;
      }
    },

    search: async (search: string, page = 1): Promise<any> => {
      try {
        return await apiClient.get<any>(`/api/storeapp/${endpoint}/search/`, { params: { search, page } });
      } catch (error) {
        console.error(`Failed to search ${endpoint}`, error);
        throw error;
      }
    },

    filter: async (from: string, to: string, page = 1): Promise<any> => {
      try {
        return await apiClient.get<any>(`/api/storeapp/${endpoint}/filter/`, { params: { from, to, page } });
      } catch (error) {
        console.error(`Failed to filter ${endpoint}`, error);
        throw error;
      }
    },

    export: async (searchQuery?: string): Promise<void> => {
      try {
        const params: any = {};
        if (searchQuery && String(searchQuery).trim() !== '') {
          params.search = searchQuery;
        }

        const blob = await apiClient.get<Blob>(`/api/storeapp/${endpoint}/export/`, {
          params,
          responseType: 'blob'
        });

        let filename = `${endpoint}_export_${new Date().toISOString().slice(0, 10)}.csv`;
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(downloadUrl);
      } catch (error) {
        console.error(`Failed to export ${endpoint}`, error);
        throw error;
      }
    },

    import: async (file: File): Promise<any> => {
      const formData = new FormData();
      formData.append('file', file);
      return await apiClient.post<any>(`/api/storeapp/${endpoint}/import/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
    }
  };
};

const baseEnquiryService = createStoreService('tblenquiryheaderstore');

export const storeEnquiryService = {
  ...baseEnquiryService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from_date & to_date
      const fromDate = filters.from_date || (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : filters.dateFrom) || filters.from || filters.start_date;
      if (fromDate) {
        const fromStr = String(fromDate).split('T')[0];
        params.from_date = fromStr;
        useFilterApi = true;
      }

      const toDate = filters.to_date || (filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : filters.dateTo) || filters.to || filters.end_date;
      if (toDate) {
        const toStr = String(toDate).split('T')[0];
        params.to_date = toStr;
        useFilterApi = true;
      }

      // 3. Enquiry Code: code
      const enquiryCode = filters.code || filters.enquiry_code || filters.enquiryNo || filters.e_code;
      if (enquiryCode) {
        params.code = enquiryCode;
        useFilterApi = true;
      }

      // 4. Customer: customer_id (single int), customer_ids (multiple array), customerId, or customerName (string input)
      if (filters.customer_ids && Array.isArray(filters.customer_ids) && filters.customer_ids.length > 0) {
        params.customer_ids = filters.customer_ids.map((id: any) => (!isNaN(Number(id)) ? Number(id) : id));
        useFilterApi = true;
      } else if (filters.customer_id !== undefined && filters.customer_id !== null && filters.customer_id !== '' && filters.customer_id !== 'all') {
        const cId = Number(filters.customer_id);
        params.customer_id = !isNaN(cId) ? cId : filters.customer_id;
        useFilterApi = true;
      } else if (filters.customerId !== undefined && filters.customerId !== null && filters.customerId !== '' && filters.customerId !== 'all') {
        const cId = Number(filters.customerId);
        params.customer_id = !isNaN(cId) ? cId : filters.customerId;
        params.customerId = !isNaN(cId) ? cId : filters.customerId;
        useFilterApi = true;
      } else if (filters.customerName || filters.customer_name) {
        const cName = String(filters.customerName || filters.customer_name);
        params.customerName = cName;
        params.customer_name = cName;
        useFilterApi = true;
      } else if (filters.customer) {
        if (Array.isArray(filters.customer)) {
          params.customer_ids = filters.customer.map((id: any) => (!isNaN(Number(id)) ? Number(id) : id));
        } else if (!isNaN(Number(filters.customer))) {
          params.customer_id = Number(filters.customer);
        } else {
          params.customerName = String(filters.customer);
          params.customer_name = String(filters.customer);
        }
        useFilterApi = true;
      }

      // 5. Sales Person: sales_person (int), salesPersonId, or sales_person_name (string input)
      const rawSp = filters.sales_person ?? filters.salesPersonId ?? filters.salesPerson;
      if (rawSp !== undefined && rawSp !== null && rawSp !== '' && rawSp !== 'all') {
        const spNum = Number(rawSp);
        if (!isNaN(spNum)) {
          params.sales_person = spNum; // int ID
          params.sales_person_id = spNum;
        } else {
          params.sales_person_name = String(rawSp); // string input
        }
        useFilterApi = true;
      } else if (filters.sales_person_name) {
        params.sales_person_name = String(filters.sales_person_name);
        useFilterApi = true;
      }

      // 7. Quantity / Amount: min_qty & max_qty, min_amount & max_amount
      const minQtyVal = filters.min_qty ?? filters.min_amount ?? filters.minAmount;
      if (minQtyVal !== undefined && minQtyVal !== null && minQtyVal !== '') {
        params.min_qty = Number(minQtyVal);
        params.min_amount = Number(minQtyVal);
        useFilterApi = true;
      }
      const maxQtyVal = filters.max_qty ?? filters.max_amount ?? filters.maxAmount;
      if (maxQtyVal !== undefined && maxQtyVal !== null && maxQtyVal !== '') {
        params.max_qty = Number(maxQtyVal);
        params.max_amount = Number(maxQtyVal);
        useFilterApi = true;
      }
      if (filters.qty !== undefined && filters.qty !== null && filters.qty !== '') {
        params.qty = Number(filters.qty);
        useFilterApi = true;
      }

      // 8. Status: approvalstatus
      const approvalstatus = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (approvalstatus) {
        params.approvalstatus = approvalstatus;
        useFilterApi = true;
      }

      // 9. Enquiry type / e_type
      if (filters.e_type !== undefined && filters.e_type !== null) {
        params.e_type = filters.e_type;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblenquiryheaderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isEnquiryCode = queryStr.toUpperCase().startsWith('ENQ');
        if (useFilterApi || isEnquiryCode) {
          if (isEnquiryCode) {
            params.enquiry_code = queryStr;
            params.e_code = queryStr;
          } else {
            params.customer_name = queryStr;
          }
          url = `/api/storeapp/tblenquiryheaderstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblenquiryheaderstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblenquiryheaderstore/filter/`;
      }

      let response: any;
      if (useFilterApi || url.includes('/filter/')) {
        url = `/api/storeapp/tblenquiryheaderstore/filter/`;
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr) {
          response = await apiClient.get<any>(url, { params });
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }

      if (response && typeof response === 'object') {
        response.isFilteredOnServer = useFilterApi || url.includes('/search/') || url.includes('/filter/');
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblenquiryheaderstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (filters: any = {}, page = 1): Promise<any> => {
    try {
      const payload: any = { page };
      if (typeof filters === 'string') {
        payload.from_date = filters;
        payload.from = filters;
      } else if (filters && typeof filters === 'object') {
        Object.assign(payload, filters);
      }
      try {
        const response = await apiClient.post<any>(`/api/storeapp/tblenquiryheaderstore/filter/`, payload);
        if (response && typeof response === 'object') response.isFilteredOnServer = true;
        return response;
      } catch (err) {
        const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/filter/`, { params: payload });
        if (response && typeof response === 'object') response.isFilteredOnServer = true;
        return response;
      }
    } catch (error) {
      console.error(`Failed to filter tblenquiryheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      try {
        const response = await apiClient.post<any>(`/api/storeapp/tblenquiryheaderstore/filter/`, params);
        if (response && typeof response === 'object') response.isFilteredOnServer = true;
        return response;
      } catch (err) {
        const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/filter/`, { params });
        if (response && typeof response === 'object') response.isFilteredOnServer = true;
        return response;
      }
    } catch (error) {
      console.error(`Failed to filter tblenquiryheaderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'enquiry'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store enquiry transaction workflow", error);
      throw error;
    }
  },

  /**
   * @deprecated Use `useKPICards('enquiry', { business_type: 'store' })` or `kpiService.fetchKPICards` instead.
   */
  getById: async (idOrCode: string | number): Promise<any> => {
    try {
      const isCode = typeof idOrCode === 'string' && (idOrCode.toUpperCase().startsWith('ENQ') || isNaN(Number(idOrCode)));
      const params = isCode ? { enquiry_code: idOrCode, e_code: idOrCode } : { id: idOrCode };
      const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/`, { params });
      let results = response?.results || response?.data?.results || response?.data || response;
      if (Array.isArray(results) && results.length > 0) {
        return results[0];
      }
      if (!results || (Array.isArray(results) && results.length === 0)) {
        const altParams = isCode ? { id: idOrCode } : { enquiry_code: idOrCode };
        const fallbackRes = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/`, { params: altParams });
        results = fallbackRes?.results || fallbackRes?.data?.results || fallbackRes?.data || fallbackRes;
        return Array.isArray(results) ? results[0] : results;
      }
      return Array.isArray(results) ? results[0] : results;
    } catch (error) {
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/`, { params: { id: idOrCode } });
        const results = response?.results || response?.data?.results || response?.data || response;
        return Array.isArray(results) ? results[0] : results;
      } catch (innerErr) {
        console.error(`Failed to fetch tblenquiryheaderstore by ID or Code`, innerErr);
        throw error;
      }
    }
  },

  getEnquiryDropdownByCustomer: async (customerId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/dropdown/${customerId}/`);
      return Array.isArray(response) ? response : (response?.data?.results || response?.data || response?.results || []);
    } catch (error) {
      try {
        const altRes = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/dropdown/${customerId}`);
        return Array.isArray(altRes) ? altRes : (altRes?.data?.results || altRes?.data || altRes?.results || []);
      } catch (err2) {
        try {
          const filterRes = await apiClient.get<any>(`/api/storeapp/tblenquiryheaderstore/filter/`, {
            params: { customer_id: customerId }
          });
          return Array.isArray(filterRes) ? filterRes : (filterRes?.data?.results || filterRes?.data || filterRes?.results || []);
        } catch (filterErr) {
          console.error(`Failed to fetch enquiry dropdown for customer ${customerId}`, filterErr);
          return [];
        }
      }
    }
  },

  getKPI: async (): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblenquiryheaderstore/kpi/');
      return response?.data?.data || response?.data || response;
    } catch (error) {
      console.error('Failed to fetch store enquiry KPI', error);
      return null;
    }
  }
};
const baseCustomerOfferService = createStoreService('tblquotationheaderstore');

export const storeCustomerOfferService = {
  ...baseCustomerOfferService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. Quotation Code / q_code
      if (filters.quotationCode) {
        params.q_code = filters.quotationCode;
        useFilterApi = true;
      }
      if (filters.q_code) {
        params.q_code = filters.q_code;
        useFilterApi = true;
      }

      // 4. Approval status / approval_status / approvalstatus
      if (filters.status && filters.status !== 'all') {
        params.approval_status = filters.status;
        params.approvalstatus = filters.status;
        useFilterApi = true;
      }
      if (filters.approval_status) {
        params.approval_status = filters.approval_status;
        params.approvalstatus = filters.approval_status;
        useFilterApi = true;
      }
      if (filters.approvalstatus) {
        params.approvalstatus = filters.approvalstatus;
        params.approval_status = filters.approvalstatus;
        useFilterApi = true;
      }

      // 5. Customer IDs / Customer Name
      if (filters.customerNames && filters.customerNames.length > 0) {
        const isNumericIds = filters.customerNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.customer_ids = filters.customerNames.join(',');
          if (filters.customerNames.length === 1) {
            params.customer_id = filters.customerNames[0];
          }
        } else {
          params.customer_name = filters.customerNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.customer_ids) {
        params.customer_ids = filters.customer_ids;
        useFilterApi = true;
      }
      if (filters.customer_id) {
        params.customer_id = filters.customer_id;
        useFilterApi = true;
      }
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
        useFilterApi = true;
      }

      // 6. Sales Person / Sales Representative
      if (filters.salesPerson && filters.salesPerson !== 'all') {
        const isNumeric = !isNaN(Number(filters.salesPerson));
        if (isNumeric) {
          params.sales_person_id = filters.salesPerson;
        } else {
          params.sales_person_name = filters.salesPerson;
        }
        useFilterApi = true;
      }
      if (filters.salesPersons && filters.salesPersons.length > 0) {
        const isNumericIds = filters.salesPersons.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.sales_person_ids = filters.salesPersons.join(',');
        } else {
          params.sales_person_name = filters.salesPersons.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.sales_person_id) {
        params.sales_person_id = filters.sales_person_id;
        useFilterApi = true;
      }
      if (filters.sales_person_ids) {
        params.sales_person_ids = filters.sales_person_ids;
        useFilterApi = true;
      }
      if (filters.sales_person_name) {
        params.sales_person_name = filters.sales_person_name;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblquotationheaderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isQuotationCode = queryStr.toUpperCase().startsWith('QUO') || queryStr.toUpperCase().startsWith('QTN');
        if (useFilterApi || isQuotationCode) {
          if (isQuotationCode) {
            params.q_code = queryStr;
          } else {
            params.customer_name = queryStr;
          }
          url = `/api/storeapp/tblquotationheaderstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblquotationheaderstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblquotationheaderstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblquotationheaderstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblquotationheaderstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblquotationheaderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblquotationheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblquotationheaderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblquotationheaderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'customer_offer'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store customer offer transaction workflow", error);
      throw error;
    }
  }
};
const baseSupplierOfferService = createStoreService('tbloffersmasterstore');

export const storeSupplierOfferService = {
  ...baseSupplierOfferService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. Offer Code / offer_code
      if (filters.offerCode) {
        params.offer_code = filters.offerCode;
        useFilterApi = true;
      }
      if (filters.offer_code) {
        params.offer_code = filters.offer_code;
        useFilterApi = true;
      }

      // 4. Approval status / approval_status / approvalstatus
      if (filters.status && filters.status !== 'all') {
        params.approval_status = filters.status;
        params.approvalstatus = filters.status;
        useFilterApi = true;
      }
      if (filters.approval_status) {
        params.approval_status = filters.approval_status;
        params.approvalstatus = filters.approval_status;
        useFilterApi = true;
      }
      if (filters.approvalstatus) {
        params.approvalstatus = filters.approvalstatus;
        params.approval_status = filters.approvalstatus;
        useFilterApi = true;
      }

      // 5. Customer IDs / Customer Name
      if (filters.customerNames && filters.customerNames.length > 0) {
        const isNumericIds = filters.customerNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.customer_ids = filters.customerNames.join(',');
          if (filters.customerNames.length === 1) {
            params.customer_id = filters.customerNames[0];
          }
        } else {
          params.customer_name = filters.customerNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.customer_ids) {
        params.customer_ids = filters.customer_ids;
        useFilterApi = true;
      }
      if (filters.customer_id) {
        params.customer_id = filters.customer_id;
        useFilterApi = true;
      }
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
        useFilterApi = true;
      }

      // 6. Supplier IDs / Supplier Name
      if (filters.supplierNames && filters.supplierNames.length > 0) {
        const isNumericIds = filters.supplierNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.supplier_ids = filters.supplierNames.join(',');
          if (filters.supplierNames.length === 1) {
            params.supplier_id = filters.supplierNames[0];
          }
        } else {
          params.supplier_name = filters.supplierNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.supplier_ids) {
        params.supplier_ids = filters.supplier_ids;
        useFilterApi = true;
      }
      if (filters.supplier_id || filters.supplierId) {
        const sId = filters.supplier_id ?? filters.supplierId;
        params.supplier_id = sId;
        params.com_id = sId;
        useFilterApi = true;
      }
      if (filters.supplier_name) {
        params.supplier_name = filters.supplier_name;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tbloffersmasterstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isOfferCode = queryStr.toUpperCase().startsWith('OFF');
        if (useFilterApi || isOfferCode) {
          if (isOfferCode) {
            params.offer_code = queryStr;
          } else {
            params.supplier_name = queryStr;
          }
          url = `/api/storeapp/tbloffersmasterstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tbloffersmasterstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tbloffersmasterstore/filter/`;
      }

      let response: any;
      if (useFilterApi || url.includes('/filter/')) {
        url = `/api/storeapp/tbloffersmasterstore/filter/`;
        try {
          response = await apiClient.post<any>(url, params);
        } catch {
          response = await apiClient.get<any>(url, { params });
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tbloffersmasterstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tbloffersmasterstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbloffersmasterstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tbloffersmasterstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbloffersmasterstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tbloffersmasterstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'supplier_offer'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store supplier offer transaction workflow", error);
      throw error;
    }
  },

  getSupplierOffersAdditional: async (params?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tbloffersmasterstore/list/?page=1', { params });
      return response;
    } catch (error) {
      console.error("Failed to fetch store supplier offers additional", error);
      throw error;
    }
  },

  update: async (id: string | number, data: any): Promise<any> => {
    try {
      const currentUserId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      const numId = Number(id) || id;
      const body: any = typeof data === 'object' && data !== null ? { id: numId, ...data } : { id: numId, data };

      const validCreatedBy = resolveCreatedBy(body.created_by, currentUserId);
      if (validCreatedBy && validCreatedBy > 1) {
        body.created_by = validCreatedBy;
      } else {
        delete body.created_by;
      }

      if (currentUserId && currentUserId > 1) {
        body.last_updated_by = currentUserId;
      } else if (body.last_updated_by && Number(body.last_updated_by) > 1) {
        body.last_updated_by = Number(body.last_updated_by);
      } else {
        delete body.last_updated_by;
      }

      body.last_updated_date = nowIso;
      enrichDetailsWithTracking(body, currentUserId, nowIso);

      try {
        return await apiClient.put<any>('/api/storeapp/tbloffersmasterstore/', body);
      } catch (putErr) {
        try {
          return await apiClient.patch<any>('/api/storeapp/tbloffersmasterstore/', body);
        } catch (patchErr) {
          try {
            return await apiClient.put<any>(`/api/storeapp/tbloffersmasterstore/${numId}/`, body);
          } catch (putIdErr) {
            return await apiClient.patch<any>(`/api/storeapp/tbloffersmasterstore/${numId}/`, body);
          }
        }
      }
    } catch (error) {
      console.error('Failed to update store supplier offer', error);
      throw error;
    }
  },

  patch: async (id: string | number, data: any): Promise<any> => {
    try {
      const currentUserId = getCurrentUserId();
      const nowIso = new Date().toISOString();
      const numId = Number(id) || id;
      const body: any = typeof data === 'object' && data !== null ? { id: numId, ...data } : { id: numId, data };

      const validCreatedBy = resolveCreatedBy(body.created_by, currentUserId);
      if (validCreatedBy && validCreatedBy > 1) {
        body.created_by = validCreatedBy;
      } else {
        delete body.created_by;
      }

      if (currentUserId && currentUserId > 1) {
        body.last_updated_by = currentUserId;
      } else if (body.last_updated_by && Number(body.last_updated_by) > 1) {
        body.last_updated_by = Number(body.last_updated_by);
      } else {
        delete body.last_updated_by;
      }

      body.last_updated_date = nowIso;
      enrichDetailsWithTracking(body, currentUserId, nowIso);

      try {
        return await apiClient.patch<any>('/api/storeapp/tbloffersmasterstore/', body);
      } catch (patchErr) {
        try {
          return await apiClient.put<any>('/api/storeapp/tbloffersmasterstore/', body);
        } catch (putErr) {
          return await apiClient.patch<any>(`/api/storeapp/tbloffersmasterstore/${numId}/`, body);
        }
      }
    } catch (error) {
      console.error('Failed to patch store supplier offer', error);
      throw error;
    }
  }
};
const baseSupplierPriceListService = createStoreService('tblsupplierpriceliststore');

export const storeSupplierPriceListService = {
  ...baseSupplierPriceListService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        if (fromDateStr && fromDateStr !== 'Invalid Date' && fromDateStr !== 'undefined') {
          params.from = fromDateStr;
          params.start_date = fromDateStr;
          useFilterApi = true;
        }
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        if (toDateStr && toDateStr !== 'Invalid Date' && toDateStr !== 'undefined') {
          params.to = toDateStr;
          params.end_date = toDateStr;
          useFilterApi = true;
        }
      }
      if (filters.from && String(filters.from).trim() !== '') {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to && String(filters.to).trim() !== '') {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. Price List Code / spl_code
      if (filters.splCode && String(filters.splCode).trim() !== '') {
        params.spl_code = filters.splCode;
        useFilterApi = true;
      }
      if (filters.spl_code && String(filters.spl_code).trim() !== '') {
        params.spl_code = filters.spl_code;
        useFilterApi = true;
      }

      // 4. Supplier IDs / Supplier Name
      if (filters.supplierNames && Array.isArray(filters.supplierNames)) {
        const cleanSupplierNames = filters.supplierNames.filter((name: any) => name && String(name).trim() !== '');
        if (cleanSupplierNames.length > 0) {
          const isNumericIds = cleanSupplierNames.every((val: any) => !isNaN(Number(val)) && String(val).trim() !== '');
          if (isNumericIds) {
            params.supplier_ids = cleanSupplierNames.join(',');
            if (cleanSupplierNames.length === 1) {
              params.supplier_id = cleanSupplierNames[0];
            }
          } else {
            params.supplier_name = cleanSupplierNames.join(' ');
          }
          useFilterApi = true;
        }
      }
      if (filters.supplier_ids && String(filters.supplier_ids).trim() !== '') {
        params.supplier_ids = filters.supplier_ids;
        useFilterApi = true;
      }
      if (filters.supplier_id && String(filters.supplier_id).trim() !== '') {
        params.supplier_id = filters.supplier_id;
        useFilterApi = true;
      }
      if (filters.supplier_name && String(filters.supplier_name).trim() !== '') {
        params.supplier_name = filters.supplier_name;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters)) {
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblsupplierpriceliststore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isSplCode = queryStr.toUpperCase().startsWith('SPL') || /^[a-zA-Z0-9-]{3,}$/.test(queryStr);

        if (isSplCode) {
          params.spl_code = queryStr;
        } else {
          params.supplier_name = queryStr;
        }
        url = `/api/storeapp/tblsupplierpriceliststore/filter/`;
      } else if (useFilterApi) {
        url = `/api/storeapp/tblsupplierpriceliststore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.warn(`Primary endpoint failed for tblsupplierpriceliststore, trying fallback...`, (error as Error)?.message || error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblsupplierpriceliststore/`);
        return { results: response, count: Array.isArray(response) ? response.length : (response?.count || 0) };
      } catch (innerError) {
        console.warn(`Fallback endpoint also failed for tblsupplierpriceliststore`, (innerError as Error)?.message || innerError);
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblsupplierpriceliststore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblsupplierpriceliststore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblsupplierpriceliststore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblsupplierpriceliststore with params`, error);
      throw error;
    }
  }
};
const baseOrderService = createStoreService('tblmasterorderstore');

export const storeOrderService = {
  ...baseOrderService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      const fromDate = filters.from || filters.startDate || filters.from_date || (filters.dateFrom ? (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : String(filters.dateFrom)) : undefined);
      if (fromDate && String(fromDate).trim()) {
        const fromStr = String(fromDate).split('T')[0].split(' ')[0].trim();
        params.from = fromStr;
        params.start_date = fromStr;
        useFilterApi = true;
      }
      const toDate = filters.to || filters.endDate || filters.to_date || (filters.dateTo ? (filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : String(filters.dateTo)) : undefined);
      if (toDate && String(toDate).trim()) {
        const toStr = String(toDate).split('T')[0].split(' ')[0].trim();
        params.to = toStr;
        params.end_date = toStr;
        useFilterApi = true;
      }

      // 3. Order Code / PO Number / so_code / code
      const codeVal = filters.code || filters.orderNo || filters.soCode || filters.so_code || filters.orderCode;
      if (codeVal && String(codeVal).trim()) {
        const c = String(codeVal).trim();
        params.so_code = c;
        params.code = c;
        params.order_code = c;
        useFilterApi = true;
      }

      // 4. Approval status / approval_status / approvalstatus
      const statusVal = filters.approvalstatus || (filters.approval_status && filters.approval_status !== 'all' ? filters.approval_status : undefined) || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (statusVal && String(statusVal).trim()) {
        const s = String(statusVal).trim();
        params.approval_status = s;
        params.approvalstatus = s;
        useFilterApi = true;
      }

      // 5. Customer IDs / Customer Name / customer / customerId
      const customerVal = filters.customer !== undefined && filters.customer !== '' ? filters.customer : (filters.customerId ?? filters.customer_id);
      if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
        const num = Number(customerVal);
        if (!isNaN(num) && num > 0) {
          params.customer = num;
          params.customer_id = num;
          params.so_cutomer_id = num;
        } else {
          params.customer_name = String(customerVal);
        }
        useFilterApi = true;
      }
      if (filters.customerNames && filters.customerNames.length > 0) {
        const isNumericIds = filters.customerNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.customer_ids = filters.customerNames.join(',');
          if (filters.customerNames.length === 1) {
            params.customer_id = filters.customerNames[0];
          }
        } else {
          params.customer_name = filters.customerNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.customer_ids) {
        params.customer_ids = filters.customer_ids;
        useFilterApi = true;
      }
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
        useFilterApi = true;
      }

      // 6. Supplier IDs / Supplier Name / supplier / supplierId
      const supplierVal = filters.supplier !== undefined && filters.supplier !== '' ? filters.supplier : (filters.supplierId ?? filters.supplier_id);
      if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
        const num = Number(supplierVal);
        if (!isNaN(num) && num > 0) {
          params.supplier = num;
          params.supplier_id = num;
          params.so_supplier_id = num;
        } else {
          params.supplier_name = String(supplierVal);
        }
        useFilterApi = true;
      }
      if (filters.supplierNames && filters.supplierNames.length > 0) {
        const isNumericIds = filters.supplierNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.supplier_ids = filters.supplierNames.join(',');
          if (filters.supplierNames.length === 1) {
            params.supplier_id = filters.supplierNames[0];
          }
        } else {
          params.supplier_name = filters.supplierNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.supplier_ids) {
        params.supplier_ids = filters.supplier_ids;
        useFilterApi = true;
      }
      if (filters.supplier_name) {
        params.supplier_name = filters.supplier_name;
        useFilterApi = true;
      }

      // 7. Quotation IDs / Quotation Name / quotation / quotationId
      const quotationVal = filters.quotation !== undefined && filters.quotation !== '' ? filters.quotation : (filters.quotationId ?? filters.quotation_id);
      if (quotationVal !== undefined && quotationVal !== null && quotationVal !== '') {
        const num = Number(quotationVal);
        if (!isNaN(num) && num > 0) {
          params.quotation = num;
          params.quotation_id = num;
          params.so_quotation_id = num;
        } else {
          params.quotation_no = String(quotationVal);
          params.so_quotation_no = String(quotationVal);
        }
        useFilterApi = true;
      }

      // 8. Sales Person / Sales Representative / sales_person / salesPersonId
      const salesPersonVal = filters.sales_person !== undefined && filters.sales_person !== '' && filters.sales_person !== 'all'
        ? filters.sales_person
        : (filters.salesPersonId ?? filters.sales_person_id ?? filters.salesPerson);
      if (salesPersonVal !== undefined && salesPersonVal !== null && salesPersonVal !== '' && salesPersonVal !== 'all') {
        const num = Number(salesPersonVal);
        if (!isNaN(num) && num > 0) {
          params.sales_person = num;
          params.sales_person_id = num;
          params.so_sales_person_id = num;
        } else {
          params.sales_person_name = String(salesPersonVal);
        }
        useFilterApi = true;
      }
      if (filters.salesPersons && filters.salesPersons.length > 0) {
        const isNumericIds = filters.salesPersons.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.sales_person_ids = filters.salesPersons.join(',');
        } else {
          params.sales_person_name = filters.salesPersons.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.sales_person_ids) {
        params.sales_person_ids = filters.sales_person_ids;
        useFilterApi = true;
      }
      if (filters.sales_person_name) {
        params.sales_person_name = filters.sales_person_name;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblmasterorderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isSoCode = queryStr.toUpperCase().startsWith('SO');
        if (useFilterApi || isSoCode) {
          if (isSoCode) {
            params.so_code = queryStr;
          } else if (!params.customer_name && !params.customer_id && !params.sales_person_name) {
            params.customer_name = queryStr;
          }
          url = `/api/storeapp/tblmasterorderstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblmasterorderstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblmasterorderstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblmasterorderstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblmasterorderstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblmasterorderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblmasterorderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblmasterorderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblmasterorderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'order'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store order transaction workflow", error);
      throw error;
    }
  },

  export: async (searchQuery?: string): Promise<void> => {
    try {
      const token = useAuthStore.getState().accessToken;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      let url = `${BASE_URL}/api/storeapp/tblmasterorderstore/export/`;
      if (searchQuery && String(searchQuery).trim() !== '') {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }

      const response = await fetch(url, { method: 'GET', headers });
      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('csv') || contentType.includes('octet-stream') || contentType.includes('text') || contentType.includes('excel')) {
          const blob = await response.blob();
          const filename = `store_orders_${new Date().toISOString().slice(0, 10)}.csv`;
          const downloadUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = downloadUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(downloadUrl);
          return;
        }
      }
    } catch (err) {
      console.warn('Backend export endpoint failed, generating CSV from store order data:', err);
    }

    // Client-side fallback export
    try {
      const data = await storeOrderService.getAll(1, { pageSize: 1000, search: searchQuery });
      const list = Array.isArray(data) ? data : (data?.results || data?.data?.results || []);
      if (list.length === 0) {
        throw new Error('No records available to export');
      }

      const headers = ['Order Date', 'Order Code', 'Customer PO No', 'Customer PO Date', 'Supplier SC No', 'Supplier SC Date', 'Customer', 'Sales Person', 'Discount(%)', 'Total Value', 'Remarks', 'Status'];
      const csvRows = [headers.join(',')];

      list.forEach((item: any) => {
        const details = item.agen_trad_po_idFROMTblMasterOrderStore || [];
        const totalVal = details.reduce((sum: number, line: any) => sum + (Number(line.quantity || 0) * Number(line.price || 0)), 0);
        const customerName = typeof item.so_cutomer_id === 'object' ? (item.so_cutomer_id.com_name || item.so_cutomer_id.com_displayname || '') : String(item.so_cutomer_id || '');
        const salesPersonName = typeof item.so_sales_person_id === 'object' ? (item.so_sales_person_id.display_name || item.so_sales_person_id.username || '') : String(item.so_sales_person_id || '');

        const row = [
          `"${item.so_order_date || ''}"`,
          `"${item.so_code || ''}"`,
          `"${item.so_cus_pono || ''}"`,
          `"${item.so_cus_po_date || ''}"`,
          `"${item.so_sup_scno || ''}"`,
          `"${item.so_sup_sc_date || ''}"`,
          `"${customerName.replace(/"/g, '""')}"`,
          `"${salesPersonName.replace(/"/g, '""')}"`,
          `"${item.so_discount || 0}"`,
          `"${totalVal}"`,
          `"${(item.so_remarks || '').replace(/"/g, '""')}"`,
          `"${item.so_approval === 1 ? 'Approved' : 'Pending'}"`,
        ];
        csvRows.push(row.join(','));
      });

      const csvString = csvRows.join('\n');
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const filename = `store_orders_${new Date().toISOString().slice(0, 10)}.csv`;
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (clientErr) {
      console.error('Failed to export store orders:', clientErr);
      throw clientErr;
    }
  },

  getCustomerOrdersDropdown: async (customerId?: string | number): Promise<any> => {
    try {
      const url = (customerId && String(customerId).trim() !== '' && String(customerId) !== '0')
        ? `/api/storeapp/dropdown/customer-orders/${customerId}/`
        : `/api/storeapp/dropdown/customer-orders/`;
      const response: any = await apiClient.get(url);
      return Array.isArray(response) ? response : (response?.data || response?.results || []);
    } catch (error) {
      console.error(`Failed to fetch store customer orders dropdown for customerId=${customerId}`, error);
      return [];
    }
  },

  getAmendHistory: async (orderId: string | number, page: number = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(
        '/api/storeapp/tblmasterorderstore/amend-history/',
        { params: { order_id: orderId, page } }
      );
      return response;
    } catch (error) {
      console.error("Failed to fetch store customer order amend history", error);
      return { data: [] };
    }
  }
};
const basePurchaseOrderService = createStoreService('tblpurchaseorderheaderstore');

export const storePurchaseOrderService = {
  ...basePurchaseOrderService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      const fromDate = filters.from || filters.startDate || filters.fromDate || (filters.dateFrom ? (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : String(filters.dateFrom)) : undefined);
      if (fromDate && String(fromDate).trim()) {
        const fromStr = String(fromDate).split('T')[0].split(' ')[0].trim();
        params.from = fromStr;
        params.start_date = fromStr;
        useFilterApi = true;
      }
      const toDate = filters.to || filters.endDate || filters.toDate || (filters.dateTo ? (filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : String(filters.dateTo)) : undefined);
      if (toDate && String(toDate).trim()) {
        const toStr = String(toDate).split('T')[0].split(' ')[0].trim();
        params.to = toStr;
        params.end_date = toStr;
        useFilterApi = true;
      }

      // 3. Purchase Order Code / po_code / code
      const codeVal = filters.code || filters.poCode || filters.po_code;
      if (codeVal && String(codeVal).trim()) {
        const c = String(codeVal).trim();
        params.po_code = c;
        params.code = c;
        useFilterApi = true;
      }

      // 4. Approval status / approval_status / approvalstatus
      const statusVal = filters.approvalstatus || (filters.approval_status && filters.approval_status !== 'all' ? filters.approval_status : undefined) || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (statusVal && String(statusVal).trim()) {
        const s = String(statusVal).trim();
        params.approval_status = s;
        params.approvalstatus = s;
        useFilterApi = true;
      }

      // 5. Supplier IDs / Supplier Name / supplier / supplierId
      const supplierVal = filters.supplier !== undefined && filters.supplier !== '' ? filters.supplier : (filters.supplierId ?? filters.supplier_id);
      if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
        const num = Number(supplierVal);
        if (!isNaN(num) && num > 0) {
          params.supplier = num;
          params.supplier_id = num;
          params.po_supplierkey = num;
        } else {
          params.supplier_name = String(supplierVal);
        }
        useFilterApi = true;
      }
      if (filters.supplierNames && filters.supplierNames.length > 0) {
        const isNumericIds = filters.supplierNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.supplier_ids = filters.supplierNames.join(',');
          if (filters.supplierNames.length === 1) {
            params.supplier_id = filters.supplierNames[0];
          }
        } else {
          params.supplier_name = filters.supplierNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.supplier_ids) {
        params.supplier_ids = filters.supplier_ids;
        useFilterApi = true;
      }
      if (filters.supplier_name) {
        params.supplier_name = filters.supplier_name;
        useFilterApi = true;
      }

      // 6. Customer IDs / Customer Name / customer / customerId
      const customerVal = filters.customer !== undefined && filters.customer !== '' ? filters.customer : (filters.customerId ?? filters.customer_id);
      if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
        const num = Number(customerVal);
        if (!isNaN(num) && num > 0) {
          params.customer = num;
          params.customer_id = num;
          params.po_customer_id = num;
        } else {
          params.customer_name = String(customerVal);
        }
        useFilterApi = true;
      }
      if (filters.customerNames && filters.customerNames.length > 0) {
        const isNumericIds = filters.customerNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.customer_ids = filters.customerNames.join(',');
          if (filters.customerNames.length === 1) {
            params.customer_id = filters.customerNames[0];
          }
        } else {
          params.customer_name = filters.customerNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.customer_ids) {
        params.customer_ids = filters.customer_ids;
        useFilterApi = true;
      }
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
        useFilterApi = true;
      }

      // 7. Order / Store Order Reference / order / orderReference
      const orderVal = filters.order !== undefined && filters.order !== '' ? filters.order : (filters.orderReference ?? filters.order_reference ?? filters.orderId);
      if (orderVal !== undefined && orderVal !== null && orderVal !== '') {
        const num = Number(orderVal);
        if (!isNaN(num) && num > 0) {
          params.order = num;
          params.order_id = num;
          params.po_order_reference = num;
        } else {
          params.order_reference = String(orderVal);
          params.so_code = String(orderVal);
        }
        useFilterApi = true;
      }

      // 8. Sales Person / Sales Representative
      if (filters.salesPerson && filters.salesPerson !== 'all') {
        const isNumeric = !isNaN(Number(filters.salesPerson));
        if (isNumeric) {
          params.sales_person_id = filters.salesPerson;
        } else {
          params.sales_person_name = filters.salesPerson;
        }
        useFilterApi = true;
      }
      if (filters.salesPersons && filters.salesPersons.length > 0) {
        const isNumericIds = filters.salesPersons.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.sales_person_ids = filters.salesPersons.join(',');
        } else {
          params.sales_person_name = filters.salesPersons.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.sales_person_id) {
        params.sales_person_id = filters.sales_person_id;
        useFilterApi = true;
      }
      if (filters.sales_person_ids) {
        params.sales_person_ids = filters.sales_person_ids;
        useFilterApi = true;
      }
      if (filters.sales_person_name) {
        params.sales_person_name = filters.sales_person_name;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblpurchaseorderheaderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isPoCode = queryStr.toUpperCase().startsWith('PO');
        if (useFilterApi || isPoCode) {
          if (isPoCode) {
            params.po_code = queryStr;
          } else {
            params.supplier_name = queryStr;
          }
          url = `/api/storeapp/tblpurchaseorderheaderstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblpurchaseorderheaderstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblpurchaseorderheaderstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblpurchaseorderheaderstore list`, error);
      return { results: [], count: 0 };
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblpurchaseorderheaderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblpurchaseorderheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblpurchaseorderheaderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblpurchaseorderheaderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'purchase-order') => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store purchase order transaction workflow", error);
      throw error;
    }
  },

  getAmendHistory: async (poId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(
        '/api/storeapp/tblpurchaseorderheaderstore/amend-history/',
        { params: { po_id: poId } }
      );
      return response;
    } catch (error) {
      console.error("Failed to fetch store purchase order amend history", error);
      return { data: [] };
    }
  }
};
const basePackingListService = createStoreService('tblpackingliststore');

export const storePackingListService = {
  ...basePackingListService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. Packing List Code / pl_code / code / shipmentCode
      const codeVal = filters.code || filters.plCode || filters.pl_code || filters.shipmentCode;
      if (codeVal && String(codeVal).trim()) {
        const c = String(codeVal).trim();
        params.pl_code = c;
        params.code = c;
        useFilterApi = true;
      }

      // 4. Customer IDs / Customer Name / customer / customerId
      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Number(custVal);
        if (!isNaN(num) && num > 0) {
          params.customer = num;
          params.customer_id = num;
          params.pl_customer_id = num;
        } else {
          params.customer_name = String(custVal);
        }
        useFilterApi = true;
      }
      if (filters.customerNames && filters.customerNames.length > 0) {
        const isNumericIds = filters.customerNames.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.customer_ids = filters.customerNames.join(',');
          if (filters.customerNames.length === 1) {
            params.customer_id = filters.customerNames[0];
          }
        } else {
          params.customer_name = filters.customerNames.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.customer_ids) {
        params.customer_ids = filters.customer_ids;
        useFilterApi = true;
      }
      if (filters.customer_id) {
        params.customer_id = filters.customer_id;
        useFilterApi = true;
      }
      if (filters.customer_name) {
        params.customer_name = filters.customer_name;
        useFilterApi = true;
      }

      // 5. Supplier / supplierId
      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal !== undefined && supVal !== null && supVal !== '') {
        const num = Number(supVal);
        if (!isNaN(num) && num > 0) {
          params.supplier = num;
          params.supplier_id = num;
        } else {
          params.supplier_name = String(supVal);
        }
        useFilterApi = true;
      }

      // 6. Order / orderNo
      const ordVal = filters.order || filters.orderNo || filters.order_no;
      if (ordVal && String(ordVal).trim()) {
        params.order = String(ordVal).trim();
        params.order_no = String(ordVal).trim();
        params.pl_order_no = String(ordVal).trim();
        useFilterApi = true;
      }

      // 7. Sales Person / Sales Representative
      if (filters.salesPerson && filters.salesPerson !== 'all') {
        const isNumeric = !isNaN(Number(filters.salesPerson));
        if (isNumeric) {
          params.sales_person_id = filters.salesPerson;
        } else {
          params.sales_person_name = filters.salesPerson;
        }
        useFilterApi = true;
      }
      if (filters.salesPersons && filters.salesPersons.length > 0) {
        const isNumericIds = filters.salesPersons.every((val: any) => !isNaN(Number(val)));
        if (isNumericIds) {
          params.sales_person_ids = filters.salesPersons.join(',');
        } else {
          params.sales_person_name = filters.salesPersons.join(' ');
        }
        useFilterApi = true;
      }
      if (filters.sales_person_id) {
        params.sales_person_id = filters.sales_person_id;
        useFilterApi = true;
      }
      if (filters.sales_person_ids) {
        params.sales_person_ids = filters.sales_person_ids;
        useFilterApi = true;
      }
      if (filters.sales_person_name) {
        params.sales_person_name = filters.sales_person_name;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblpackingliststore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isPlCode = queryStr.toUpperCase().includes('PL');
        if (useFilterApi || isPlCode) {
          if (isPlCode) {
            params.pl_code = queryStr;
          } else {
            params.customer_name = queryStr;
          }
          url = `/api/storeapp/tblpackingliststore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblpackingliststore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblpackingliststore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblpackingliststore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblpackingliststore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblpackingliststore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblpackingliststore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblpackingliststore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblpackingliststore with params`, error);
      throw error;
    }
  },

  delete: async (id: string | number): Promise<any> => {
    try {
      const cleanId = typeof id === 'string' && id.includes('-') ? id.split('-')[0] : id;
      const numId = Number(cleanId);
      const finalId = !isNaN(numId) && numId > 0 ? numId : cleanId;
      return await apiClient.delete<any>(`/api/storeapp/tblpackingliststore/`, { params: { id: finalId } });
    } catch (error) {
      console.error(`Failed to delete tblpackingliststore`, error);
      throw error;
    }
  }
};
export const storeCreditNoteService = createStoreService('scnheaderstore');
export const storeSCNHeaderService = createStoreService('tblscnheaderstore');
const baseSupplierScheduleService = createStoreService('tblsupplierscheduleheaderstore');

export const storeSupplierScheduleService = {
  ...baseSupplierScheduleService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        if (fromDateStr && fromDateStr !== 'Invalid Date' && fromDateStr !== 'undefined') {
          params.from = fromDateStr;
          params.start_date = fromDateStr;
          useFilterApi = true;
        }
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        if (toDateStr && toDateStr !== 'Invalid Date' && toDateStr !== 'undefined') {
          params.to = toDateStr;
          params.end_date = toDateStr;
          useFilterApi = true;
        }
      }
      if (filters.from && String(filters.from).trim() !== '') {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to && String(filters.to).trim() !== '') {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. Schedule Code / schedule_code
      if (filters.scheduleCode && String(filters.scheduleCode).trim() !== '') {
        params.schedule_code = filters.scheduleCode;
        useFilterApi = true;
      }
      if (filters.schedule_code && String(filters.schedule_code).trim() !== '') {
        params.schedule_code = filters.schedule_code;
        useFilterApi = true;
      }

      // 4. Supplier ID / supplier_key / supplier_name
      if (filters.supplierKey && String(filters.supplierKey).trim() !== '') {
        params.supplier_key = filters.supplierKey;
        useFilterApi = true;
      }
      if (filters.supplierName && String(filters.supplierName).trim() !== '') {
        params.supplier_name = filters.supplierName;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblsupplierscheduleheaderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isScheduleCode = /^[a-zA-Z0-9-]{3,}$/.test(queryStr) && (queryStr.toUpperCase().startsWith('S-') || queryStr.toUpperCase().startsWith('SSCH') || queryStr.includes('-'));

        if (isScheduleCode) {
          params.schedule_code = queryStr;
        } else {
          params.supplier_name = queryStr;
        }
        url = `/api/storeapp/tblsupplierscheduleheaderstore/filter/`;
      } else if (useFilterApi) {
        url = `/api/storeapp/tblsupplierscheduleheaderstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblsupplierscheduleheaderstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblsupplierscheduleheaderstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblsupplierscheduleheaderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblsupplierscheduleheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblsupplierscheduleheaderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblsupplierscheduleheaderstore with params`, error);
      throw error;
    }
  },

  getOrderScheduleAnalytics: async (customerOrderId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/reports/order-schedule-analytics/', {
        params: {
          bussiness_type: 'store',
          business_type: 'store',
          customer_order_id: customerOrderId
        }
      });
      return response?.data || response;
    } catch (error) {
      console.error(`Error fetching order schedule analytics for ${customerOrderId}:`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'supplier_schedule'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store supplier schedule transaction workflow", error);
      throw error;
    }
  }
};
const baseShipmentService = createStoreService('tbldespatchheaderstore');

export const storeShipmentService = {
  ...baseShipmentService,
  getAvailableStock: async (orderId: string | number, storeId?: string | number, productId?: number): Promise<any> => {
    if (!orderId) return null;
    const cleanOrderId = String(orderId).trim();
    const params: Record<string, any> = { order_id: cleanOrderId };
    if (storeId) params.store_id = storeId;
    if (productId) params.product_id = productId;

    try {
      const response: any = await apiClient.get<any>('/api/storeapp/shipment/available-stock/', { params });
      return response?.data !== undefined ? response.data : response;
    } catch (err: any) {
      console.warn("Available stock endpoint failed, trying alias endpoint...", err);
      try {
        // Fallback alias: /api/storeapp/tbldespatchheaderstore/available-stock/{order_id}/
        const fallbackParams: Record<string, any> = {};
        if (storeId) fallbackParams.store_id = storeId;
        if (productId) fallbackParams.product_id = productId;
        const response: any = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/available-stock/${cleanOrderId}/`, { params: fallbackParams });
        return response?.data !== undefined ? response.data : response;
      } catch (fallbackErr) {
        throw err;
      }
    }
  },
  getById: async (id: string | number): Promise<any> => {
    if (!id || id === 'undefined' || id === 'null') return null;
    const cleanId = String(id).trim();

    // 1. Primary: /api/storeapp/tbldespatchheaderstore/?id=10066
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/?id=${cleanId}`);
      const data = response?.data !== undefined ? response.data : response;
      const list = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : null);
      if (list && list.length > 0) {
        const match = list.find((item: any) => String(item.id) === cleanId || String(item.d_code) === cleanId);
        return match || list[0];
      }
      if (data && !Array.isArray(data) && (data.id || data.d_code || data.pk)) return data;
    } catch { }

    // 2. Direct detail fallback if needed: /api/storeapp/tbldespatchheaderstore/:id/
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/${cleanId}/`);
      const data = response?.data !== undefined ? response.data : response;
      if (data && !Array.isArray(data) && (data.id || data.d_code || data.pk)) return data;
      if (Array.isArray(data) && data.length > 0) {
        const match = data.find((item: any) => String(item.id) === cleanId || String(item.d_code) === cleanId);
        return match || data[0];
      }
    } catch {
      try {
        const responseNoSlash = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/${cleanId}`);
        const data = responseNoSlash?.data !== undefined ? responseNoSlash.data : responseNoSlash;
        if (data && !Array.isArray(data) && (data.id || data.d_code || data.pk)) return data;
      } catch { }
    }

    return null;
  },
  create: async (data: any): Promise<any> => {
    try {
      return await apiClient.post<any>('/api/storeapp/tbldespatchheaderstore/', data);
    } catch (error) {
      console.error('Failed to create tbldespatchheaderstore', error);
      throw error;
    }
  },
  update: async (id: string | number, data: any): Promise<any> => {
    try {
      const cleanId = Number(id) || id;
      const body = { id: cleanId, ...data };
      try {
        return await apiClient.put<any>(`/api/storeapp/tbldespatchheaderstore/`, body);
      } catch (putErr1) {
        try {
          return await apiClient.put<any>(`/api/storeapp/tbldespatchheaderstore/${cleanId}/`, body);
        } catch (putErr2) {
          return await apiClient.patch<any>(`/api/storeapp/tbldespatchheaderstore/`, body);
        }
      }
    } catch (error) {
      console.error(`Failed to update tbldespatchheaderstore`, error);
      throw error;
    }
  },

  getShipmentsByCustomer: async (customerId: string | number): Promise<any[]> => {
    if (!customerId || customerId === '0' || customerId === '') return [];

    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/dropdown/${customerId}/`);
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch { }

    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/filter/`, {
        params: { customer_id: customerId, d_customer_id: customerId }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch { }

    try {
      const res: any = await apiClient.get(`/api/storeapp/tbldespatchheaderstore/`, {
        params: { customer_id: customerId, d_customer_id: customerId }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch { }

    try {
      const res: any = await apiClient.get('/api/storeapp/dropdown/shipments/', {
        params: { customer_id: customerId, module_type: 'Store' }
      });
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) return list;
    } catch { }

    try {
      const allRes: any = await apiClient.get('/api/storeapp/tbldespatchheaderstore/additional/');
      const allList = Array.isArray(allRes) ? allRes : (allRes?.data?.results || allRes?.results || allRes?.data || []);
      if (Array.isArray(allList) && allList.length > 0) {
        return allList.filter((item: any) => {
          const cId = item.d_customer_id?.id ?? item.d_customer_id ?? item.customer_id?.id ?? item.customer_id;
          return String(cId) === String(customerId);
        });
      }
    } catch { }

    return [];
  },

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = String(filters.from).split('T')[0];
        params.start_date = params.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = String(filters.to).split('T')[0];
        params.end_date = params.to;
        useFilterApi = true;
      }
      if (filters.startDate) {
        const sStr = String(filters.startDate).split('T')[0];
        params.from = sStr;
        params.start_date = sStr;
        useFilterApi = true;
      }
      if (filters.endDate) {
        const eStr = String(filters.endDate).split('T')[0];
        params.to = eStr;
        params.end_date = eStr;
        useFilterApi = true;
      }

      // 3. Despatch Code / d_code / shipmentCode / code
      if (filters.d_code) {
        params.d_code = filters.d_code;
        useFilterApi = true;
      }
      if (filters.shipmentCode) {
        params.d_code = filters.shipmentCode;
        useFilterApi = true;
      }
      if (filters.code) {
        params.d_code = filters.code;
        useFilterApi = true;
      }

      // 4. Customer Name / Customer ID
      if (filters.customerName) {
        params.customer_name = filters.customerName;
        useFilterApi = true;
      }
      if (filters.customer !== undefined && filters.customer !== null && filters.customer !== '') {
        const num = Number(filters.customer);
        if (!isNaN(num) && num > 0) {
          params.customer_id = num;
        } else {
          params.customer_name = String(filters.customer);
        }
        useFilterApi = true;
      }
      if (filters.customerId) {
        params.customer_id = filters.customerId;
        useFilterApi = true;
      }

      // 5. Sales Person
      if (filters.salesPerson) {
        params.sales_person = filters.salesPerson;
        params.sales_person_name = filters.salesPerson;
        useFilterApi = true;
      }
      if (filters.sales_person) {
        params.sales_person = filters.sales_person;
        params.sales_person_name = filters.sales_person;
        useFilterApi = true;
      }

      // 6. Schedule Code / Order Code
      if (filters.scheduleCode || filters.schedule_code) {
        params.schedule_code = filters.scheduleCode || filters.schedule_code;
        useFilterApi = true;
      }
      if (filters.orderCode || filters.order_code) {
        params.order_code = filters.orderCode || filters.order_code;
        useFilterApi = true;
      }

      // 7. Approval status
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }
      if (filters.approvalstatus && filters.approvalstatus !== 'all') {
        params.approvalstatus = filters.approvalstatus;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tbldespatchheaderstore/additional/`;

      if (useFilterApi) {
        url = `/api/storeapp/tbldespatchheaderstore/filter/`;
        if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
          params.search = String(searchQuery).trim();
        }
      } else if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        params.search = String(searchQuery).trim();
      }

      try {
        const response = await apiClient.get<any>(url, { params });
        return response;
      } catch (error) {
        console.error(`Failed to fetch tbldespatchheaderstore list from ${url}`, error);
        try {
          const fallbackRes = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/additional/`, { params: { page } });
          return fallbackRes;
        } catch (innerError) {
          try {
            const baseRes = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/`);
            return { results: baseRes, count: Array.isArray(baseRes) ? baseRes.length : 0 };
          } catch {
            return { results: [], count: 0 };
          }
        }
      }
    } catch (error) {
      console.error(`Failed to fetch tbldespatchheaderstore list`, error);
      return { results: [], count: 0 };
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tbldespatchheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tbldespatchheaderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'shipment'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store shipment transaction workflow", error);
      throw error;
    }
  }
};
const baseGoodsInwardService = createStoreService('tblgoodsinwardheaderstore');

export const storeGoodsInwardService = {
  ...baseGoodsInwardService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. GI Code / gi_code
      if (filters.giCode) {
        params.gi_code = filters.giCode;
        useFilterApi = true;
      }
      if (filters.gi_code) {
        params.gi_code = filters.gi_code;
        useFilterApi = true;
      }

      // 4. Supplier ID / Name
      if (filters.supplierId) {
        params.supplier_id = filters.supplierId;
        useFilterApi = true;
      }
      if (filters.supplierName) {
        params.supplier_name = filters.supplierName;
        useFilterApi = true;
      }

      // 5. Store ID / Name
      if (filters.storeId) {
        params.store_id = filters.storeId;
        useFilterApi = true;
      }
      if (filters.store_id) {
        params.store_id = filters.store_id;
        useFilterApi = true;
      }
      if (filters.storeName) {
        params.store_name = filters.storeName;
        useFilterApi = true;
      }

      // 6. Supplier Invoice No
      if (filters.supplierInvoiceNo) {
        params.gi_challan_no = filters.supplierInvoiceNo;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblgoodsinwardheaderstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        params.search = queryStr;
        if (useFilterApi) {
          url = `/api/storeapp/tblgoodsinwardheaderstore/filter/`;
        } else {
          url = `/api/storeapp/tblgoodsinwardheaderstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblgoodsinwardheaderstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblgoodsinwardheaderstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblgoodsinwardheaderstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblgoodsinwardheaderstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblgoodsinwardheaderstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblgoodsinwardheaderstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblgoodsinwardheaderstore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'gi'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store goods inward transaction workflow", error);
      throw error;
    }
  }
};
const baseInvoiceService = createStoreService('tblonetomanyinvoicestore');

export const storeInvoiceService = {
  ...baseInvoiceService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = String(filters.from).split('T')[0];
        params.start_date = params.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = String(filters.to).split('T')[0];
        params.end_date = params.to;
        useFilterApi = true;
      }
      if (filters.startDate) {
        const sStr = String(filters.startDate).split('T')[0];
        params.from = sStr;
        params.start_date = sStr;
        useFilterApi = true;
      }
      if (filters.endDate) {
        const eStr = String(filters.endDate).split('T')[0];
        params.to = eStr;
        params.end_date = eStr;
        useFilterApi = true;
      }

      // 3. Invoice Code / otmi_code / paymentCode / code
      if (filters.code) {
        params.otmi_code = filters.code;
        useFilterApi = true;
      }
      if (filters.invoiceCode) {
        params.otmi_code = filters.invoiceCode;
        useFilterApi = true;
      }
      if (filters.otmi_code) {
        params.otmi_code = filters.otmi_code;
        useFilterApi = true;
      }
      if (filters.paymentCode) {
        params.otmi_code = filters.paymentCode;
        useFilterApi = true;
      }

      // 4. Customer Name / ID / customer
      if (filters.customer !== undefined && filters.customer !== null && filters.customer !== '') {
        const num = Number(filters.customer);
        if (!isNaN(num) && num > 0) {
          params.customer_id = num;
        } else {
          params.customer_name = String(filters.customer);
        }
        useFilterApi = true;
      }
      if (filters.customerName) {
        params.customer_name = filters.customerName;
        useFilterApi = true;
      }
      if (filters.customerId) {
        params.customer_id = filters.customerId;
        useFilterApi = true;
      }

      // 5. Sales Person Name / ID
      if (filters.salesPerson) {
        params.sales_person_name = filters.salesPerson;
        params.sales_person = filters.salesPerson;
        useFilterApi = true;
      }
      if (filters.sales_person) {
        params.sales_person_name = filters.sales_person;
        params.sales_person = filters.sales_person;
        useFilterApi = true;
      }
      if (filters.salesPersonName) {
        params.sales_person_name = filters.salesPersonName;
        useFilterApi = true;
      }
      if (filters.salesPersonId) {
        params.sales_person_id = filters.salesPersonId;
        useFilterApi = true;
      }

      // 6. Supplier
      if (filters.supplier) {
        params.supplier = filters.supplier;
        params.supplier_id = filters.supplier;
        useFilterApi = true;
      }

      // 7. Container No / Vehicle No / Despatch / Shipment
      if (filters.containerNo || filters.container_no || filters.d_vechile_no) {
        params.container_no = filters.containerNo || filters.container_no || filters.d_vechile_no;
        useFilterApi = true;
      }
      if (filters.despatch || filters.shipment) {
        params.otmi_despatch_i_ds = filters.despatch || filters.shipment;
        params.shipment = filters.despatch || filters.shipment;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }
      if (filters.approvalstatus && filters.approvalstatus !== 'all') {
        params.approvalstatus = filters.approvalstatus;
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblonetomanyinvoicestore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        params.search = queryStr;
        url = `/api/storeapp/tblonetomanyinvoicestore/search/`;
      } else if (useFilterApi) {
        url = `/api/storeapp/tblonetomanyinvoicestore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblonetomanyinvoicestore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicestore/additional/`, { params: { page } });
        return response;
      } catch (innerError) {
        return { data: [], results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicestore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblonetomanyinvoicestore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicestore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblonetomanyinvoicestore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'invoice'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store invoice transaction workflow", error);
      throw error;
    }
  },

  downloadEInvoice: async (id: number | string, format: 'pdf' | 'xml' = 'pdf', lang: 'de' | 'en' = 'de'): Promise<Blob> => {
    const response = await apiClient.get(`/api/services/zugferd/store/invoices/one-to-many/${id}/zugferd/`, {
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
        console.error('Failed to validate shipment currency in store:', error);
        throw error;
      }
    }
  }
};
const baseItemTransferService = createStoreService('tblitemtransfersstore');

export const storeItemTransferService = {
  ...baseItemTransferService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      if (filters.dateFrom) {
        const fromDateStr = filters.dateFrom instanceof Date
          ? filters.dateFrom.toISOString().split('T')[0]
          : String(filters.dateFrom);
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (filters.dateTo) {
        const toDateStr = filters.dateTo instanceof Date
          ? filters.dateTo.toISOString().split('T')[0]
          : String(filters.dateTo);
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }
      if (filters.from) {
        params.from = filters.from;
        params.start_date = filters.from;
        useFilterApi = true;
      }
      if (filters.to) {
        params.to = filters.to;
        params.end_date = filters.to;
        useFilterApi = true;
      }

      // 3. IT Code / it_code
      if (filters.itCode) {
        params.it_code = filters.itCode;
        useFilterApi = true;
      }
      if (filters.it_code || filters.transferCode) {
        params.it_code = filters.it_code || filters.transferCode;
        useFilterApi = true;
      }

      // 4. Source / Destination store ids & received_by
      if (filters.from_store || filters.fromStore || filters.fromStoreId || filters.from_store_id) {
        params.from_store = filters.from_store || filters.fromStore || filters.fromStoreId || filters.from_store_id;
        useFilterApi = true;
      }
      if (filters.to_store || filters.toStore || filters.toStoreId || filters.to_store_id) {
        params.to_store = filters.to_store || filters.toStore || filters.toStoreId || filters.to_store_id;
        useFilterApi = true;
      }
      if (filters.received_by || filters.receivedBy || filters.received_by_id) {
        params.received_by = filters.received_by || filters.receivedBy || filters.received_by_id;
        useFilterApi = true;
      }
      if (applyApprovalStatusParam(params, filters) || (filters.status && filters.status !== 'all' && (() => { params.approvalstatus = filters.status; return true; })())) {
        useFilterApi = true;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblitemtransfersstore/additional/`;

      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isItCode = /^[a-zA-Z0-9-]{3,}$/.test(queryStr) && (queryStr.toUpperCase().startsWith('T') || queryStr.toUpperCase().startsWith('TR') || queryStr.includes('-'));

        if (useFilterApi || isItCode) {
          if (isItCode) {
            params.it_code = queryStr;
          }
          url = `/api/storeapp/tblitemtransfersstore/filter/`;
        } else {
          params.search = searchQuery;
          url = `/api/storeapp/tblitemtransfersstore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblitemtransfersstore/filter/`;
      }

      let response: any;
      if (useFilterApi) {
        try {
          response = await apiClient.post<any>(url, params);
        } catch (postErr: any) {
          if (postErr?.response?.status === 405 || postErr?.status === 405) {
            response = await apiClient.get<any>(url, { params });
          } else {
            throw postErr;
          }
        }
      } else {
        response = await apiClient.get<any>(url, { params });
      }
      return response;
    } catch (error) {
      console.error(`Failed to fetch tblitemtransfersstore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblitemtransfersstore/`);
        return { results: response, count: response.length };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblitemtransfersstore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblitemtransfersstore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblitemtransfersstore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblitemtransfersstore with params`, error);
      throw error;
    }
  }
};



const baseScheduleService = createStoreService('tblschedulestore');
export const storeScheduleService = {
  ...baseScheduleService,

  create: async (payload: any): Promise<any> => {
    try {
      let data: any;

      if (Array.isArray(payload)) {
        data = payload.map((item) => ({
          sh_type: item.sh_type ?? 1,
          sh_order_id: Number(item.sh_order_id),
          sh_product_id: Number(item.sh_product_id),
          sh_order_quantity: typeof item.sh_order_quantity === 'number' ? item.sh_order_quantity : parseFloat(item.sh_order_quantity) || 0,
          sh_sheduled_quantity: typeof item.sh_sheduled_quantity === 'number' ? item.sh_sheduled_quantity : parseFloat(item.sh_sheduled_quantity) || 0,
          sh_date: item.sh_date,
          sup_sh_date: item.sup_sh_date || item.sh_date,
          sh_sales_person: item.sh_sales_person !== undefined ? Number(item.sh_sales_person) : 30030,
          sh_store_code: item.sh_store_code !== undefined ? Number(item.sh_store_code) : 1,
          sh_status: item.sh_status !== undefined ? Boolean(item.sh_status) : true,
          sh_record_status: item.sh_record_status || 'Active',
          sh_remarks: item.sh_remarks || '',
          com_key: item.com_key !== undefined ? Number(item.com_key) : 1
        }));
      } else {
        data = {
          sh_type: payload.sh_type ?? 1,
          sh_order_id: Number(payload.sh_order_id),
          sh_product_id: Number(payload.sh_product_id),
          sh_order_quantity: typeof payload.sh_order_quantity === 'number' ? payload.sh_order_quantity : parseFloat(payload.sh_order_quantity) || 0,
          sh_sheduled_quantity: typeof payload.sh_sheduled_quantity === 'number' ? payload.sh_sheduled_quantity : parseFloat(payload.sh_sheduled_quantity) || 0,
          sh_date: payload.sh_date,
          sup_sh_date: payload.sup_sh_date || payload.sh_date,
          sh_sales_person: payload.sh_sales_person !== undefined ? Number(payload.sh_sales_person) : 30030,
          sh_store_code: payload.sh_store_code !== undefined ? Number(payload.sh_store_code) : 1,
          sh_status: payload.sh_status !== undefined ? Boolean(payload.sh_status) : true,
          sh_record_status: payload.sh_record_status || 'Active',
          sh_remarks: payload.sh_remarks || '',
          com_key: payload.com_key !== undefined ? Number(payload.com_key) : 1
        };
      }

      return await apiClient.post<any>(`/api/storeapp/tblschedulestore/`, data);
    } catch (error) {
      console.error(`Failed to create tblschedulestore`, error);
      throw error;
    }
  },

  getByOrderId: async (orderId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, {
        params: { order_id: orderId }
      });
      return response?.data !== undefined ? response.data : response;
    } catch (error) {
      console.error(`Failed to fetch tblschedulestore by order_id: ${orderId}`, error);
      throw error;
    }
  },

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const params: any = { page };
      let useFilterApi = false;

      // 1. Company Key
      if (filters.com_key) {
        params.com_key = filters.com_key;
        useFilterApi = true;
      }

      // 2. Dates: from, to, start_date, end_date
      const fromDate = filters.from || filters.startDate || filters.fromDate || (filters.dateFrom ? (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : String(filters.dateFrom)) : undefined);
      if (fromDate && String(fromDate).trim()) {
        const fromStr = String(fromDate).split('T')[0].split(' ')[0].trim();
        params.from = fromStr;
        params.start_date = fromStr;
        useFilterApi = true;
      }
      const toDate = filters.to || filters.endDate || filters.toDate || (filters.dateTo ? (filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : String(filters.dateTo)) : undefined);
      if (toDate && String(toDate).trim()) {
        const toStr = String(toDate).split('T')[0].split(' ')[0].trim();
        params.to = toStr;
        params.end_date = toStr;
        useFilterApi = true;
      }

      // 3. Customer / customerId
      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Number(custVal);
        if (!isNaN(num) && num > 0) {
          params.customer = num;
          params.customer_id = num;
          params.sh_customer_id = num;
        } else {
          params.customer_name = String(custVal);
        }
        useFilterApi = true;
      }

      // 4. Supplier / supplierId
      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal !== undefined && supVal !== null && supVal !== '') {
        const num = Number(supVal);
        if (!isNaN(num) && num > 0) {
          params.supplier = num;
          params.supplier_id = num;
          params.sh_supplier_id = num;
        } else {
          params.supplier_name = String(supVal);
        }
        useFilterApi = true;
      }

      // 5. Order / orderId
      const ordVal = filters.order !== undefined ? filters.order : filters.orderId;
      if (ordVal !== undefined && ordVal !== null && ordVal !== '') {
        const num = Number(ordVal);
        if (!isNaN(num) && num > 0) {
          params.order = num;
          params.order_id = num;
          params.sh_order_id = num;
        } else {
          params.order_no = String(ordVal);
          params.so_code = String(ordVal);
        }
        useFilterApi = true;
      }

      // 6. Schedule Code / sh_code / code
      const codeVal = filters.code || filters.sh_code || filters.scheduleCode;
      if (codeVal && String(codeVal).trim()) {
        const c = String(codeVal).trim();
        params.sh_code = c;
        params.code = c;
        useFilterApi = true;
      }

      // 7. Approval status
      const statusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (statusVal && String(statusVal).trim()) {
        params.approvalstatus = String(statusVal).trim();
        useFilterApi = true;
      }

      if (filters.paginate !== undefined) {
        params.paginate = filters.paginate;
      }

      const searchQuery = filters.searchQuery ?? filters.search;
      let url = `/api/storeapp/tblschedulestore/additional/`;
      if (searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '') {
        const queryStr = String(searchQuery).trim();
        const isShCode = queryStr.toUpperCase().startsWith('SCH') || queryStr.toUpperCase().startsWith('SH');
        if (isShCode || useFilterApi) {
          if (isShCode) {
            params.sh_code = queryStr;
          } else {
            params.search = queryStr;
          }
          url = `/api/storeapp/tblschedulestore/filter/`;
        } else {
          params.search = queryStr;
          url = `/api/storeapp/tblschedulestore/search/`;
        }
      } else if (useFilterApi) {
        url = `/api/storeapp/tblschedulestore/filter/`;
      }

      try {
        let response: any;
        if (useFilterApi) {
          try {
            response = await apiClient.post<any>(url, params);
          } catch (postErr: any) {
            if (postErr?.response?.status === 405 || postErr?.status === 405) {
              response = await apiClient.get<any>(url, { params });
            } else {
              throw postErr;
            }
          }
        } else {
          response = await apiClient.get<any>(url, { params });
        }
        return response;
      } catch (additionalError) {
        console.warn(`Endpoint ${url} failed, falling back to base tblschedulestore endpoint`, additionalError);
        const baseRes = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, { params });
        return baseRes;
      }
    } catch (error) {
      console.error(`Failed to fetch tblschedulestore list`, error);
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`);
        return { results: response, count: response?.length || 0 };
      } catch (innerError) {
        return { results: [], count: 0 };
      }
    }
  },

  getById: async (idOrCode: string | number): Promise<any> => {
    try {
      const isShCode = typeof idOrCode === 'string' && (idOrCode.toUpperCase().startsWith('SCH') || idOrCode.toUpperCase().startsWith('SH') || isNaN(Number(idOrCode)));
      const params = isShCode ? { sh_code: idOrCode } : { id: idOrCode };
      const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, { params });
      let results = response?.results || response?.data?.results || response?.data || response;
      if (Array.isArray(results) && results.length > 0) {
        const exactMatch = results.find((r: any) =>
          String(r.sh_code || r.schedule_code || '').trim().toUpperCase() === String(idOrCode).trim().toUpperCase() ||
          String(r.id) === String(idOrCode)
        );
        if (exactMatch) return exactMatch;
        if (!isShCode) return results[0];
      }

      if (isShCode) {
        try {
          const filterRes = await apiClient.get<any>(`/api/storeapp/tblschedulestore/filter/`, { params: { sh_code: idOrCode } });
          const filterResults = filterRes?.results || filterRes?.data?.results || filterRes?.data || filterRes;
          if (Array.isArray(filterResults) && filterResults.length > 0) {
            const filterMatch = filterResults.find((r: any) =>
              String(r.sh_code || r.schedule_code || '').trim().toUpperCase() === String(idOrCode).trim().toUpperCase() ||
              String(r.id) === String(idOrCode)
            ) || filterResults[0];
            if (filterMatch) return filterMatch;
          } else if (filterResults && typeof filterResults === 'object' && !Array.isArray(filterResults)) {
            return filterResults;
          }
        } catch {}

        try {
          const addRes = await apiClient.get<any>(`/api/storeapp/tblschedulestore/additional/`, { params: { search: idOrCode } });
          const addResults = addRes?.results || addRes?.data?.results || addRes?.data || addRes;
          if (Array.isArray(addResults) && addResults.length > 0) {
            const addMatch = addResults.find((r: any) =>
              String(r.sh_code || r.schedule_code || '').trim().toUpperCase() === String(idOrCode).trim().toUpperCase() ||
              String(r.id) === String(idOrCode)
            );
            if (addMatch) return addMatch;
          }
        } catch {}
      }

      if ((!results || (Array.isArray(results) && results.length === 0)) && !isShCode) {
        const fallbackRes = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, { params: { sh_code: idOrCode } });
        results = fallbackRes?.results || fallbackRes?.data?.results || fallbackRes?.data || fallbackRes;
        return Array.isArray(results) ? results[0] : results;
      }
      return Array.isArray(results) ? results[0] : results;
    } catch (error) {
      try {
        const isShCode = typeof idOrCode === 'string' && (idOrCode.toUpperCase().startsWith('SCH') || idOrCode.toUpperCase().startsWith('SH') || isNaN(Number(idOrCode)));
        const altParams = isShCode ? { id: idOrCode } : { sh_code: idOrCode };
        const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, { params: altParams });
        const results = response?.results || response?.data?.results || response?.data || response;
        if (Array.isArray(results) && results.length > 0) {
          const exactMatch = results.find((r: any) =>
            String(r.sh_code || r.schedule_code || '').trim().toUpperCase() === String(idOrCode).trim().toUpperCase() ||
            String(r.id) === String(idOrCode)
          );
          if (exactMatch) return exactMatch;
        }
        return Array.isArray(results) ? results[0] : results;
      } catch (innerError) {
        console.error(`Failed to fetch tblschedulestore by ${idOrCode}`, innerError);
        throw error;
      }
    }
  },

  getByCode: async (sh_code: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/`, { params: { sh_code } });
      const results = response?.results || response?.data?.results || response?.data || response;
      return Array.isArray(results) ? results[0] : results;
    } catch (error) {
      console.error(`Failed to fetch tblschedulestore by sh_code: ${sh_code}`, error);
      throw error;
    }
  },

  filter: async (from: string, to: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/filter/`, {
        params: { from, to, page }
      });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblschedulestore`, error);
      throw error;
    }
  },

  filterWithParams: async (params: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/tblschedulestore/filter/`, { params });
      return response;
    } catch (error) {
      console.error(`Failed to filter tblschedulestore with params`, error);
      throw error;
    }
  },

  getTransactionWorkflow: async (id: string | number, type: string = 'schedule'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error("Failed to fetch store schedule transaction workflow", error);
      throw error;
    }
  }
};

const baseRFQService = createStoreService('tblrfqstore');

export const storeRFQService = {
  ...baseRFQService,

  getAll: async (page = 1, filters: any = {}): Promise<any> => {
    try {
      const searchQuery = filters.searchQuery ?? filters.search;
      const isSearch = searchQuery !== undefined && searchQuery !== null && String(searchQuery).trim() !== '';

      const isFilter = Boolean(
        filters.isFilter ||
        filters.filters ||
        filters.rfq_date ||
        filters.rfq_code ||
        filters.supplier ||
        filters.enquiry_ref ||
        filters.status ||
        filters.approvalstatus ||
        filters.approval_status ||
        filters.from_date ||
        filters.to_date ||
        (filters.from && filters.to)
      );

      if (isSearch && !isFilter) {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/search/', {
          params: { page, search: String(searchQuery).trim() }
        });
        return response;
      }

      if (isFilter) {
        const payload: any = {
          page,
          paginate: true,
          ...filters
        };
        try {
          const response = await apiClient.post<any>('/api/storeapp/tblrfqstore/filter/', payload);
          return response;
        } catch (postErr) {
          const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/filter/', { params: payload });
          return response;
        }
      }

      // Default list
      try {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/additional/', {
          params: { page }
        });
        return response;
      } catch (err) {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/', {
          params: { page }
        });
        return response;
      }
    } catch (error) {
      console.error('Failed to fetch tblrfqstore list', error);
      try {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/', { params: { page } });
        return response;
      } catch (e2) {
        return { results: [], count: 0 };
      }
    }
  },

  search: async (searchTerm: string, page = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/search/', {
        params: { page, search: searchTerm }
      });
      return response;
    } catch (error) {
      console.error('Failed to search tblrfqstore', error);
      throw error;
    }
  },

  filter: async (payload: any): Promise<any> => {
    try {
      const body = {
        page: payload?.page || 1,
        paginate: true,
        ...payload
      };
      try {
        const response = await apiClient.post<any>('/api/storeapp/tblrfqstore/filter/', body);
        return response;
      } catch (err) {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/filter/', { params: body });
        return response;
      }
    } catch (error) {
      console.error('Failed to filter tblrfqstore', error);
      throw error;
    }
  },

  getKPI: async (params: { from_date?: string; to_date?: string; com_key?: string } = {}): Promise<any> => {
    try {
      try {
        const response = await apiClient.get<any>('/api/kpi/store-rfq/', { params });
        return response?.data || response;
      } catch (e) {
        const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/kpi/', { params });
        return response?.data || response;
      }
    } catch (error) {
      console.error('Failed to fetch store RFQ KPI', error);
      return null;
    }
  },

  create: async (payload: any): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/storeapp/tblrfqstore/', payload);
      return response;
    } catch (error) {
      console.error('Failed to create tblrfqstore record', error);
      throw error;
    }
  },
  generateRFQ: async (payload: { module_type?: string; source_type: string; source_id: number; supplier_ids?: number[]; contact_ids?: number[]; custom_emails?: string[]; remarks?: string; products_data?: any[]; custom_html?: string; email_content?: any }): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/storeapp/tblrfqstore/generate-rfq/', payload);
      return response;
    } catch (error) {
      console.error('Failed to generate store RFQs', error);
      throw error;
    }
  },
  exportCSV: async (filters: any = {}): Promise<Blob> => {
    try {
      const response = await apiClient.get('/api/storeapp/tblrfqstore/export/', {
        params: filters,
        responseType: 'blob'
      });
      return response as unknown as Blob;
    } catch (error) {
      console.error('Failed to export store RFQ CSV', error);
      throw error;
    }
  },
  getRFQsBySupplier: async (supplierId: string | number): Promise<any[]> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblrfqstore/filter/', {
        params: { paginate: 'false', supplier_id: supplierId }
      });
      const results = Array.isArray(response)
        ? response
        : (response?.data?.results || response?.results || response?.data || []);
      return Array.isArray(results) ? results : [];
    } catch (err) {
      console.error('Failed to fetch store RFQs by supplier', err);
      return [];
    }
  }
};

export const storeRFQTradingService = {
  getRFQsBySupplier: async (supplierId: string | number): Promise<any[]> => {
    return storeRFQService.getRFQsBySupplier(supplierId);
  }
};

export const storeEnquiryTradingService = {
  getEnquiryById: async (id: string | number): Promise<any> => {
    return storeEnquiryService.getById(String(id));
  }
};

export const storeStockAdjustmentService = createStoreService('tblstockadjustment');
export const storeReconciliationService = createStoreService('tblstorereconciliation');
