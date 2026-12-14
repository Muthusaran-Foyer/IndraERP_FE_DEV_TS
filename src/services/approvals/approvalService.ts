import { apiClient } from '@/lib/api-client';
import { queryClient } from '@/lib/queryClient';

export interface ApprovalStageItem {
  step_number: number;
  user_id?: number | null;
  user_name?: string;
  user_email?: string | null;
  role_or_title?: string;
  status: 'APPROVED' | 'REJECTED' | 'CURRENT' | 'UPCOMING' | 'SKIPPED';
  action?: 'APPROVED' | 'REJECTED' | null;
  comments?: string;
  actioned_at?: string | null;
  actioned_by?: string | null;
}

export interface ApiApprovalRequest {
  id: number | string;
  applied_date?: string;
  created_at?: string;
  status?: string;
  current_step?: number;
  total_steps?: number;
  approvers_count?: number;
  can_approve?: boolean;
  current_step_approvers?: Array<{
    id: number;
    username: string;
    display_name?: string;
    email?: string;
  }>;
  stages?: ApprovalStageItem[];
  workflow?: {
    id: number;
    workflow_name: string;
    workflow_type: string;
    [key: string]: any;
  };
  document_type?: string;
  target_api_url?: string;
  target_object_details?: {
    id?: number;
    document_no?: string;
    code?: string;
    created_by?: string;
    date?: string | null;
    target_status?: string;
    [key: string]: any;
  };
  history?: Array<{
    id?: number;
    step_number: number;
    action: string;
    comments?: string;
    actioned_at?: string;
    approver?: {
      id?: number;
      username?: string;
      email?: string;
      [key: string]: any;
    };
  }>;
  [key: string]: any;
}

export const approvalService = {
  getApprovalRequests: async (
    params?: Record<string, any>,
    options?: { forceRefresh?: boolean }
  ): Promise<{ results: ApiApprovalRequest[]; count: number }> => {
    try {
      const response = await apiClient.get<any>('/api/approval-request/', {
        params,
        forceRefresh: options?.forceRefresh,
      });
      const results =
        response?.data?.results ||
        response?.results ||
        (Array.isArray(response?.data) ? response.data : null) ||
        (Array.isArray(response) ? response : []);
      const count =
        response?.data?.count ??
        response?.count ??
        (Array.isArray(results) ? results.length : 0);
      return {
        results: Array.isArray(results) ? results : [],
        count,
      };
    } catch (err) {
      console.warn('getApprovalRequests background fetch error:', err);
      return { results: [], count: 0 };
    }
  },

  searchApprovalRequests: async (
    searchTerm: string,
    params?: Record<string, any>,
    options?: { forceRefresh?: boolean }
  ): Promise<{ results: ApiApprovalRequest[]; count: number }> => {
    try {
      const searchParams = { search: searchTerm, ...(params || {}) };
      const response = await apiClient.get<any>('/api/approval-request/search/', {
        params: searchParams,
        forceRefresh: options?.forceRefresh,
      });
      const results =
        response?.data?.results ||
        response?.results ||
        (Array.isArray(response?.data) ? response.data : null) ||
        (Array.isArray(response) ? response : []);
      const count =
        response?.data?.count ??
        response?.count ??
        (Array.isArray(results) ? results.length : 0);
      return {
        results: Array.isArray(results) ? results : [],
        count,
      };
    } catch (err) {
      console.warn('searchApprovalRequests endpoint fallback:', err);
      return approvalService.getApprovalRequests({ search: searchTerm, ...(params || {}) }, options);
    }
  },

  getApprovalRequestById: async (
    id: string | number,
    options?: { forceRefresh?: boolean }
  ): Promise<ApiApprovalRequest> => {
    const response = await apiClient.get<any>('/api/approval-request/', {
      params: { id },
      forceRefresh: options?.forceRefresh,
    });
    if (response?.data?.results && Array.isArray(response.data.results)) return response.data.results[0];
    if (response && response.data && !Array.isArray(response.data)) return response.data;
    if (response && typeof response === 'object' && !Array.isArray(response) && !response.results && !response.data) return response;
    if (Array.isArray(response)) return response[0];
    if (response && Array.isArray(response.results) && response.results[0]) return response.results[0];
    if (response && Array.isArray(response.data) && response.data[0]) return response.data[0];
    return response;
  },

  getDocumentDetailsByCode: async (
    code?: string,
    requestId?: string | number,
    options?: { forceRefresh?: boolean }
  ): Promise<any> => {
    try {
      const response = await apiClient.get<any>('/api/approval-request/document-details/', {
        params: { code, request_id: requestId },
        forceRefresh: options?.forceRefresh,
      });
      return response?.document || response?.data || response;
    } catch (err) {
      console.warn('Could not fetch document details by code:', code, err);
      return null;
    }
  },

  submitApprovalDecision: async (
    id: string | number,
    payload: {
      action: 'APPROVED' | 'REJECTED';
      comments?: string;
      auto_code?: string;
      associated_request_ids?: (string | number)[];
    }
  ): Promise<any> => {
    const res = await apiClient.post<any>('/api/approval-request/action/', {
      request_id: id,
      ...payload,
    });
    // Invalidate queries so lists and details immediately reflect REJECTED / APPROVED
    queryClient.removeQueries({ queryKey: ['approvalRequestsList'] });
    queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'], refetchType: 'all' });
    queryClient.invalidateQueries({ queryKey: ['approvalRequestDetail', String(id)] });
    queryClient.invalidateQueries({ queryKey: ['documentApprovalStatus'] });
    queryClient.invalidateQueries({ queryKey: ['agencyApprovalStatus'] });
    return res;
  },

  getDocumentApprovalStatus: async (
    module: ApprovalModuleType,
    transactionId: string | number,
    stageType: DocumentApprovalStageType
  ): Promise<AgencyApprovalStatusResponse> => {
    const appPrefix = APPROVAL_MODULE_API_PREFIX[module] || 'agencyapp';
    const res = await apiClient.get<any>(
      `/api/${appPrefix}/approval-status/${encodeURIComponent(String(transactionId))}/`,
      { params: { type: stageType } }
    );
    return unwrapDocumentApprovalStatus(res);
  },

  requestDocumentReapproval: async (
    module: ApprovalModuleType,
    transactionId: string | number,
    stageType: DocumentApprovalStageType,
    payload: { action?: 'reapproval' | 'delete_approval'; comments?: string } = {}
  ): Promise<AgencyApprovalStatusResponse & { message?: string }> => {
    const appPrefix = APPROVAL_MODULE_API_PREFIX[module] || 'agencyapp';
    const res = await apiClient.post<any>(
      `/api/${appPrefix}/approval-status/${encodeURIComponent(String(transactionId))}/reapproval/`,
      { action: payload.action || 'reapproval', comments: payload.comments || '' },
      { params: { type: stageType } }
    );
    queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'] });
    queryClient.invalidateQueries({ queryKey: ['documentApprovalStatus'] });
    queryClient.invalidateQueries({ queryKey: ['agencyApprovalStatus'] });
    const unwrapped = unwrapDocumentApprovalStatus(res);
    return {
      ...unwrapped,
      message: unwrapped.message || res?.message,
    };
  },

  getAgencyApprovalStatus: async (
    transactionId: string | number,
    stageType: DocumentApprovalStageType
  ): Promise<AgencyApprovalStatusResponse> => {
    return approvalService.getDocumentApprovalStatus('agency', transactionId, stageType);
  },

  requestAgencyReapproval: async (
    transactionId: string | number,
    stageType: DocumentApprovalStageType,
    payload: { action?: 'reapproval' | 'delete_approval'; comments?: string } = {}
  ): Promise<AgencyApprovalStatusResponse & { message?: string }> => {
    return approvalService.requestDocumentReapproval('agency', transactionId, stageType, payload);
  },
};

export type ApprovalModuleType = 'agency' | 'trading' | 'store';

const APPROVAL_MODULE_API_PREFIX: Record<ApprovalModuleType, string> = {
  agency: 'agencyapp',
  trading: 'tradingapp',
  store: 'storeapp',
};

function unwrapDocumentApprovalStatus(res: any): AgencyApprovalStatusResponse & { message?: string } {
  const payload =
    res?.data && typeof res.data === 'object' && ('has_approval' in res.data || 'rounds' in res.data || 'summary' in res.data)
      ? res.data
      : res;
  return payload as AgencyApprovalStatusResponse & { message?: string };
}

export type DocumentApprovalStageType =
  | 'enquiry'
  | 'supplier_offer'
  | 'customer_offer'
  | 'order'
  | 'customer_order'
  | 'store_order'
  | 'supplier_order'
  | 'purchase_order'
  | 'purchase-order'
  | 'supplier_po'
  | 'schedule'
  | 'supplier_schedule'
  | 'packing_list'
  | 'packing-list'
  | 'gi'
  | 'goods_inward'
  | 'shipment'
  | 'despatch'
  | 'invoice'
  | 'one_one_invoice'
  | 'one_many_invoice'
  | 'debit_note'
  | 'scn'
  | 'credit_note'
  | 'store_credit_note'
  | 'item_transfer'
  | 'transfer'
  | 'reconciliation'
  | 'store_reconciliation'
  | 'stock_adjustment'
  | 'adjustment'
  | 'yep'
  | 'supplier_price_list'
  | 'price_list'
  | 'commission'
  | 'payment'
  | 'invoice_payment'
  | 'rfq'
  | 'quality_specification';

export type AgencyApprovalStageType = DocumentApprovalStageType;

export interface AgencyApprovalRoundStage {
  step_number: number;
  user_id?: number | null;
  user_name: string;
  user_email?: string | null;
  role_or_title: string;
  status: 'APPROVED' | 'REJECTED' | 'CURRENT' | 'UPCOMING' | 'CANCELLED' | 'SKIPPED' | string;
  action?: 'APPROVED' | 'REJECTED' | string | null;
  comments: string;
  actioned_at?: string | null;
  actioned_by?: string | null;
  actioned_by_id?: number | null;
}

export interface AgencyApprovalRoundHistoryItem {
  id: number;
  step_number: number;
  action: 'APPROVED' | 'REJECTED' | string;
  comments: string;
  approver_id?: number | null;
  approver_name: string;
  approver_email?: string;
  actioned_at?: string | null;
}

export interface AgencyApprovalRoundItem {
  id: number;
  round_number: number;
  workflow_id?: number | null;
  workflow_name: string;
  event_code: string;
  event_name: string;
  trigger_type: 'CREATE' | 'EDIT' | 'DELETE' | 'APPROVAL' | string;
  approval_category: 'CREATE' | 'EDIT' | 'DELETE' | 'REAPPROVAL' | string;
  round_label: string;
  is_reapproval: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;
  current_step: number;
  total_steps: number;
  completed_steps: number;
  approvers_count: number;
  can_approve: boolean;
  current_step_approvers: Array<{ id?: number | null; display_name: string; email?: string }>;
  stages: AgencyApprovalRoundStage[];
  history: AgencyApprovalRoundHistoryItem[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AgencyConfiguredWorkflowLevel {
  step_number: number;
  user_id?: number | null;
  user_name: string;
  user_email?: string;
  role_or_title: string;
}

export interface AgencyConfiguredWorkflowItem {
  id: number;
  workflow_name: string;
  event_code: string;
  event_name: string;
  trigger_type: string;
  is_matching: boolean;
  levels: AgencyConfiguredWorkflowLevel[];
}

export interface AgencyApprovalCommentFeedItem {
  id: number;
  request_id: number;
  round_number: number;
  round_label: string;
  trigger_type: string;
  is_reapproval: boolean;
  step_number: number;
  action: string;
  comments: string;
  approver_name: string;
  approver_email?: string;
  actioned_at?: string | null;
}

export interface AgencyApprovalStatusSummary {
  total_rounds: number;
  approved_rounds: number;
  rejected_rounds: number;
  cancelled_rounds: number;
  pending_rounds: number;
  create_rounds: number;
  edit_rounds: number;
  delete_rounds: number;
  reapproval_rounds: number;
  total_comments: number;
}

export interface AgencyApprovalStatusResponse {
  success: boolean;
  has_approval: boolean;
  approvalflow: boolean;
  stage_type: string;
  app_name: string;
  model_name: string;
  document_id: number;
  document_code: string;
  is_deleted: boolean;
  current_status: string;
  current_status_display: string;
  can_approve: boolean;
  can_request_reapproval: boolean;
  has_delete_approval: boolean;
  active_request: AgencyApprovalRoundItem | null;
  latest_round: AgencyApprovalRoundItem | null;
  summary: AgencyApprovalStatusSummary;
  configured_workflows: AgencyConfiguredWorkflowItem[];
  rounds: AgencyApprovalRoundItem[];
  comments_feed: AgencyApprovalCommentFeedItem[];
}


