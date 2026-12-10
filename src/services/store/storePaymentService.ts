import { apiClient } from '@/lib/api-client';

export interface InvoicePaymentStore {
  ip_id?: number;
  ip_code?: string;
  ip_invoice_id?: any;
  ip_customer_id?: any;
  ip_sales_person?: any;
  ip_payment_date?: string;
  ip_amount?: number | string;
  ip_payment_mode?: string;
  ip_reference_no?: string;
  ip_bank_name?: string;
  ip_branch_name?: string;
  ip_cheque_date?: string;
  ip_received_by?: any;
  ip_status?: string;
  ip_remarks?: string;
  com_key?: number;
  ip_approval?: number;
  ip_approver?: any;
  is_verified?: boolean;
  created_by?: any;
  created_date?: string;
  last_updated_by?: any;
  last_updated_date?: string;
  deleted?: boolean;
}

export const storePaymentService = {
  // List All Store Payments (GET /storeapp/tblinvoicepaymentstore/all-list/?page=)
  getPayments: async (page: number = 1, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/all-list/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching store payments:', error);
      throw error;
    }
  },

  // List User's Store Payments (GET /storeapp/tblinvoicepaymentstore/my-list/?page=)
  getMyPayments: async (page: number = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/my-list/', {
        params: { page }
      });
      return response;
    } catch (error) {
      console.error('Error fetching user store payments:', error);
      throw error;
    }
  },

  // Filter Store Payments (GET /storeapp/tblinvoicepaymentstore/filter/)
  filterPayments: async (page: number = 1, filters: any): Promise<any> => {
    try {
      const params: any = { page };
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      if (filters.customer_id || filters.customerId) params.customer_id = filters.customer_id || filters.customerId;
      if (filters.min_amount || filters.minAmount) params.min_amount = filters.min_amount || filters.minAmount;
      if (filters.max_amount || filters.maxAmount) params.max_amount = filters.max_amount || filters.maxAmount;
      if (filters.status && filters.status !== 'all') params.status = filters.status;
      if (filters.approvalstatus && filters.approvalstatus !== 'all') params.approvalstatus = filters.approvalstatus;
      if (filters.code || filters.invoiceCode) params.code = filters.code || filters.invoiceCode;

      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/filter/', {
        params
      });
      return response;
    } catch (error) {
      console.error('Error filtering store payments:', error);
      throw error;
    }
  },

  // Search Store Payments (GET /storeapp/tblinvoicepaymentstore/search/?search={term}&page={page})
  searchPayments: async (page: number = 1, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/search/', {
        params: { search, page }
      });
      return response;
    } catch (error) {
      console.error(`Error searching store payments for "${search}":`, error);
      throw error;
    }
  },

  // Get Single Store Payment Detail (GET /storeapp/tblinvoicepaymentstore/?id={ip_id})
  getPaymentById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching store payment by id ${id}:`, error);
      throw error;
    }
  },

  // Create Store Invoice Payment (POST /storeapp/tblinvoicepaymentstore/)
  createPayment: async (payload: {
    ip_code?: string;
    payment_no?: string;
    code?: string;
    ip_invoice_id: number;
    ip_customer_id: number;
    ip_sales_person?: number | null;
    ip_payment_date: string;
    ip_amount: number;
    ip_payment_mode: string;
    ip_reference_no?: string | null;
    ip_bank_name?: string | null;
    ip_branch_name?: string | null;
    ip_cheque_date?: string | null;
    ip_received_by?: any;
    ip_remarks?: string | null;
    ip_status?: string;
    ip_approval?: number;
    is_verified?: boolean;
    com_key?: number;
  }): Promise<any> => {
    try {
      const body = {
        com_key: 1001,
        ip_status: 'Pending',
        ip_approval: 0,
        is_verified: false,
        ...payload
      };
      const response = await apiClient.post<any>('/api/storeapp/tblinvoicepaymentstore/', body);
      return response;
    } catch (error) {
      console.error('Error creating store payment:', error);
      throw error;
    }
  },

  // Update Store Payment Entry (PATCH /storeapp/tblinvoicepaymentstore/)
  updatePayment: async (id: string | number, payload: any): Promise<any> => {
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '1', 10);
      const body = {
        ip_id: typeof id === 'number' ? id : Number(id),
        last_updated_by: currentUserId,
        last_updated_date: new Date().toISOString(),
        ...payload
      };
      const response = await apiClient.patch<any>('/api/storeapp/tblinvoicepaymentstore/', body);
      return response;
    } catch (error) {
      console.error(`Error updating store payment ${id}:`, error);
      throw error;
    }
  },

  patch: async (id: string | number, payload: any): Promise<any> => {
    return await storePaymentService.updatePayment(id, payload);
  },

  // Full Update Store Payment Entry (PUT /storeapp/tblinvoicepaymentstore/)
  updatePaymentFull: async (id: string | number, payload: any): Promise<any> => {
    try {
      const body = {
        ip_id: typeof id === 'number' ? id : Number(id),
        ...payload
      };
      const response = await apiClient.put<any>('/api/storeapp/tblinvoicepaymentstore/', body);
      return response;
    } catch (error) {
      console.error(`Error full updating store payment ${id}:`, error);
      throw error;
    }
  },

  // Soft Delete Store Payment Record (DELETE /storeapp/tblinvoicepaymentstore/?id={ip_id})
  deletePayment: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/storeapp/tblinvoicepaymentstore/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting store payment ${id}:`, error);
      throw error;
    }
  },

  // Fetch Invoices list for dropdown lookup in store payment creation filtered by Customer
  getInvoicesDropdown: async (customerId?: string | number, moduleType: string = 'Store'): Promise<any> => {
    try {
      const params: any = { module_type: moduleType };
      if (customerId) {
        params.customer_id = customerId;
      }
      const response = await apiClient.get<any>('/api/storeapp/dropdown/invoices/', {
        params
      });
      return response;
    } catch (error) {
      console.error('Error fetching store invoices for dropdown:', error);
      return { data: { results: [] } };
    }
  },

  // Export Store Payments
  exportPayments: async (filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get('/api/storeapp/tblinvoicepaymentstore/export/', {
        params: filters,
        responseType: 'blob'
      });
      return response;
    } catch (error) {
      console.error('Error exporting store payments:', error);
      throw error;
    }
  },

  // Fetch Transaction Workflow for Store Payment
  getTransactionWorkflow: async (id: string | number, type: string = 'payment'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/storeapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error(`Failed to fetch store ${type} transaction workflow:`, error);
      throw error;
    }
  },

  /**
   * @deprecated Use `useKPICards('payment', { business_type: 'store' })` or `kpiService.fetchKPICards` instead.
   */
  getKPIs: async (): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/storeapp/tblinvoicepaymentstore/kpi/');
      return response;
    } catch (error) {
      console.error('Error fetching store payment KPIs:', error);
      throw error;
    }
  }
};
