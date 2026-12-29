import { apiClient, getBaseUrl } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

export interface LeadPayload {
  id?: string | number;
  LeadId?: string;
  Salutation?: string;
  LeadFirstName: string;
  LeadLastName: string;
  EmailId: string;
  PhoneNo: string;
  Mobile_No?: string;
  CompanyName?: string;
  Job_Title?: string;
  WebsiteURL?: string;
  Lead_Industry?: string;
  Lead_Status: string;
  Lead_Stage?: string;
  LeadSource: string;
  LeadCategory?: string;
  LeadNoOfEmployees?: number;
  LeadCompanyTurnOver?: number;
  Currency?: string;
  Lead_Json?: any;
  Lead_Owner: string;
  Lead_Owner_Id?: number;
  BuildingDoorNo?: string;
  StreetName?: string;
  AreaName?: string;
  City?: string;
  State?: string;
  Country?: string;
  Pincode?: string;
  Fax?: string;
  LinkedIn_Profile?: string;
  Twitter_Profile?: string;
  Notes?: string;
  LeadDescription?: string;
}

export interface LeadFilterPayload {
  LeadId?: string;
  LeadFirstName?: string;
  LeadLastName?: string;
  CompanyName?: string;
  Lead_Owner?: string;
  owner_id?: number;
  Country?: string;
  City?: string;
  LeadSource?: string;
  Lead_Industry?: string;
  Lead_Status?: string;
  LeadCategory?: string;
  Created_Date?: string;
  from?: string;
  to?: string;
  page?: number;
}

// In-memory cache & request deduplication for sales pipeline (1 min TTL)
let pipelineCache: { data: any; expiry: number } | null = null;
let inFlightPipelinePromise: Promise<any> | null = null;

export const leadService = {
  clearPipelineCache: () => {
    pipelineCache = null;
    inFlightPipelinePromise = null;
  },

  getLeads: async (leadCategory?: string): Promise<any> => {
    try {
      const params = leadCategory && leadCategory !== 'All'
        ? `?LeadCategory=${encodeURIComponent(leadCategory)}`
        : '';
      const response = await apiClient.get<any>(`/api/UserQualifiedLeadsList/${params}`);
      return response;
    } catch (error) {
      console.error("Failed to fetch leads", error);
      throw error;
    }
  },

  searchLeads: async (query: string, leadCategory?: string): Promise<any> => {
    try {
      const categoryParam = leadCategory && leadCategory !== 'All'
        ? `&LeadCategory=${encodeURIComponent(leadCategory)}`
        : '';
      const response = await apiClient.get<any>(`/api/UserQualifiedLeadsSearch/?search=${encodeURIComponent(query)}${categoryParam}`);
      return response;
    } catch (error) {
      console.error("Failed to search leads", error);
      throw error;
    }
  },

  filterLeads: async (filterData: LeadFilterPayload): Promise<any> => {
    try {
      const response = await apiClient.post<any>('/api/UserQualifiedLeadsFilter/', filterData);
      return response;
    } catch (error) {
      console.error("Failed to filter leads", error);
      throw error;
    }
  },

  getLeadById: async (id: string): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/UserQualifiedLeadsCRUD/?id=${id}`);
      const data = response?.results || response?.data?.results || response;
      return Array.isArray(data) ? data[0] : data;
    } catch (error) {
      console.error("Failed to fetch lead details", error);
      throw error;
    }
  },

  createLead: async (leadData: LeadPayload): Promise<any> => {
    try {
      const response = await apiClient.post('/api/UserQualifiedLeadsCRUD/', leadData);
      leadService.clearPipelineCache();
      return response;
    } catch (error) {
      console.error("Failed to create lead", error);
      throw error;
    }
  },

  updateLead: async (id: string | number, leadData: LeadPayload): Promise<any> => {
    try {
      const response = await apiClient.put(`/api/UserQualifiedLeadsCRUD/`, { ...leadData, id });
      leadService.clearPipelineCache();
      return response;
    } catch (error) {
      console.error("Failed to update lead", error);
      throw error;
    }
  },

  deleteLead: async (id: string): Promise<any> => {
    try {
      const response = await apiClient.delete(`/api/UserQualifiedLeadsCRUD/?id=${id}`);
      leadService.clearPipelineCache();
      return response;
    } catch (error) {
      console.error("Failed to delete lead", error);
      throw error;
    }
  },

  getSalesPipeline: async (forceRefresh: boolean = false): Promise<any> => {
    if (forceRefresh) {
      pipelineCache = null;
    }
    if (pipelineCache && Date.now() < pipelineCache.expiry) {
      return pipelineCache.data;
    }
    if (inFlightPipelinePromise) {
      return inFlightPipelinePromise;
    }

    inFlightPipelinePromise = apiClient.post<any>('/api/CEO_LeadsSalesPipeline/', {})
      .then((response) => {
        pipelineCache = { data: response, expiry: Date.now() + 60 * 1000 };
        inFlightPipelinePromise = null;
        return response;
      })
      .catch((error) => {
        inFlightPipelinePromise = null;
        console.error("Failed to fetch sales pipeline", error);
        throw error;
      });

    return inFlightPipelinePromise;
  },

  getLeadNotes: async (leadId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/LeadNotesMyAdditional/?Lead_Id=${leadId}`);
      return response;
    } catch (error) {
      console.error("Failed to fetch lead notes", error);
      throw error;
    }
  },

  createLeadNote: async (noteData: any): Promise<any> => {
    try {
      const response = await apiClient.post('/api/UserLeadNotesCRUD/', noteData);
      return response;
    } catch (error) {
      console.error("Failed to create lead note", error);
      throw error;
    }
  },

  updateLeadNote: async (noteData: any): Promise<any> => {
    try {
      const response = await apiClient.put('/api/UserLeadNotesCRUD/', noteData);
      return response;
    } catch (error) {
      console.error("Failed to update lead note", error);
      throw error;
    }
  },

  deleteLeadNote: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete(`/api/UserLeadNotesCRUD/?id=${id}`);
      return response;
    } catch (error) {
      console.error("Failed to delete lead note", error);
      throw error;
    }
  },

  getLeadEmails: async (leadId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/LeadMailListAdditional/?Lead_Id=${leadId}`);
      return response;
    } catch (error) {
      console.error("Failed to fetch lead emails", error);
      throw error;
    }
  },

  createLeadEmail: async (emailData: any): Promise<any> => {
    try {
      const response = await apiClient.post('/api/UserLeadMailMasterCRUD/', emailData);
      return response;
    } catch (error) {
      console.error("Failed to create lead email", error);
      throw error;
    }
  },

  updateLeadEmail: async (emailData: any): Promise<any> => {
    try {
      const response = await apiClient.put('/api/UserLeadMailMasterCRUD/', emailData);
      return response;
    } catch (error) {
      console.error("Failed to update lead email", error);
      throw error;
    }
  },

  deleteLeadEmail: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete(`/api/UserLeadMailMasterCRUD/?id=${id}`);
      return response;
    } catch (error) {
      console.error("Failed to delete lead email", error);
      throw error;
    }
  },

  getLeadActivities: async (leadId: string | number): Promise<any> => {
    try {
      const response = await apiClient.get<any>(`/api/UserQualifiedLeadsActivitiesMyAdditional/?Lead_Id=${leadId}`);
      return response;
    } catch (error) {
      console.error("Failed to fetch lead activities", error);
      throw error;
    }
  },

  createLeadActivity: async (activityData: any): Promise<any> => {
    try {
      const response = await apiClient.post('/api/UserQualifiedLeadsActivitiesCRUD/', activityData);
      return response;
    } catch (error) {
      console.error("Failed to create lead activity", error);
      throw error;
    }
  },

  updateLeadActivity: async (activityData: any): Promise<any> => {
    try {
      const response = await apiClient.put('/api/UserQualifiedLeadsActivitiesCRUD/', activityData);
      return response;
    } catch (error) {
      console.error("Failed to update lead activity", error);
      throw error;
    }
  },

  deleteLeadActivity: async (id: string | number): Promise<any> => {
    try {
      const response = await apiClient.delete(`/api/UserQualifiedLeadsActivitiesCRUD/?id=${id}`);
      return response;
    } catch (error) {
      console.error("Failed to delete lead activity", error);
      throw error;
    }
  },

  exportLeads: async (filterData?: Record<string, any>): Promise<void> => {
    try {
      const baseUrl = getBaseUrl();
      const token = useAuthStore.getState().accessToken;

      const hasFilters = filterData && Object.keys(filterData).length > 0;
      const method = hasFilters ? 'POST' : 'GET';
      const fetchOptions: RequestInit = {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(method === 'POST' ? { body: JSON.stringify(filterData) } : {}),
      };

      const res = await fetch(`${baseUrl}/api/UserQualifiedLeadsExport/`, fetchOptions);
      if (!res.ok) {
        throw new Error(`Export failed: ${res.statusText}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const filename = `leads_export_${new Date().toISOString().slice(0, 10)}.csv`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export leads", error);
      throw error;
    }
  }
};

