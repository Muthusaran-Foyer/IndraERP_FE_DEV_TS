import { apiClient, BASE_URL } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';
import {
  EmailConfiguration,
  MailFolder,
  EmailMessage,
  TestConnectionPayload,
  SendEmailPayload
} from '@/types/mail';

export const mailService = {
  // 1. Email Configurations
  getConfigurations: async (): Promise<EmailConfiguration[]> => {
    const response = await apiClient.get<any>('/api/mailapp/config/');
    const dataPayload = response?.data || response;
    return Array.isArray(dataPayload) ? dataPayload : (dataPayload?.results || []);
  },

  saveConfiguration: async (config: Omit<EmailConfiguration, 'id'>): Promise<EmailConfiguration> => {
    const response = await apiClient.post<any>('/api/mailapp/config/', config);
    return response?.data || response;
  },

  updateConfiguration: async (id: number, config: Partial<EmailConfiguration>): Promise<EmailConfiguration> => {
    const response = await apiClient.put<any>(`/api/mailapp/config/${id}/`, config);
    return response?.data || response;
  },

  testConnection: async (payload: TestConnectionPayload): Promise<{
    imap: { status: string; message: string };
    smtp: { status: string; message: string };
  }> => {
    const response = await apiClient.post<any>('/api/mailapp/config/test-connection/', payload);
    return response?.data || response;
  },

  // 2. Folders
  getFolders: async (): Promise<MailFolder[]> => {
    const response = await apiClient.get<any>('/api/mailapp/folders/');
    const dataPayload = response?.data || response;
    return Array.isArray(dataPayload) ? dataPayload : (dataPayload?.results || []);
  },

  // 3. Email Messages Listing
  getMessages: async (params?: {
    folder_id?: number;
    folder_type?: string;
    is_starred?: boolean;
    search?: string;
    page?: number;
  }): Promise<{ results: EmailMessage[]; count: number }> => {
    const queryParams: Record<string, any> = {
      ordering: '-id'
    };
    if (params) {
      if (params.folder_id !== undefined) queryParams.folder_id = params.folder_id;
      if (params.folder_type !== undefined) queryParams.folder_type = params.folder_type;
      if (params.is_starred !== undefined) queryParams.is_starred = params.is_starred;
      if (params.search) queryParams.search = params.search;
      if (params.page !== undefined) queryParams.page = params.page;
    }

    const response = await apiClient.get<any>('/api/mailapp/messages/', {
      params: queryParams
    });
    const dataPayload = response?.data || response;

    // Ensure standard DRF paginated structure
    const results = dataPayload?.results || (Array.isArray(dataPayload) ? dataPayload : []);
    const count = dataPayload?.count !== undefined ? dataPayload.count : results.length;

    return { results, count };
  },

  // 4. Sync emails from IMAP
  syncEmails: async (): Promise<{ message: string }> => {
    const response = await apiClient.post<any>('/api/mailapp/messages/sync/');
    return response?.data || response;
  },

  // 5. Send SMTP email (Supports attachment files)
  sendEmail: async (payload: SendEmailPayload, files: File[] = []): Promise<EmailMessage> => {
    if (files.length === 0) {
      // Send as standard JSON payload
      const response = await apiClient.post<any>('/api/mailapp/messages/send/', payload);
      return response?.data || response;
    }

    // Send as Multipart FormData for attachments
    const formData = new FormData();
    formData.append('email_configuration_id', payload.email_configuration_id.toString());

    payload.to_email.forEach(email => formData.append('to_email', email)); // also try []
    payload.to_email.forEach(email => formData.append('to_email[]', email));

    if (payload.cc_email) {
      payload.cc_email.forEach(email => formData.append('cc_email', email));
      payload.cc_email.forEach(email => formData.append('cc_email[]', email));
    }
    if (payload.bcc_email) {
      payload.bcc_email.forEach(email => formData.append('bcc_email', email));
      payload.bcc_email.forEach(email => formData.append('bcc_email[]', email));
    }
    if (payload.subject) {
      formData.append('subject', payload.subject);
    }
    if (payload.body) {
      formData.append('body', payload.body);
    }
    if (payload.html_body) {
      formData.append('html_body', payload.html_body);
    }

    files.forEach(file => {
      formData.append('attachments', file);
    });

    const response = await apiClient.post<any>('/api/mailapp/messages/send/', formData);
    return response?.data || response;
  },

  // 6. Email message actions
  markAsRead: async (id: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/mark-read/`);
    return response?.data || response;
  },

  markAsUnread: async (id: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/mark-unread/`);
    return response?.data || response;
  },

  starEmail: async (id: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/star/`);
    return response?.data || response;
  },

  unstarEmail: async (id: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/unstar/`);
    return response?.data || response;
  },

  moveEmail: async (id: number, folderId: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/move/`, { folder_id: folderId });
    return response?.data || response;
  },

  restoreEmail: async (id: number): Promise<any> => {
    const response = await apiClient.post<any>(`/api/mailapp/messages/${id}/restore/`);
    return response?.data || response;
  },

  deleteEmail: async (id: number): Promise<any> => {
    const response = await apiClient.delete<any>(`/api/mailapp/messages/${id}/`);
    return response?.data || response;
  },

  getAttachmentDownloadUrl: (id: number): string => {
    return `${BASE_URL}/api/mailapp/attachments/${id}/download/`;
  },

  downloadAttachment: async (id: number, fileName: string): Promise<void> => {
    const token = useAuthStore.getState().accessToken;
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/api/mailapp/attachments/${id}/download/`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      throw new Error(`Failed to download attachment. HTTP ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.parentNode?.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
};
