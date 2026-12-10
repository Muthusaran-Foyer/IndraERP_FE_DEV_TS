import { apiClient } from '@/lib/api-client';

export const tradingShipmentService = {
  filterShipments: async (pageOrPayload: number | any, filters?: any): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = pageOrPayload;
      } else {
        payload = { page: pageOrPayload, paginate: true, ...filters };
      }
      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblshipmentheadertrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblshipmentheadertrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering trading shipments:', error);
      throw error;
    }
  },

  getShipments: async (page = 1, search = '', filters = {} as any) => {
    let endpoint = '/api/tradingapp/tblshipmentheadertrading/additional/';
    const params: any = { page };

    if (search) {
      endpoint = '/api/tradingapp/tblshipmentheadertrading/search/';
      params.search = search;
    }

    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.customer) params.customer = filters.customer;
    if (filters.supplier) params.supplier = filters.supplier;
    if (filters.sales_person) params.sales_person = filters.sales_person;
    if (filters.product) params.product = filters.product;
    if (filters.order_code) params.order_code = filters.order_code;
    if (filters.approvalstatus) params.approvalstatus = filters.approvalstatus;

    if (filters.customerId) params.customer_id = Array.isArray(filters.customerId) ? filters.customerId.join(',') : filters.customerId;
    if (filters.supplierId) params.supplier_id = Array.isArray(filters.supplierId) ? filters.supplierId.join(',') : filters.supplierId;
    if (filters.startDate) params.start_date = filters.startDate;
    if (filters.endDate) params.end_date = filters.endDate;
    if (filters.minAmount) params.min_amount = filters.minAmount;
    if (filters.maxAmount) params.max_amount = filters.maxAmount;
    if (filters.code) params.s_code = filters.code;
    if (filters.orderCode) params.s_order_code = filters.orderCode;
    if (filters.supplierPoNo) params.s_supplier_po_no = filters.supplierPoNo;
    if (filters.customerPoNo) params.s_customer_po_no = filters.customerPoNo;
    if (filters.supplierScNo) params.s_supplier_sc_no = filters.supplierScNo;
    if (filters.blNo) params.s_bl_no = filters.blNo;
    if (filters.invNo) params.s_inv_no = filters.invNo;
    if (filters.approvalstatus && filters.approvalstatus !== 'all') params.approvalstatus = filters.approvalstatus;

    const hasFilters = Object.keys(params).some((k) => k !== 'page' && k !== 'search');
    if (hasFilters) {
      endpoint = '/api/tradingapp/tblshipmentheadertrading/filter/';
    }

    const response: any = await apiClient.get(endpoint, { params });
    return {
      data: response.results || response.data || [],
      total: response.count || response.total || 0,
    };
  },

  exportShipments: async (search = '', filters = {} as any): Promise<Blob> => {
    try {
      const params: any = {};
      if (search) params.search = search;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      if (filters.customer) params.customer = filters.customer;
      if (filters.supplier) params.supplier = filters.supplier;
      if (filters.sales_person) params.sales_person = filters.sales_person;
      if (filters.product) params.product = filters.product;
      if (filters.order_code) params.order_code = filters.order_code;
      if (filters.code) params.code = filters.code;
      if (filters.approvalstatus) params.approvalstatus = filters.approvalstatus;

      if (filters.customerId) params.customer_id = Array.isArray(filters.customerId) ? filters.customerId.join(',') : filters.customerId;
      if (filters.supplierId) params.supplier_id = Array.isArray(filters.supplierId) ? filters.supplierId.join(',') : filters.supplierId;
      if (filters.startDate) params.start_date = filters.startDate;
      if (filters.endDate) params.end_date = filters.endDate;
      if (filters.minAmount) params.min_amount = filters.minAmount;
      if (filters.maxAmount) params.max_amount = filters.maxAmount;
      if (filters.orderCode) params.s_order_code = filters.orderCode;
      if (filters.supplierPoNo) params.s_supplier_po_no = filters.supplierPoNo;
      if (filters.customerPoNo) params.s_customer_po_no = filters.customerPoNo;
      if (filters.supplierScNo) params.s_supplier_sc_no = filters.supplierScNo;
      if (filters.blNo) params.s_bl_no = filters.blNo;
      if (filters.invNo) params.s_inv_no = filters.invNo;

      try {
        const response = await apiClient.get('/api/tradingapp/tblshipmentheadertrading/export/', {
          params,
          responseType: 'blob'
        });
        return response as unknown as Blob;
      } catch (getErr: any) {
        if (getErr?.status === 405 || getErr?.response?.status === 405) {
          const postRes = await apiClient.post<Blob>('/api/tradingapp/tblshipmentheadertrading/export/', params, {
            responseType: 'blob'
          });
          return postRes as unknown as Blob;
        }
        throw getErr;
      }
    } catch (error) {
      console.error('Error exporting trading shipments:', error);
      throw error;
    }
  },

  getShipmentById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblshipmentheadertrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching shipment ${id}:`, error);
      throw error;
    }
  },

  saveShipment: async (payload: any): Promise<any> => {
    try {
      const data = { ...payload };
      delete data.s_code;
      delete data.shipmentCode;
      const response = await apiClient.post<any>('/api/tradingapp/tblshipmentheadertrading/', data);
      return response;
    } catch (error) {
      console.error('Error saving trading shipment details:', error);
      throw error;
    }
  },

  updateShipment: async (id: string | number, payload: any): Promise<any> => {
    try {
      const parsedId = Number(id);
      const patchData = { ...payload };
      delete patchData.s_code;
      delete patchData.shipmentCode;
      if (!isNaN(parsedId) && parsedId > 0) {
        patchData.id = parsedId;
      }
      const response = await apiClient.patch<any>('/api/tradingapp/tblshipmentheadertrading/', patchData);
      return response;
    } catch (error) {
      console.error(`Error updating shipment ${id}:`, error);
      throw error;
    }
  },

  updateShipmentBySCode: async (sCode: string, payload: any): Promise<any> => {
    try {
      const patchData = { ...payload };
      delete patchData.s_code;
      delete patchData.shipmentCode;
      const response = await apiClient.patch<any>('/api/tradingapp/tblshipmentheadertrading/', patchData);
      return response;
    } catch (error) {
      console.error(`Error updating shipment by s_code ${sCode}:`, error);
      throw error;
    }
  },

  deleteShipment: async (id: string | number): Promise<any> => {
    const response = await apiClient.delete('/api/tradingapp/tblshipmentheadertrading/', {
      params: { id }
    });
    return response;
  },

  getShipmentKPI: async (): Promise<any> => {
    return apiClient.get<any>('/api/tradingapp/tblshipmentheadertrading/kpi/');
  }
};
