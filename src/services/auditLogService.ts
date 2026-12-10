import { apiClient } from '@/lib/api-client';

export const auditLogService = {
  getAuditLogsByObjectRepr: async (objectRepr: string | number) => {
    const response = await apiClient.get<any>(`/api/work-management/audit-logs/`, {
      params: { object_repr: objectRepr }
    });
    return response.data || response;
  },
  getAuditLogsByObjectId: async (objectId: string | number) => {
    const response = await apiClient.get<any>(`/api/work-management/audit-logs/`, {
      params: { object_id: objectId }
    });
    return response.data || response;
  },
  getAuditLogsBySearch: async (query: string | number) => {
    const response = await apiClient.get<any>(`/api/work-management/audit-logs/`, {
      params: { search: query }
    });
    return response.data || response;
  }
};
