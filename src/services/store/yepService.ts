import { apiClient } from '@/lib/api-client';
import { YepRecord, ReconciliationItem } from '@/views/store/YepPage';

export interface YepDetailApiResponse {
  id: number;
  product_code?: string | null;
  article_no?: string | null;
  product_name?: string | null;
  uom_name?: string | null;
  opening_stock_qty?: string | number | null;
  unit_cost?: string | number | null;
  opening_stock_value?: string | number | null;
  goods_inward_qty?: string | number | null;
  dispatch_qty?: string | number | null;
  adjustment_increase_qty?: string | number | null;
  adjustment_decrease_qty?: string | number | null;
  net_adjustment_qty?: string | number | null;
  debit_note_qty?: string | number | null;
  debit_note_value?: string | number | null;
  calculated_closing_stock?: string | number | null;
  physical_closing_stock?: string | number | null;
  variance_qty?: string | number | null;
  variance_value?: string | number | null;
  new_year_opening_stock?: string | number | null;
  is_reconciled?: boolean;
  is_variance_adjusted?: boolean;
  remarks?: string | null;
  yep_header?: number;
  product_id?: number | null;
  uom_id?: number | null;
  store_id?: number | null;
}

export interface YepHeaderApiResponse {
  id: number;
  yep_details?: YepDetailApiResponse[];
  store_name?: string | null;
  auditor_username?: string | null;
  approved_by_username?: string | null;
  created_by_username?: string | null;
  yep_code?: string | null;
  fiscal_year?: string | null;
  audit_closing_date?: string | null;
  prepared_by_auditor?: string | null;
  audit_status?: string | null;
  closing_remarks?: string | null;
  total_items?: number | null;
  total_opening_stock_qty?: string | number | null;
  total_opening_stock_value?: string | number | null;
  total_adjustment_qty?: string | number | null;
  total_debit_note_qty?: string | number | null;
  total_debit_note_value?: string | number | null;
  total_closing_stock_qty?: string | number | null;
  total_closing_stock_value?: string | number | null;
  total_variance_qty?: string | number | null;
  total_variance_value?: string | number | null;
  is_stock_reconciled?: boolean;
  is_debit_note_processed?: boolean;
  is_opening_stock_updated?: boolean;
  is_year_closed?: boolean;
  is_audit_verified?: boolean;
  is_approved?: boolean;
  approval_date?: string | null;
  created_date?: string | null;
  last_updated_date?: string | null;
  deleted_date?: string | null;
  deleted?: boolean;
  com_key?: string | null;
  store_id?: number | null;
  auditor_user?: number | null;
  approved_by?: number | null;
  created_by?: number | null;
  last_updated_by?: number | null;
  deleted_by?: number | null;
}

export interface YepListApiResponse {
  success: boolean;
  message?: string;
  data: YepHeaderApiResponse[];
  errors?: any[];
}

export interface CreateYepPayload {
  store_id: number;
  fiscal_year: string;
  audit_closing_date: string;
  prepared_by_auditor: string;
  closing_remarks: string;
}

export const transformYepHeaderToRecord = (item: YepHeaderApiResponse): YepRecord => {
  const parseNum = (val: string | number | null | undefined): number => {
    if (val === null || val === undefined) return 0;
    const parsed = typeof val === 'number' ? val : parseFloat(val);
    return isNaN(parsed) ? 0 : parsed;
  };

  const mappedItems: ReconciliationItem[] = (item.yep_details || []).map((detail) => ({
    itemCode: detail.article_no || detail.product_code || `PRD-${detail.product_id || detail.id}`,
    description: detail.product_name || 'N/A',
    uom: detail.uom_name || 'PCS',
    systemQty: parseNum(detail.calculated_closing_stock ?? detail.opening_stock_qty),
    physicalQty: parseNum(detail.physical_closing_stock ?? detail.opening_stock_qty),
    unitPrice: parseNum(detail.unit_cost),
    reasonCode: detail.remarks || 'Stock Audit',
  }));

  return {
    id: String(item.id),
    storeId: item.store_id || 0,
    documentCode: item.yep_code || `YEP-${item.id}`,
    fiscalYear: item.fiscal_year || 'N/A',
    warehouseLocation: item.store_name || 'N/A',
    auditClosingDate: item.audit_closing_date || '',
    preparedBy: item.prepared_by_auditor || item.auditor_username || item.created_by_username || 'Auditor',
    auditStatus: (item.audit_status || 'Draft') as YepRecord['auditStatus'],
    executiveRemarks: item.closing_remarks || '',
    systemBookValue: parseNum(item.total_opening_stock_value),
    physicalCountValue: parseNum(item.total_closing_stock_value),
    items: mappedItems,
    rawHeader: item,
  };
};

export const yepService = {
  getById: async (id: number | string): Promise<any> => {
    try {
      const res: any = await apiClient.get<any>(`/api/storeapp/tblyepstore/?id=${id}`);
      return res?.data !== undefined ? res.data : res;
    } catch (e) {
      const res2: any = await apiClient.get<any>(`/api/storeapp/tblyepstore/${id}/`);
      return res2?.data !== undefined ? res2.data : res2;
    }
  },

  getYepList: async (params?: Record<string, string | number | boolean>): Promise<any> => {
    const hasFilter = Boolean(
      params?.approvalstatus || params?.start_date || params?.end_date || params?.from || params?.to || params?.status || params?.yep_code
    );
    const url = hasFilter ? '/api/storeapp/tblyepstore/filter/' : '/api/storeapp/tblyepstore/additional/';
    return await apiClient.get<any>(url, { params });
  },

  getYepRecords: async (params?: Record<string, string | number | boolean>): Promise<{ records: YepRecord[]; count: number }> => {
    try {
      const response: any = await yepService.getYepList(params);
      const rawList = Array.isArray(response?.results)
        ? response.results
        : (Array.isArray(response?.data?.results)
          ? response.data.results
          : (Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : [])));
      const count = response?.count ?? response?.data?.count ?? rawList.length;
      return {
        records: rawList.map(transformYepHeaderToRecord),
        count
      };
    } catch (error) {
      console.error('Failed to fetch YEP records', error);
      throw error;
    }
  },

  filterYepRecords: async (
    startDate?: string,
    endDate?: string,
    filters?: { approvalstatus?: string; status?: string; search?: string }
  ): Promise<YepRecord[]> => {
    try {
      const params: Record<string, string> = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (filters?.approvalstatus && filters.approvalstatus !== 'all') {
        params.approvalstatus = filters.approvalstatus;
      }
      if (filters?.status && filters.status !== 'all') {
        params.status = filters.status;
      }
      if (filters?.search && filters.search.trim() !== '') {
        params.search = filters.search.trim();
      }
      const response: any = await apiClient.get<any>('/api/storeapp/tblyepstore/filter/', { params });
      const data = Array.isArray(response?.data?.results)
        ? response.data.results
        : (Array.isArray(response?.data) ? response.data : (Array.isArray(response?.results) ? response.results : (Array.isArray(response) ? response : [])));
      return data.map(transformYepHeaderToRecord);
    } catch (error) {
      console.error('Failed to filter YEP records', error);
      throw error;
    }
  },

  exportYepCsv: async (): Promise<Blob> => {
    return await apiClient.get<Blob>('/api/storeapp/tblyepstore/export/', { responseType: 'blob' });
  },

  createYep: async (payload: CreateYepPayload): Promise<any> => {
    return await apiClient.post<any>('/api/storeapp/tblyepstore/create-yep/', payload);
  },

  updateYep: async (payload: Record<string, any>): Promise<any> => {
    return await apiClient.put<any>('/api/storeapp/tblyepstore/', payload);
  },

  patch: async (id: number | string, data: any): Promise<any> => {
    const numId = Number(id) || id;
    try {
      return await apiClient.patch<any>('/api/storeapp/tblyepstore/', { ...data, id: numId }, { params: { id: numId } });
    } catch {
      return await apiClient.patch<any>(`/api/storeapp/tblyepstore/${numId}/`, data);
    }
  },

  deleteYep: async (id: number | string): Promise<any> => {
    return await apiClient.delete<any>('/api/storeapp/tblyepstore/', { params: { id } });
  },
};
