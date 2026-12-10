import { apiClient } from '@/lib/api-client';
import { AuditLogItem, AuditLogQueryParams, AuditLogResponse } from '@/types/audit';
import { auditLogService } from '@/services/auditLogService';

export const auditService = {
  getAuditLogs: async (params?: AuditLogQueryParams): Promise<{ data: AuditLogResponse }> => {
    const queryParams: Record<string, any> = {};
    if (params?.search) queryParams.search = params.search;
    if (params?.object_id) queryParams.object_id = params.object_id;
    if (params?.object_repr) queryParams.object_repr = params.object_repr;
    if (params?.module_name) queryParams.module_name = params.module_name;
    if (params?.model_name) queryParams.model_name = params.model_name;
    if (params?.action && params.action !== 'ALL') queryParams.action = params.action;
    if (params?.from_date) queryParams.from_date = params.from_date;
    if (params?.end_date) queryParams.end_date = params.end_date;
    if (params?.page) queryParams.page = params.page;
    if (params?.page_size) queryParams.page_size = params.page_size;

    // 1. If this is an Agency, Trading, or Store transaction lookup with an autogen code or transaction_id
    const transRef = params?.search || params?.object_id || params?.object_repr;
    const mod = (params?.module_name || '').toLowerCase();
    
    if (transRef && (mod === 'agencyapp' || mod === 'agency')) {
      try {
        const auditRes: any = await apiClient.get(`/api/agencyapp/audit-history/${encodeURIComponent(String(transRef))}/`);
        const data = auditRes?.data !== undefined ? auditRes.data : auditRes;
        const results = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : []);
        if (results.length > 0) {
          return {
            data: {
              results,
              count: typeof data?.count === 'number' ? data.count : results.length,
              page: params?.page || 1,
              page_size: params?.page_size || 50,
            }
          };
        }
      } catch (e) {
        // Fallback to central audit log API
      }
    } else if (transRef && (mod === 'tradingapp' || mod === 'trading')) {
      try {
        const auditRes: any = await apiClient.get(`/api/tradingapp/audit-history/${encodeURIComponent(String(transRef))}/`);
        const data = auditRes?.data !== undefined ? auditRes.data : auditRes;
        const results = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : []);
        if (results.length > 0) {
          return {
            data: {
              results,
              count: typeof data?.count === 'number' ? data.count : results.length,
              page: params?.page || 1,
              page_size: params?.page_size || 50,
            }
          };
        }
      } catch (e) {
        // Fallback to central audit log API
      }
    } else if (transRef && (mod === 'storeapp' || mod === 'store')) {
      try {
        const auditRes: any = await apiClient.get(`/api/storeapp/audit-history/${encodeURIComponent(String(transRef))}/`);
        const data = auditRes?.data !== undefined ? auditRes.data : auditRes;
        const results = Array.isArray(data?.results) ? data.results : (Array.isArray(data) ? data : []);
        if (results.length > 0) {
          return {
            data: {
              results,
              count: typeof data?.count === 'number' ? data.count : results.length,
              page: params?.page || 1,
              page_size: params?.page_size || 50,
            }
          };
        }
      } catch (e) {
        // Fallback to central audit log API
      }
    }

    try {
      const response = await apiClient.get<any>('/api/work-management/audit-logs/', {
        params: queryParams,
      });

      const raw = response?.data;
      const targetObj = raw?.data || raw || response;

      let results: AuditLogItem[] = Array.isArray(targetObj?.results) 
        ? targetObj.results 
        : Array.isArray(raw?.results)
        ? raw.results
        : Array.isArray(targetObj)
        ? targetObj
        : Array.isArray(raw)
        ? raw
        : [];

      const count: number = typeof targetObj?.count === 'number'
        ? targetObj.count 
        : typeof raw?.count === 'number'
        ? raw.count
        : results.length;

      return {
        data: {
          results,
          count,
          page: params?.page || 1,
          page_size: params?.page_size || 50,
        },
      };
    } catch (error) {
      console.warn("Audit logs API call warning:", error);
      return {
        data: {
          results: [],
          count: 0,
          page: 1,
          page_size: params?.page_size || 50,
        },
      };
    }
  },

  exportAuditLogs: (
    logs: AuditLogItem[],
    format: 'csv' | 'json' = 'csv',
    filename: string = 'audit_logs'
  ) => {
    if (!logs || logs.length === 0) return;

    if (format === 'csv') {
      const headers = ['ID', 'Action', 'Model', 'Object Repr', 'Timestamp', 'User'];
      const rows = logs.map((log) => [
        log.id,
        log.action,
        log.model_name,
        `"${(log.object_repr || '').replace(/"/g, '""')}"`,
        log.timestamp,
        `"${(log.user_detail?.display_name || log.user_detail?.username || 'Admin').replace(/"/g, '""')}"`,
      ]);

      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `${filename}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  },
};
