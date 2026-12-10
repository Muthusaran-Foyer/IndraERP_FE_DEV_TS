import { useState, useMemo } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  Eye,
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Calendar,
  Layers,
  FileText,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  Loader2,
  Send,
  Check,
  Store,
  Scale,
  Boxes,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { approvalService, ApiApprovalRequest, ApprovalStageItem } from '@/services/approvals/approvalService';
import { useApprovalStore } from '@/store/useApprovalStore';
import { queryClient } from '@/lib/queryClient';

export default function DocumentApprovalsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const authUser = useAuthStore((state) => state.user);

  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [comments, setComments] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch real approval request details
  const {
    data: approvalData,
    isLoading,
    isError,
    refetch,
  } = useQuery<ApiApprovalRequest>({
    queryKey: ['approvalRequestDetail', id],
    queryFn: () => approvalService.getApprovalRequestById(id || '1'),
    enabled: !!id,
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Extract metadata
  const docDetails = approvalData?.target_object_details || {};
  const candidateCode =
    docDetails.auto_code ||
    docDetails.document_code ||
    docDetails.gi_code ||
    docDetails.d_code ||
    docDetails.sh_code ||
    docDetails.otmi_code ||
    docDetails.po_code ||
    docDetails.q_code ||
    docDetails.e_code ||
    docDetails.yep_code ||
    docDetails.it_code ||
    docDetails.so_code ||
    docDetails.offer_code ||
    docDetails.otoi_code ||
    docDetails.dn_code ||
    docDetails.reconciliation_no ||
    docDetails.adjustment_no ||
    docDetails.document_no ||
    docDetails.reference_no ||
    docDetails.code ||
    '';

  const isInternalString = typeof candidateCode === 'string' && (
    candidateCode.toLowerCase().includes('object (') ||
    (candidateCode.includes('#') && (
      candidateCode.toLowerCase().includes('header') ||
      candidateCode.toLowerCase().includes('store') ||
      candidateCode.toLowerCase().includes('trading') ||
      candidateCode.toLowerCase().includes('quotation') ||
      candidateCode.toLowerCase().includes('schedule')
    ))
  );

  const rawCode = candidateCode ? String(candidateCode).split('_DEL_')[0].trim() : '';
  const documentNo = (!isInternalString && rawCode) ? rawCode : `DOC-${id}`;

  const workflowName =
    approvalData?.workflow?.workflow_name ||
    approvalData?.workflow_name ||
    (approvalData?.document_type ? `${approvalData.document_type} Approval` : 'Document Approval');

  const isReconciliation = Boolean(
    docDetails.is_reconciliation ||
    approvalData?.document_type?.toLowerCase().includes('reconciliation') ||
    workflowName.toLowerCase().includes('reconciliation') ||
    docDetails.reconciliation_type ||
    docDetails.reconciliation_no
  );

  const isStockAdjustment = Boolean(
    docDetails.is_stock_adjustment ||
    approvalData?.document_type?.toLowerCase().includes('adjustment') ||
    workflowName.toLowerCase().includes('adjustment') ||
    docDetails.adjustment_type ||
    docDetails.adjustment_no
  );

  const createdBy =
    docDetails.created_by ||
    approvalData?.created_by_name ||
    approvalData?.user_name ||
    approvalData?.initiated_by_name ||
    'Admin';

  const overallStatus = String(approvalData?.status || 'PENDING').toUpperCase();
  const currentStep = approvalData?.current_step || 1;
  const stages: ApprovalStageItem[] = approvalData?.stages || [];
  const totalStages = approvalData?.total_steps || stages.length || 1;

  // Determine designated approver for current level and whether the logged-in user can approve
  const currentStage = stages.find((s) => s.step_number === currentStep);
  const currentStepApproverName =
    approvalData?.current_step_approvers?.[0]?.display_name ||
    approvalData?.current_step_approvers?.[0]?.username ||
    currentStage?.user_name ||
    `Level ${currentStep} Approver`;

  const canApprove = Boolean(
    approvalData?.can_approve ??
    (authUser?.id &&
      stages.some(
        (s) =>
          s.step_number === currentStep &&
          String(s.user_id) === String(authUser.id) &&
          s.status === 'CURRENT'
      ))
  );

  // Compute progress: how many stages are completed
  const completedStagesCount = useMemo(() => {
    return stages.filter((s) => s.status === 'APPROVED').length;
  }, [stages]);

  const progressPercentage = Math.round((completedStagesCount / Math.max(totalStages, 1)) * 100);

  // Format date helper
  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    if (!decision) {
      toast.error('Please select whether to Approve or Reject this request');
      return;
    }

    if (decision === 'REJECTED' && !comments.trim()) {
      toast.error('Please provide comments or reason for rejection');
      return;
    }

    try {
      setIsSubmitting(true);
      await approvalService.submitApprovalDecision(id, {
        action: decision,
        comments: comments.trim(),
        auto_code: documentNo,
        associated_request_ids: (approvalData as any)?.associated_request_ids || [],
      });

      toast.success(
        decision === 'APPROVED'
          ? 'Approval submitted successfully!'
          : 'Request marked as rejected.'
      );

      // Clear cached list so list page cannot show stale cache and triggers fresh API call
      queryClient.removeQueries({ queryKey: ['approvalRequestsList'] });
      queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['approvalRequestDetail', id] });
      useApprovalStore.getState().fetchPendingCount();
      setDecision(null);
      setComments('');
      navigate('/approvals');
    } catch (err: any) {
      const errMsg = err?.response?.data?.Error || err?.response?.data?.message || err?.message || 'Failed to submit decision';
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-[1400px] mx-auto py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading document approval details...</p>
      </div>
    );
  }

  if (isError || !approvalData) {
    return (
      <div className="max-w-[1400px] mx-auto py-20 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Approval Record Not Found</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          The requested approval workflow record could not be loaded or may have been deleted.
        </p>
        <Button onClick={() => navigate('/approvals')} variant="outline" className="rounded-xl">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Approvals
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1500px] mx-auto space-y-4 sm:space-y-6 px-3 sm:px-6 pb-16 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/approvals" className="dark:text-slate-400">Approvals</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-200">{documentNo}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Main Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 md:p-8 shadow-xs space-y-5 sm:space-y-8">
        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Document Approvals
              </h1>
              <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                {documentNo}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              Approvers shall use this form to track multi-stage progress and submit approval decisions.
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0">
            <Button
              onClick={() => navigate(`/approvals/verification-details/${id}`)}
              className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white rounded-xl sm:rounded-full px-5 py-2.5 text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
            >
              <Eye className="w-4 h-4" /> View Details
            </Button>
          </div>
        </div>

        {/* Section 1: Document Metadata Overview Card */}
        <div className="bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Document No */}
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              DOCUMENT NO
            </span>
            <p className="text-sm font-black text-slate-900 dark:text-white font-mono break-all">
              {documentNo}
            </p>
          </div>

          {/* Workflow Name */}
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              WORKFLOW NAME
            </span>
            <p className="text-sm font-extrabold text-slate-900 dark:text-white break-words">
              {workflowName}
            </p>
          </div>

          {/* Initiated By */}
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              INITIATED BY USER
            </span>
            <p className="text-sm font-extrabold text-slate-900 dark:text-white break-words">
              {createdBy}
            </p>
          </div>

          {/* Verification Status */}
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              VERIFICATION STATUS
            </span>
            <div className="pt-0.5">
              {overallStatus === 'APPROVED' ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" /> APPROVED
                </span>
              ) : overallStatus === 'REJECTED' ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800">
                  <XCircle className="w-3.5 h-3.5" /> REJECTED
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                  <Clock className="w-3.5 h-3.5 animate-pulse" /> PENDING REVIEW
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Store Reconciliation Quick Banner */}
        {isReconciliation && (
          <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <Scale className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                    Store Reconciliation: {docDetails.store?.name || 'Store Audit'}
                    {docDetails.store?.code && (
                      <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-100/70 dark:bg-amber-950 px-2 py-0.5 rounded">
                        {docDetails.store.code}
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Type: <strong>{docDetails.reconciliation_type || 'Monthly Cycle Count'}</strong>
                    {docDetails.total_variance_qty !== undefined && ` • Net Variance Qty: ${docDetails.total_variance_qty} units`}
                    {docDetails.total_variance_value !== undefined && ` • Variance Value: ₹${Number(docDetails.total_variance_value || 0).toLocaleString()}`}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => navigate(`/approvals/verification-details/${id}`)}
                variant="outline"
                size="sm"
                className="w-full sm:w-auto rounded-xl sm:rounded-full text-xs font-bold text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 bg-amber-50/50 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer justify-center shrink-0 gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> Inspect Audit Items ({docDetails.total_items || docDetails.items?.length || 0})
              </Button>
            </div>
          </div>
        )}

        {/* Stock Adjustment Quick Banner */}
        {isStockAdjustment && (
          <div className="bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-900/60 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <Boxes className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                    Stock Adjustment: {docDetails.store?.name || 'Store Adjustment'}
                    {docDetails.store?.code && (
                      <span className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400 bg-purple-100/70 dark:bg-purple-950 px-2 py-0.5 rounded">
                        {docDetails.store.code}
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Type: <strong>{docDetails.adjustment_type || 'Adjustment'}</strong> • Dept: <strong>{docDetails.department || 'Stores'}</strong>
                    {docDetails.total_adjustment_value !== undefined && ` • Value: ₹${Number(docDetails.total_adjustment_value || 0).toLocaleString()}`}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => navigate(`/approvals/verification-details/${id}`)}
                variant="outline"
                size="sm"
                className="w-full sm:w-auto rounded-xl sm:rounded-full text-xs font-bold text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800 bg-purple-50/50 hover:bg-purple-100 dark:hover:bg-purple-900/40 cursor-pointer justify-center shrink-0 gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" /> Inspect Adjusted Items ({docDetails.total_items || docDetails.items?.length || 0})
              </Button>
            </div>
          </div>
        )}

        {/* Section 2: Progress & Stage Counter Banner */}
        <div className="bg-white dark:bg-slate-950 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Workflow Levels & Stage Progress
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                {overallStatus === 'APPROVED'
                  ? `All ${totalStages} levels completed and approved.`
                  : overallStatus === 'REJECTED'
                    ? `Workflow halted at Level ${currentStep} due to rejection.`
                    : `Currently at Level ${currentStep} of ${totalStages} total levels.`}
              </p>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Done: <strong className="text-emerald-600 dark:text-emerald-400 font-black">{completedStagesCount}</strong> / {totalStages} Levels
              </span>
              <span className="text-xs font-bold text-slate-500">
                {progressPercentage}% Completed
              </span>
            </div>
          </div>

          {/* Clean Progress Line */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${overallStatus === 'REJECTED'
                ? 'bg-rose-500'
                : overallStatus === 'APPROVED'
                  ? 'bg-emerald-500'
                  : 'bg-blue-600'
                }`}
              style={{ width: `${Math.max(progressPercentage, overallStatus === 'PENDING' ? 15 : 0)}%` }}
            />
          </div>
        </div>

        {/* Section 3: Clean Multi-Level Stage Cards & Comments */}
        <div className="space-y-4 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              APPROVAL SEQUENCE WORKFLOW ({stages.length} {stages.length === 1 ? 'LEVEL' : 'LEVELS'})
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              Applied on {formatDate(approvalData.created_at)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {stages.map((stage, idx) => {
              const isCurrent = stage.status === 'CURRENT';
              const isApproved = stage.status === 'APPROVED';
              const isRejected = stage.status === 'REJECTED';
              const isUpcoming = stage.status === 'UPCOMING';

              return (
                <div
                  key={stage.step_number || idx}
                  className={`relative rounded-xl sm:rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between ${isCurrent
                    ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-300 dark:border-blue-700/60 shadow-md ring-2 ring-blue-500/20'
                    : isApproved
                      ? 'bg-emerald-50/20 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                      : isRejected
                        ? 'bg-rose-50/20 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60'
                        : 'bg-slate-50/30 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 opacity-80'
                    }`}
                >
                  <div className="space-y-3">
                    {/* Header: Step Number & Status Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        Level {stage.step_number}
                      </span>

                      {isApproved && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" /> APPROVED
                        </span>
                      )}
                      {isRejected && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800">
                          <XCircle className="w-3.5 h-3.5" /> REJECTED
                        </span>
                      )}
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 animate-pulse">
                          <Clock className="w-3.5 h-3.5" /> CURRENT STAGE
                        </span>
                      )}
                      {isUpcoming && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          UPCOMING
                        </span>
                      )}
                    </div>

                    {/* Approver Details */}
                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {stage.role_or_title || 'DESIGNATED APPROVER'}
                      </div>
                      <p className="text-base font-black text-slate-900 dark:text-white mt-0.5 break-words">
                        {stage.user_name || 'Approver'}
                      </p>
                      {stage.user_email && (
                        <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                          {stage.user_email}
                        </p>
                      )}
                    </div>

                    {/* Timestamp & Actioned By */}
                    {stage.actioned_at && (
                      <div className="space-y-0.5 pt-1">
                        {stage.actioned_by && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-semibold truncate">
                            <User className="w-3 h-3 text-slate-400 shrink-0" />
                            Actioned By: {stage.actioned_by}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 font-medium truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          Actioned: {formatDate(stage.actioned_at)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Comments Section */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      Approver Comments:
                    </div>
                    {stage.comments ? (
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 italic font-medium leading-relaxed break-words">
                        "{stage.comments}"
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        {isApproved ? 'Approved without comments.' : isRejected ? 'Rejected without comments.' : 'No comments submitted yet.'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <hr className="border-slate-100 dark:border-slate-800" />

        {/* Section 4: Active Decision Form or Restricted Notice */}
        {overallStatus === 'PENDING' ? (
          canApprove ? (
            <form onSubmit={handleDecisionSubmit} className="space-y-5 sm:space-y-6 bg-slate-50/50 dark:bg-slate-950/40 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-slate-200/70 dark:border-slate-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    Submit Verification Decision (Level {currentStep})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    You are the designated Level {currentStep} approver for this request. Please review and submit your decision.
                  </p>
                </div>
                <span className="self-start sm:self-auto text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80 shrink-0">
                  Authorized Approver
                </span>
              </div>

              {/* Decision Radio Buttons */}
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  APPROVE VERIFICATION <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 pt-1">
                  <label
                    className={`flex items-center gap-2.5 px-4 py-3 sm:py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${decision === 'APPROVED'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-800 dark:text-emerald-300 shadow-xs ring-2 ring-emerald-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    <input
                      type="radio"
                      name="approvalDecision"
                      value="APPROVED"
                      checked={decision === 'APPROVED'}
                      onChange={() => setDecision('APPROVED')}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                    />
                    <span>Yes (Approve)</span>
                  </label>

                  <label
                    className={`flex items-center gap-2.5 px-4 py-3 sm:py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${decision === 'REJECTED'
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-800 dark:text-rose-300 shadow-xs ring-2 ring-rose-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    <input
                      type="radio"
                      name="approvalDecision"
                      value="REJECTED"
                      checked={decision === 'REJECTED'}
                      onChange={() => setDecision('REJECTED')}
                      className="w-4 h-4 text-rose-600 focus:ring-rose-500 cursor-pointer shrink-0"
                    />
                    <span>No (Reject)</span>
                  </label>
                </div>
              </div>

              {/* Comments Input */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  ENTER YOUR COMMENTS {decision === 'REJECTED' && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder={decision === 'REJECTED' ? 'Please specify reason for rejection (required)...' : 'Enter your approval comments or notes here (optional)...'}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 resize-none transition-all shadow-2xs"
                />
              </div>

              {/* Form Footer Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/approvals')}
                  className="w-full sm:w-auto rounded-xl sm:rounded-full px-6 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Close
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting || !decision}
                  className={`w-full sm:w-auto text-white rounded-xl sm:rounded-full px-7 py-2.5 text-xs font-bold shadow-md cursor-pointer transition-all flex items-center justify-center gap-2 ${decision === 'REJECTED'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Submit Decision
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : (
            /* Restricted Notice when user is NOT the designated approver for the current level */
            <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 rounded-xl sm:rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      Awaiting Level {currentStep} Approval
                    </h4>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60">
                      Restricted Access
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                    This document is currently pending approval by{' '}
                    <strong className="text-slate-900 dark:text-white font-bold">{currentStepApproverName}</strong>{' '}
                    (Level {currentStep} Approver). Only the designated Level {currentStep} approver is authorized to approve or reject this request at this stage.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-500 font-medium pt-1">
                    You are viewing this record in read-only mode.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/approvals')}
                className="w-full sm:w-auto rounded-xl sm:rounded-full px-5 text-xs font-bold shrink-0 self-stretch sm:self-auto justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Approvals
              </Button>
            </div>
          )
        ) : (
          /* Completed Banner */
          <div className="p-4 sm:p-6 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              {overallStatus === 'APPROVED' ? (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 shrink-0">
                  <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              ) : (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-rose-100 dark:bg-rose-950 flex items-center justify-center text-rose-600 shrink-0">
                  <XCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              )}
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  This Approval Request is {overallStatus}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  No further actions are required. All decisions and stages are recorded in the history audit log.
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={() => {
                queryClient.removeQueries({ queryKey: ['approvalRequestsList'] });
                queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'], refetchType: 'all' });
                navigate('/approvals');
              }}
              className="w-full sm:w-auto rounded-xl sm:rounded-full px-6 text-xs font-bold self-stretch sm:self-auto justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Return to Approvals
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
