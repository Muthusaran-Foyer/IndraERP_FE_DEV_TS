import { apiClient } from '@/lib/api-client';

export interface InvoicePaymentTrading {
  ip_id?: number;
  ip_code?: string;
  ip_invoice_id?: any;
  ip_customer_id?: any;
  ip_payment_date?: string;
  ip_amount?: number | string;
  ip_currency?: any;
  ip_payment_mode?: string;
  ip_reference_no?: string;
  ip_bank_name?: string;
  ip_remarks?: string;
  ip_status?: string;
  ip_approval?: number;
  ip_approver?: any;
  com_key?: number;
  created_by?: any;
  created_date?: string;
  last_updated_by?: any;
  last_updated_date?: string;
  deleted?: boolean;
}

export const tradingPaymentService = {
  // List All Payments (GET /tradingapp/tblinvoicepaymenttrading/all-list/?page=)
  getPayments: async (page: number = 1, filters?: any): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/all-list/', {
        params: { page, ...filters }
      });
      return response;
    } catch (error) {
      console.error('Error fetching trading payments:', error);
      throw error;
    }
  },

  // List User's Payments (GET /tradingapp/tblinvoicepaymenttrading/my-list/?page=)
  getMyPayments: async (page: number = 1): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/my-list/', {
        params: { page }
      });
      return response;
    } catch (error) {
      console.error('Error fetching user payments:', error);
      throw error;
    }
  },

  // Filter Payments (POST /tradingapp/tblinvoicepaymenttrading/filter/)
  filterPayments: async (pageOrPayload: number | any = 1, filters: any = {}): Promise<any> => {
    try {
      let payload: any;
      if (typeof pageOrPayload === 'object' && pageOrPayload !== null) {
        payload = {
          page: 1,
          paginate: true,
          ...pageOrPayload
        };
      } else {
        payload = {
          page: pageOrPayload,
          paginate: true,
          ...filters
        };
      }

      const fromVal = payload.from || payload.startDate;
      if (fromVal && String(fromVal).trim()) {
        payload.from = String(fromVal).trim().split('T')[0].split(' ')[0];
      }

      const toVal = payload.to || payload.endDate;
      if (toVal && String(toVal).trim()) {
        payload.to = String(toVal).trim().split('T')[0].split(' ')[0];
      }

      const custVal = payload.customer !== undefined ? payload.customer : (payload.customer_id ?? payload.customerId);
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
        if (!isNaN(num) && num > 0) payload.customer = num;
        delete payload.customer_id;
        delete payload.customerId;
      }

      if (payload.invoice !== undefined && payload.invoice !== null && String(payload.invoice).trim() !== '') {
        payload.invoice = String(payload.invoice).trim();
      } else if (payload.invoice_id || payload.invoiceId) {
        payload.invoice = String(payload.invoice_id || payload.invoiceId).trim();
        delete payload.invoice_id;
        delete payload.invoiceId;
      }

      if (payload.payment_mode !== undefined && payload.payment_mode !== null && String(payload.payment_mode).trim() !== '' && payload.payment_mode !== 'all') {
        payload.payment_mode = String(payload.payment_mode).trim();
      } else if (payload.paymentMode && payload.paymentMode !== 'all') {
        payload.payment_mode = String(payload.paymentMode).trim();
        delete payload.paymentMode;
      }

      if (payload.code !== undefined && payload.code !== null) {
        payload.code = String(payload.code).trim();
      }

      if (payload.status && payload.status !== 'all') {
        payload.status = String(payload.status).trim();
      } else if (payload.status === 'all') {
        delete payload.status;
      }

      if (payload.approvalstatus && payload.approvalstatus !== 'all') {
        payload.approvalstatus = String(payload.approvalstatus).trim();
      } else if (payload.approvalstatus === 'all') {
        delete payload.approvalstatus;
      }

      delete payload.startDate;
      delete payload.endDate;

      try {
        const response = await apiClient.post<any>('/api/tradingapp/tblinvoicepaymenttrading/filter/', payload);
        return response;
      } catch (postErr: any) {
        if (postErr?.response?.status === 405) {
          return await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/filter/', {
            params: payload
          });
        }
        throw postErr;
      }
    } catch (error) {
      console.error('Error filtering trading payments:', error);
      throw error;
    }
  },

  // Search Payments (GET /tradingapp/tblinvoicepaymenttrading/search/?search={term}&page={page})
  searchPayments: async (page: number = 1, search: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/search/', {
        params: { search, page }
      });
      return response;
    } catch (error) {
      console.error(`Error searching trading payments for "${search}":`, error);
      throw error;
    }
  },

  // Get Single Payment Detail (GET /tradingapp/tblinvoicepaymenttrading/?id={ip_id})
  getPaymentById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error fetching trading payment by id ${id}:`, error);
      throw error;
    }
  },

  // Create Invoice Payment (POST /tradingapp/tblinvoicepaymenttrading/)
  createPayment: async (payload: {
    ip_invoice_id: number;
    ip_customer_id?: number | null;
    ip_payment_date: string;
    ip_amount: number;
    ip_currency?: number | null;
    ip_payment_mode: string;
    ip_reference_no?: string | null;
    ip_bank_name?: string | null;
    ip_remarks?: string | null;
    ip_status?: string;
    ip_approval?: number;
    com_key?: number;
  }): Promise<any> => {
    try {
      const body = {
        com_key: 1001,
        ip_status: 'Pending',
        ip_approval: 0,
        ...payload
      };
      const response = await apiClient.post<any>('/api/tradingapp/tblinvoicepaymenttrading/', body);
      return response;
    } catch (error) {
      console.error('Error creating trading payment:', error);
      throw error;
    }
  },

  // Update Payment Entry (PATCH /tradingapp/tblinvoicepaymenttrading/)
  updatePayment: async (id: string | number, payload: any): Promise<any> => {
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '1', 10);
      const body = {
        ip_id: typeof id === 'number' ? id : Number(id),
        last_updated_by: currentUserId,
        last_updated_date: new Date().toISOString(),
        ...payload
      };
      const response = await apiClient.patch<any>('/api/tradingapp/tblinvoicepaymenttrading/', body);
      return response;
    } catch (error) {
      console.error(`Error updating trading payment ${id}:`, error);
      throw error;
    }
  },

  // Full Update Payment Entry (PUT /tradingapp/tblinvoicepaymenttrading/)
  updatePaymentFull: async (id: string | number, payload: any): Promise<any> => {
    try {
      const body = {
        ip_id: typeof id === 'number' ? id : Number(id),
        ...payload
      };
      const response = await apiClient.put<any>('/api/tradingapp/tblinvoicepaymenttrading/', body);
      return response;
    } catch (error) {
      console.error(`Error full updating trading payment ${id}:`, error);
      throw error;
    }
  },

  // Soft Delete Payment Record (DELETE /tradingapp/tblinvoicepaymenttrading/?id={ip_id})
  deletePayment: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>('/api/tradingapp/tblinvoicepaymenttrading/', {
        params: { id }
      });
      return response;
    } catch (error) {
      console.error(`Error deleting trading payment ${id}:`, error);
      throw error;
    }
  },

  // Fetch Invoices list for dropdown lookup in payment creation filtered by Customer
  getInvoicesDropdown: async (customerId?: string | number, moduleType: string = 'Trading'): Promise<any> => {
    try {
      const params: any = { module_type: moduleType };
      if (customerId) {
        params.customer_id = customerId;
      }
      const response = await apiClient.get<any>('/api/tradingapp/dropdown/invoices/', {
        params
      });
      return response;
    } catch (error) {
      console.error('Error fetching invoices for dropdown:', error);
      return { data: { results: [] } };
    }
  },

  // Export Trading Payments
  exportPayments: async (filters?: any): Promise<any> => {
    try {
      const params: any = {};
      if (filters) {
        if (filters.from || filters.startDate) params.from = filters.from || filters.startDate;
        if (filters.to || filters.endDate) params.to = filters.to || filters.endDate;
        const custVal = filters.customer !== undefined ? filters.customer : (filters.customer_id ?? filters.customerId);
        if (custVal) params.customer = custVal;
        if (filters.invoice || filters.invoice_id) params.invoice = filters.invoice || filters.invoice_id;
        if (filters.payment_mode || filters.paymentMode) params.payment_mode = filters.payment_mode || filters.paymentMode;
        if (filters.code !== undefined) params.code = filters.code;
        if (filters.status && filters.status !== 'all') params.status = filters.status;
        if (filters.approvalstatus && filters.approvalstatus !== 'all') params.approvalstatus = filters.approvalstatus;
      }
      const response = await apiClient.get('/api/tradingapp/tblinvoicepaymenttrading/export/', {
        params,
        responseType: 'blob'
      });
      return response;
    } catch (error) {
      console.error('Error exporting trading payments:', error);
      throw error;
    }
  },

  // Fetch Transaction Workflow for Trading Payment
  getTransactionWorkflow: async (id: string | number, type: string = 'payment'): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/tradingapp/transaction-workflow/${id}/`, {
        params: { type }
      });
      return response;
    } catch (error) {
      console.error(`Failed to fetch trading ${type} transaction workflow:`, error);
      throw error;
    }
  },

  /**
   * @deprecated Use `useKPICards('payment', { business_type: 'trading' })` or `kpiService.fetchKPICards` instead.
   */
  getKPIs: async (): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/tradingapp/tblinvoicepaymenttrading/kpi/');
      return response;
    } catch (error) {
      console.error('Error fetching trading payment KPIs:', error);
      throw error;
    }
  }
};
