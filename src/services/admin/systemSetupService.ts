import { apiClient } from '@/lib/api-client';

export interface SystemSetupPayload {
  id?: number;
  company_name: string;
  company_address_line_1: string;
  company_address_line_2: string;
  company_country: string;
  company_state: string;
  compant_city: string;
  company_zip_code: string;
  company_vat_no: string;
  company_logo: string;
  dateformat: string;
  passwordexpirydays: number;
  administratorpassword?: string;
  smtphostname: string;
  smtpport?: number;
  emailid: string;
  sender_name?: string;
  emailpassword?: string;
  use_ssl?: boolean;
  use_tls?: boolean;
  incoming_server?: string;
  incoming_port?: number;
  system_base_url?: string;
  email_notification_enabled?: boolean;
  email_approval_enabled?: boolean;
  notification_prefix?: string;
  approval_token_expiry_days?: number;
  tax: string;
  documentdays: number;
  com_key?: string;
  created_by?: number;
  last_updated_by?: number;
  deleted_by?: number | null;
  deleted?: boolean;
}

export interface SystemSetupResponse {
  success: boolean;
  message: string;
  data: SystemSetupPayload;
  errors: any[];
}

export const systemSetupService = {
  getSystemSetup: async (id: number = 1): Promise<SystemSetupPayload | null> => {
    try {
      const response = await apiClient.get<SystemSetupResponse>('/api/adminapp/tblsystemsetup/', {
        params: { id }
      });
      // apiClient might return the response data directly
      const responseData = response as any;
      if (responseData.success && responseData.data) {
        return responseData.data;
      }
      return null;
    } catch (error) {
      console.error("Failed to fetch system setup", error);
      return null;
    }
  },

  updateSystemSetup: async (data: SystemSetupPayload): Promise<any> => {
    // According to standard REST or the prompt, the PUT/POST API is at /api/adminapp/tblsystemsetup/
    if (data.id) {
      return await apiClient.put(`/api/adminapp/tblsystemsetup/`, data);
    } else {
      return await apiClient.post('/api/adminapp/tblsystemsetup/', data);
    }
  },

  testSmtpConnection: async (data: Partial<SystemSetupPayload>): Promise<any> => {
    return await apiClient.post('/api/adminapp/tblsystemsetup/test-connection/', data);
  },

  sendTestEmail: async (data: { recipient_email: string; test_type?: 'NOTIFICATION' | 'APPROVAL' }): Promise<any> => {
    return await apiClient.post('/api/adminapp/tblsystemsetup/send-test-email/', data);
  }
};

