import { apiClient } from '@/lib/api-client';

export const reminderService = {
  getReminders: async (page = 1, search = '') => {
    try {
      const response: any = await apiClient.get('/api/reminder/', {
        params: {
          page,
          search
        }
      });
      return response.data || { results: [], count: 0 };
    } catch (error) {
      console.error('Error fetching reminders:', error);
      throw error;
    }
  },

  createReminder: async (payload: any) => {
    try {
      const response: any = await apiClient.post('/api/reminder/', payload);
      return response.data;
    } catch (error) {
      console.error('Error creating reminder:', error);
      throw error;
    }
  },

  getReminderById: async (id: string | number) => {
    try {
      const response: any = await apiClient.get(`/api/reminder/${id}/`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching reminder ${id}:`, error);
      throw error;
    }
  },

  updateReminder: async (id: string | number, payload: any) => {
    try {
      const response: any = await apiClient.patch(`/api/reminder/${id}/`, payload);
      return response.data;
    } catch (error) {
      console.error(`Error updating reminder ${id}:`, error);
      throw error;
    }
  },
  
  cancelReminder: async (id: string | number, payload?: { reason?: string } | any) => {
    try {
      const response: any = await apiClient.post(`/api/reminder/${id}/cancel/`, payload || {});
      return response.data;
    } catch (error) {
      console.error(`Error cancelling reminder ${id}:`, error);
      throw error;
    }
  }
};
