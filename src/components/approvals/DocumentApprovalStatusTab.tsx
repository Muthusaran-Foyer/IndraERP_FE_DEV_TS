import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  MessageSquare,
  RotateCcw,
  RefreshCw,
  FilePlus2,
  Pencil,
  Trash2,
  Layers,
  ChevronDown,
  ChevronUp,
  UserCheck,
  AlertTriangle,
  Ban,
  Check,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  approvalService,
  type AgencyApprovalRoundItem,
  type AgencyApprovalStatusResponse,
  type ApprovalModuleType,
  type DocumentApprovalStageType,
} from '@/services/approvals/approvalService';

export interface UseDocumentApprovalStatusResult {
  approvalData: AgencyApprovalStatusResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => void;
  hasApprovalFlowFlag: boolean;
  hasApprovalTab: boolean;
}

/**
 * Queries Approval Status metadata for a document (Agency, Trading, or Store) and
 * determines whether the "APPROVAL STATUS" tab should be displayed next to HISTORY.
 */
export function useDocumentApprovalStatus(
  module: ApprovalModuleType,
  transactionId: string | number | undefined | null,
  stageType: DocumentApprovalStageType,
  rawRecord?: any
): UseDocumentApprovalStatusResult {
  const hasApprovalFlowFlag = useMemo(() => {
    if (!rawRecord) return false;
    const flag =
      rawRecord.approvalflow ??
      rawRecord.approval_flow ??
      rawRecord.e_approvalflow ??
      rawRecord.qh_approvalflow ??
      rawRecord.q_approvalflow ??
      rawRecord.so_approvalflow ??
      rawRecord.po_approvalflow ??
      rawRecord.sh_approvalflow ??
      rawRecord.s_approvalflow ??
      rawRecord.d_approvalflow ??
      rawRecord.pl_approvalflow ??
      rawRecord.gi_approvalflow ??
      rawRecord.scn_approvalflow ??
      rawRecord.it_approvalflow ??
      rawRecord.dn_approvalflow;
    return flag === true || flag === 'true' || flag === 1 || flag === '1';
  }, [rawRecord]);

  const targetRef = useMemo(() => {
    if (transactionId !== undefined && transactionId !== null && String(transactionId).trim() !== '') {
      return String(transactionId).trim();
    }
    if (rawRecord?.id) return String(rawRecord.id);
    return '';
  }, [transactionId, rawRecord?.id]);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['documentApprovalStatus', module, stageType, targetRef],
    queryFn: () => approvalService.getDocumentApprovalStatus(module, targetRef, stageType),
    enabled: !!targetRef && (Boolean(rawRecord) || !/^\d+$/.test(targetRef)),
    staleTime: 15_000,
    retry: 1,
  });

  const hasApprovalTab = Boolean(
    hasApprovalFlowFlag ||
      data?.has_approval ||
      (data?.rounds && data.rounds.length > 0)
  );

  return {
    approvalData: data,
    isLoading,
    isFetching,
    refetch,
    hasApprovalFlowFlag,
    hasApprovalTab,
  };
}

export interface DocumentApprovalStatusTabProps {
  module?: ApprovalModuleType;
  transactionId: string | number;
  stageType: DocumentApprovalStageType;
  approvalData?: AgencyApprovalStatusResponse;
  isLoading?: boolean;
  isFetching?: boolean;
  onRefresh?: () => void;
  invalidateQueryKeys?: Array<readonly unknown[]>;
}

type CategoryFilter = 'ALL' | 'CREATE' | 'EDIT' | 'DELETE' | 'REAPPROVAL';

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return String(iso);
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getOverallStatusMeta = (status?: string) => {
  switch ((status || '').toUpperCase()) {
    case 'APPROVED':
      return {
        label: 'Approved',
        badgeClass:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
        bannerClass:
          'from-emerald-50/90 via-white to-white border-emerald-200/80 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 dark:border-emerald-900/60',
        icon: CheckCircle2,
        iconClass: 'text-emerald-600 dark:text-emerald-400',
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        badgeClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
        bannerClass:
          'from-rose-50/90 via-white to-white border-rose-200/80 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 dark:border-rose-900/60',
        icon: XCircle,
        iconClass: 'text-rose-600 dark:text-rose-400',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        badgeClass:
          'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
        bannerClass:
          'from-slate-50/90 via-white to-white border-slate-200/80 dark:from-slate-900/60 dark:via-slate-900 dark:to-slate-900 dark:border-slate-800',
        icon: Ban,
        iconClass: 'text-slate-600 dark:text-slate-400',
      };
    case 'DELETED':
      return {
        label: 'Deleted (Approved)',
        badgeClass:
          'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
        bannerClass:
          'from-rose-50/80 via-white to-white border-rose-200/80 dark:from-rose-950/30 dark:via-slate-900 dark:to-slate-900 dark:border-rose-900/60',
        icon: Trash2,
        iconClass: 'text-rose-600 dark:text-rose-400',
      };
    case 'PENDING':
      return {
        label: 'Pending Approval',
        badgeClass:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
        bannerClass:
          'from-amber-50/80 via-white to-white border-amber-200/80 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 dark:border-amber-900/60',
        icon: Clock,
        iconClass: 'text-amber-600 dark:text-amber-400',
      };
    default:
      return {
        label: 'Auto Approved',
        badgeClass:
          'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70',
        bannerClass:
          'from-indigo-50/60 via-white to-white border-slate-200/80 dark:from-indigo-950/20 dark:via-slate-900 dark:to-slate-900 dark:border-slate-800',
        icon: Sparkles,
        iconClass: 'text-indigo-600 dark:text-indigo-400',
      };
  }
};

const getTriggerMeta = (triggerType: string) => {
  switch ((triggerType || '').toUpperCase()) {
    case 'CREATE':
      return {
        label: 'Create Approval',
        pillClass:
          'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70',
        icon: FilePlus2,
      };
    case 'EDIT':
      return {
        label: 'Edit Approval',
        pillClass:
          'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70',
        icon: Pencil,
      };
    case 'DELETE':
      return {
        label: 'Delete Approval',
        pillClass:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
        icon: Trash2,
      };
    default:
      return {
        label: 'Approval Rule',
        pillClass:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        icon: ShieldCheck,
      };
  }
};

const getRoundStatusBadge = (status: string) => {
  switch ((status || '').toUpperCase()) {
    case 'APPROVED':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800';
    case 'REJECTED':
      return 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800';
    case 'CANCELLED':
      return 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    default:
      return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800';
  }
};

const getStepBadgeMeta = (stepStatus: string) => {
  switch ((stepStatus || '').toUpperCase()) {
    case 'APPROVED':
      return {
        label: 'Approved',
        cardBorder: 'border-emerald-200/80 dark:border-emerald-900/50',
        badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
        avatarClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
        icon: CheckCircle2,
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        cardBorder: 'border-rose-200/80 dark:border-rose-900/50',
        badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
        avatarClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
        icon: XCircle,
      };
    case 'CURRENT':
      return {
        label: 'Awaiting Action',
        cardBorder: 'border-blue-300 ring-1 ring-blue-100 dark:border-blue-800 dark:ring-blue-950/50',
        badgeClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
        avatarClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
        icon: Clock,
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        cardBorder: 'border-slate-200/80 dark:border-slate-800 opacity-75',
        badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
        avatarClass: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
        icon: Ban,
      };
    case 'SKIPPED':
      return {
        label: 'Skipped',
        cardBorder: 'border-slate-200/70 dark:border-slate-800/80 opacity-65',
        badgeClass: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
        avatarClass: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
        icon: AlertTriangle,
      };
    default:
      return {
        label: 'Upcoming',
        cardBorder: 'border-slate-200/80 dark:border-slate-800',
        badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
        avatarClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
        icon: Clock,
      };
  }
};

export function DocumentApprovalStatusTab({
  module = 'agency',
  transactionId,
  stageType,
  approvalData,
  isLoading,
  isFetching,
  onRefresh,
  invalidateQueryKeys = [],
}: DocumentApprovalStatusTabProps) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<CategoryFilter>('ALL');
  const [expandedRoundIds, setExpandedRoundIds] = useState<Record<number, boolean>>({});
  const [decisionComments, setDecisionComments] = useState<Record<number, string>>({});
  const [submittingDecisionId, setSubmittingDecisionId] = useState<number | null>(null);

  const [reapprovalPanelMode, setReapprovalPanelMode] = useState<'reapproval' | 'delete_approval' | null>(null);
  const [reapprovalNote, setReapprovalNote] = useState('');
  const [isSubmittingReapproval, setIsSubmittingReapproval] = useState(false);

  const invalidateAllRelated = async () => {
    await queryClient.invalidateQueries({ queryKey: ['documentApprovalStatus'] });
    await queryClient.invalidateQueries({ queryKey: ['agencyApprovalStatus'] });
    for (const key of invalidateQueryKeys) {
      await queryClient.invalidateQueries({ queryKey: key as unknown[] });
    }
    onRefresh?.();
  };

  const handleDecision = async (roundId: number, action: 'APPROVED' | 'REJECTED') => {
    const comments = (decisionComments[roundId] || '').trim();
    if (action === 'REJECTED' && !comments) {
      toast.error('Please enter rejection comments before rejecting.');
      return;
    }

    try {
      setSubmittingDecisionId(roundId);
      await approvalService.submitApprovalDecision(roundId, { action, comments });
      toast.success(
        action === 'APPROVED' ? 'Approval decision recorded.' : 'Document approval rejected.'
      );
      setDecisionComments((prev) => ({ ...prev, [roundId]: '' }));
      await invalidateAllRelated();
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.Error ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to submit approval decision';
      toast.error(errMsg);
    } finally {
      setSubmittingDecisionId(null);
    }
  };

  const handleRequestSubmit = async () => {
    if (!reapprovalPanelMode) return;
    try {
      setIsSubmittingReapproval(true);
      const res = await approvalService.requestDocumentReapproval(module, transactionId, stageType, {
        action: reapprovalPanelMode,
        comments: reapprovalNote.trim(),
      });
      toast.success(
        res?.message ||
          (reapprovalPanelMode === 'delete_approval'
            ? 'Delete approval request submitted.'
            : 'Reapproval request submitted successfully.')
      );
      setReapprovalPanelMode(null);
      setReapprovalNote('');
      await invalidateAllRelated();
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message ||
        err?.response?.data?.Error ||
        err?.message ||
        'Failed to submit approval request';
      toast.error(errMsg);
    } finally {
      setIsSubmittingReapproval(false);
    }
  };

  const resolvedApprovalData = useMemo(() => {
    if (!approvalData) return undefined;
    const rawAny = approvalData as any;
    return (rawAny?.data && typeof rawAny.data === 'object' && ('has_approval' in rawAny.data || 'rounds' in rawAny.data || 'summary' in rawAny.data)
      ? rawAny.data
      : approvalData) as AgencyApprovalStatusResponse;
  }, [approvalData]);

  const rounds = Array.isArray(resolvedApprovalData?.rounds) ? resolvedApprovalData.rounds : [];
  const commentsFeed = Array.isArray(resolvedApprovalData?.comments_feed) ? resolvedApprovalData.comments_feed : [];
  const configuredWorkflows = Array.isArray(resolvedApprovalData?.configured_workflows) ? resolvedApprovalData.configured_workflows : [];
  const filteredRounds = useMemo(() => {
    if (filter === 'ALL') return rounds;
    if (filter === 'REAPPROVAL') return rounds.filter((r) => r.is_reapproval);
    return rounds.filter((r) => r.trigger_type === filter);
  }, [rounds, filter]);

  const isRoundExpanded = (round: AgencyApprovalRoundItem, index: number) => {
    if (expandedRoundIds[round.id] !== undefined) {
      return expandedRoundIds[round.id];
    }
    return index === 0 || round.status === 'PENDING' || round.status === 'REJECTED';
  };

  const toggleRoundExpanded = (roundId: number, currentExpanded: boolean) => {
    setExpandedRoundIds((prev) => ({ ...prev, [roundId]: !currentExpanded }));
  };

  if (isLoading && !resolvedApprovalData) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Loading approval history & workflow status...
        </p>
      </div>
    );
  }

  if (!resolvedApprovalData || !resolvedApprovalData.summary) {
    return (
      <div className="py-12 text-center space-y-2">
        <ShieldCheck className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-700" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Approval details unavailable
        </p>
        <p className="text-xs text-slate-400">
          Unable to load approval workflow history for this document.
        </p>
      </div>
    );
  }

  const data = resolvedApprovalData;
  const statusMeta = getOverallStatusMeta(data.current_status);
  const StatusIcon = statusMeta.icon;
  const activeReq = data.active_request;
  const summary = data.summary || {
    total_rounds: 0,
    approved_rounds: 0,
    rejected_rounds: 0,
    cancelled_rounds: 0,
    pending_rounds: 0,
    create_rounds: 0,
    edit_rounds: 0,
    delete_rounds: 0,
    reapproval_rounds: 0,
    total_comments: 0,
  };

  return (
    <div className="py-4 space-y-6 text-left">
      {/* 1. Executive Current Approval Status Banner */}
      <div
        className={cn(
          'rounded-2xl border bg-gradient-to-br p-5 md:p-6 shadow-2xs space-y-5',
          statusMeta.bannerClass
        )}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center shrink-0 shadow-2xs">
              <StatusIcon
                className={cn(
                  'h-5 w-5',
                  statusMeta.iconClass,
                  data.current_status === 'PENDING' && 'animate-pulse'
                )}
              />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Current Approval Status
                </h3>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold border',
                    statusMeta.badgeClass
                  )}
                >
                  <StatusIcon className="h-3.5 w-3.5" />
                  {data.current_status_display || statusMeta.label}
                </span>
                {data.latest_round && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Latest: {data.latest_round.round_label}
                  </span>
                )}
              </div>

              {activeReq ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Active Workflow: <strong className="text-slate-800 dark:text-white">{activeReq.workflow_name}</strong>{' '}
                  • Level <strong>{activeReq.current_step}</strong> of <strong>{activeReq.total_steps || 1}</strong>
                  {activeReq.current_step_approvers?.length > 0 && (
                    <>
                      {' '}• Awaiting:{' '}
                      <strong className="text-blue-700 dark:text-blue-300">
                        {activeReq.current_step_approvers.map((a) => a.display_name).join(', ')}
                      </strong>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rounds.length > 0
                    ? `${rounds.length} approval ${rounds.length === 1 ? 'round' : 'rounds'} recorded for ${data.document_code}.`
                    : `Approval workflows are active for this form, with no approval rounds submitted yet.`}
                </p>
              )}
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {data.can_request_reapproval && (
              <Button
                size="sm"
                onClick={() =>
                  setReapprovalPanelMode((prev) =>
                    prev === 'reapproval' ? null : 'reapproval'
                  )
                }
                className="rounded-full bg-primary hover:bg-primary/90 text-white text-xs font-bold gap-1.5 px-4 shadow-sm cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Request Reapproval
              </Button>
            )}

            {data.has_delete_approval &&
              !data.is_deleted &&
              !activeReq && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setReapprovalPanelMode((prev) =>
                      prev === 'delete_approval' ? null : 'delete_approval'
                    )
                  }
                  className="rounded-full border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold gap-1.5 px-4 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Request Delete Approval
                </Button>
              )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => invalidateAllRelated()}
              disabled={isFetching}
              className="rounded-full text-xs font-semibold gap-1.5 px-3.5 border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Inline Reapproval / Delete Approval Submission Drawer */}
        {reapprovalPanelMode && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {reapprovalPanelMode === 'delete_approval' ? (
                  <Trash2 className="h-4 w-4 text-rose-600" />
                ) : (
                  <RotateCcw className="h-4 w-4 text-primary" />
                )}
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  {reapprovalPanelMode === 'delete_approval'
                    ? 'Submit Delete Request for Approval'
                    : 'Submit Reapproval Request'}
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setReapprovalPanelMode(null)}
                className="h-7 px-2 text-xs text-slate-500"
              >
                Cancel
              </Button>
            </div>
            <Textarea
              value={reapprovalNote}
              onChange={(e) => setReapprovalNote(e.target.value)}
              placeholder={
                reapprovalPanelMode === 'delete_approval'
                  ? 'Reason for requesting deletion (optional)...'
                  : 'Notes or justification for reapproval (optional)...'
              }
              rows={2}
              className="text-xs rounded-lg bg-slate-50/60 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800"
            />
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                onClick={handleRequestSubmit}
                disabled={isSubmittingReapproval}
                className={cn(
                  'rounded-full text-xs font-bold gap-1.5 px-5 text-white cursor-pointer',
                  reapprovalPanelMode === 'delete_approval'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-primary hover:bg-primary/90'
                )}
              >
                {isSubmittingReapproval && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {reapprovalPanelMode === 'delete_approval'
                  ? 'Submit Delete Approval'
                  : 'Submit Reapproval'}
              </Button>
            </div>
          </div>
        )}

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Rounds
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.total_rounds}
            </span>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 block">
              Create
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.create_rounds}
            </span>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 block">
              Edit
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.edit_rounds}
            </span>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 block">
              Reapprovals
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.reapproval_rounds}
            </span>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 block">
              Delete
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.delete_rounds}
            </span>
          </div>
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 block">
              Approver Comments
            </span>
            <span className="text-lg font-black text-slate-900 dark:text-white">
              {summary.total_comments}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Approval Rounds & Comments Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left / Main: Approval Rounds List (2 columns wide on xl) */}
        <div className="xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Approval Rounds History ({filteredRounds.length})
              </h4>
            </div>

            {rounds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'ALL', label: `All (${rounds.length})` },
                    { key: 'CREATE', label: `Create (${summary.create_rounds})` },
                    { key: 'EDIT', label: `Edit (${summary.edit_rounds})` },
                    { key: 'REAPPROVAL', label: `Reapproval (${summary.reapproval_rounds})` },
                    { key: 'DELETE', label: `Delete (${summary.delete_rounds})` },
                  ] as Array<{ key: CategoryFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={cn(
                      'px-3 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer',
                      filter === item.key
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredRounds.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 p-10 text-center space-y-2">
              <ShieldCheck className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-700" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {rounds.length === 0
                  ? 'No approval submissions yet'
                  : `No ${filter.toLowerCase()} approval rounds found`}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {rounds.length === 0
                  ? 'Configured approval workflows apply to this document. Create, Edit, Reapproval, and Delete approval rounds will appear here as they occur.'
                  : 'Try selecting All rounds to view the full approval history.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRounds.map((round, idx) => {
                const triggerMeta = getTriggerMeta(round.trigger_type);
                const TriggerIcon = triggerMeta.icon;
                const expanded = isRoundExpanded(round, idx);
                const totalSteps = Math.max(round.total_steps || round.stages.length || 1, 1);
                const pct =
                  round.status === 'APPROVED'
                    ? 100
                    : Math.round((round.completed_steps / totalSteps) * 100);

                return (
                  <div
                    key={round.id}
                    className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-2xs overflow-hidden transition-all"
                  >
                    {/* Round Card Header */}
                    <button
                      type="button"
                      onClick={() => toggleRoundExpanded(round.id, expanded)}
                      className="w-full p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-900/80 transition-colors text-left cursor-pointer border-b border-slate-100 dark:border-slate-800/80"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-black font-mono">
                            Round #{round.round_number}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border',
                              triggerMeta.pillClass
                            )}
                          >
                            <TriggerIcon className="h-3 w-3" />
                            {round.round_label}
                          </span>
                          {round.is_reapproval && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                              <RotateCcw className="h-2.5 w-2.5" /> REAPPROVAL
                            </span>
                          )}
                          <span
                            className={cn(
                              'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border',
                              getRoundStatusBadge(round.status)
                            )}
                          >
                            {round.status === 'CANCELLED' ? 'CANCELLED / SUPERSEDED' : round.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {round.workflow_name}
                          </span>
                          {round.event_code && (
                            <code className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {round.event_code}
                            </code>
                          )}
                          <span>Submitted: {formatDateTime(round.created_at)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          {round.completed_steps}/{round.total_steps || round.stages.length} Steps
                        </span>
                        {expanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {/* Expandable Round Details */}
                    {expanded && (
                      <div className="p-4 md:p-5 space-y-5">
                        {/* Progress Bar */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            <span>
                              Step Progression (Level {round.current_step} of{' '}
                              {round.total_steps || round.stages.length})
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-500',
                                round.status === 'REJECTED'
                                  ? 'bg-rose-500'
                                  : round.status === 'APPROVED'
                                  ? 'bg-emerald-500'
                                  : round.status === 'CANCELLED'
                                  ? 'bg-slate-400'
                                  : 'bg-blue-600'
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Step-by-Step Approver Stage Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {round.stages.map((stage, sIdx) => {
                            const stMeta = getStepBadgeMeta(stage.status);
                            const StIcon = stMeta.icon;
                            const initials = (stage.user_name || 'A')
                              .split(' ')
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((part) => part[0]?.toUpperCase())
                              .join('');

                            return (
                              <div
                                key={`${round.id}-${stage.step_number}-${sIdx}`}
                                className={cn(
                                  'rounded-xl border bg-slate-50/40 dark:bg-slate-950/30 p-4 flex flex-col justify-between gap-3',
                                  stMeta.cardBorder
                                )}
                              >
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                      Level {stage.step_number}
                                    </span>
                                    <span
                                      className={cn(
                                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                                        stMeta.badgeClass
                                      )}
                                    >
                                      <StIcon className="h-3 w-3" />
                                      {stMeta.label}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={cn(
                                        'h-8 w-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0',
                                        stMeta.avatarClass
                                      )}
                                    >
                                      {initials || 'AP'}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                                        {stage.user_name}
                                      </p>
                                      <p className="text-[11px] text-slate-400 truncate">
                                        {stage.user_email || stage.role_or_title}
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                {/* Approver Comments Callout */}
                                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-2.5 space-y-1">
                                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase">
                                    <span className="flex items-center gap-1">
                                      <MessageSquare className="h-3 w-3" /> Approver Comment
                                    </span>
                                    {stage.actioned_at && (
                                      <span className="font-normal normal-case">
                                        {formatDateTime(stage.actioned_at)}
                                      </span>
                                    )}
                                  </div>
                                  {stage.comments ? (
                                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 italic">
                                      "{stage.comments}"
                                    </p>
                                  ) : (
                                    <p className="text-[11px] text-slate-400">
                                      {stage.actioned_at
                                        ? `${stage.action === 'REJECTED' ? 'Rejected' : 'Approved'} with no additional comments.`
                                        : stage.status === 'CURRENT'
                                        ? 'Awaiting reviewer action...'
                                        : 'Pending previous steps'}
                                    </p>
                                  )}
                                  {stage.actioned_by && (
                                    <p className="text-[10px] text-slate-400">
                                      Actioned by <strong className="text-slate-600 dark:text-slate-300">{stage.actioned_by}</strong>
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Inline Decision Box for Current Step Approver */}
                        {round.status === 'PENDING' && round.can_approve && (
                          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-extrabold text-blue-900 dark:text-blue-200 uppercase tracking-wider">
                              <UserCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                              Your Action Required — Level {round.current_step}
                            </div>
                            <Textarea
                              value={decisionComments[round.id] || ''}
                              onChange={(e) =>
                                setDecisionComments((prev) => ({
                                  ...prev,
                                  [round.id]: e.target.value,
                                }))
                              }
                              placeholder="Enter approval remarks or rejection reason..."
                              rows={2}
                              className="text-xs rounded-lg bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-900/60"
                            />
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={submittingDecisionId === round.id}
                                onClick={() => handleDecision(round.id, 'REJECTED')}
                                className="rounded-full border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40 text-xs font-bold gap-1.5 px-4 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </Button>
                              <Button
                                size="sm"
                                disabled={submittingDecisionId === round.id}
                                onClick={() => handleDecision(round.id, 'APPROVED')}
                                className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 px-5 cursor-pointer"
                              >
                                {submittingDecisionId === round.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" />
                                )}
                                Approve Level {round.current_step}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Approver Comments Feed & Active Rules */}
        <div className="space-y-5">
          {/* Approver Comments Timeline */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" />
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  Approver Comments Log
                </h4>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {commentsFeed.length}
              </span>
            </div>

            {commentsFeed.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No approver decisions or comments logged yet.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {commentsFeed.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200 truncate">
                        {entry.approver_name}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-extrabold',
                          entry.action === 'REJECTED'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        )}
                      >
                        {entry.action}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                      <span className="font-bold text-slate-600 dark:text-slate-300">
                        Round #{entry.round_number}
                      </span>
                      <span>•</span>
                      <span>{entry.round_label}</span>
                      <span>•</span>
                      <span>Level {entry.step_number}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {entry.comments ? `"${entry.comments}"` : 'No remarks provided.'}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatDateTime(entry.actioned_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Configured Workflow Rules for this Form */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 md:p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Configured Approval Rules
              </h4>
            </div>

            {configuredWorkflows.length === 0 ? (
              <p className="text-xs text-slate-400">
                No active workflow rules currently enabled; showing historical records.
              </p>
            ) : (
              <div className="space-y-2.5">
                {configuredWorkflows.map((wf) => {
                  const trig = getTriggerMeta(wf.trigger_type);
                  return (
                    <div
                      key={wf.id}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {wf.workflow_name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded text-[10px] font-bold border',
                                trig.pillClass
                              )}
                            >
                              {trig.label}
                            </span>
                            {wf.is_matching && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                Active for Record
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {wf.levels.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {wf.levels.map((lvl, lIdx) => (
                            <span
                              key={`${wf.id}-${lvl.step_number}-${lIdx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                            >
                              L{lvl.step_number}: {lvl.user_name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

