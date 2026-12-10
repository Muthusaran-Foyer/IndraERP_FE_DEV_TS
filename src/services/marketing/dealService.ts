import { apiClient } from '@/lib/api-client';

export interface DealFilterPayload {
  Deal_Name?: string;
  Deal_Stage?: string;
  Deal_Type?: string;
  Company?: string;
  Contact?: string;
  Deal_Owner?: string;
  Min_Value?: number;
  Max_Value?: number;
  Created_By?: number;
  Expected_Close_Date?: string;
  from?: string;
  to?: string;
  page?: number;
}

export const dealService = {
  getDeals: async (leadId?: string | number): Promise<any> => {
    try {
      const url = leadId ? `/api/DealAdditional/?Lead_Id=${leadId}` : '/api/DealAdditional/';
      const response = await apiClient.get<any>(url);
      return response;
    } catch (error) {
      console.error("Failed to fetch deals", error);
      throw error;
    }
  },

  searchDeals: async (searchQuery: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/DealSearch/?search=${encodeURIComponent(searchQuery)}`);
      return response;
    } catch (error) {
      console.error("Failed to search deals", error);
      throw error;
    }
  },

  filterDeals: async (payload: DealFilterPayload): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/DealFilter/', payload);
      return response;
    } catch (error) {
      console.error("Failed to filter deals", error);
      throw error;
    }
  },

  getDealById: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/DealCRUD/?id=${id}`);
      return response;
    } catch (error) {
      console.error(`Failed to retrieve deal ${id}`, error);
      throw error;
    }
  },

  getDealKPIs: async (): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/DealScreenKPIsAPI/');
      return response;
    } catch (error) {
      console.error("Failed to fetch deal KPIs", error);
      throw error;
    }
  },

  createDeal: async (dealData: any): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/DealCRUD/', dealData);
      return response;
    } catch (error) {
      console.error("Failed to create deal", error);
      throw error;
    }
  },

  updateDeal: async (id: string | number, dealData: any): Promise<any> => {
    try {
      const response = await apiClient.put<any>(`/api/DealCRUD/?id=${id}`, dealData);
      return response;
    } catch (error) {
      console.error(`Failed to update deal ${id}`, error);
      throw error;
    }
  },

  deleteDeal: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete<any>(`/api/DealCRUD/?id=${id}`);
      return response;
    } catch (error) {
      console.error(`Failed to delete deal ${id}`, error);
      throw error;
    }
  }
};
