import { toast } from 'sonner';

export type ApprovalStatusDisplay =
  | 'Pending'
  | 'Approval'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled'
  | 'Auto Approved'
  | 'Autoapproval'
  | 'Auto Approval'
  | 'Default Approve';

const AUTO_OR_DEFAULT_APPROVAL_RE = /^(AUTO[\s_-]*APPROV|DEFAULT[\s_-]*APPROV)/i;

/** Formats raw API status text for Agency UI, normalizing Default Approve / Auto Approval variants to "Auto Approved". */
export const formatAgencyStatusLabel = (status: unknown): string => {
  const raw = String(status ?? '').trim();
  if (!raw) return raw;
  if (AUTO_OR_DEFAULT_APPROVAL_RE.test(raw)) return 'Auto Approved';
  return raw;
};

/** Checks whether an Agency status string represents an auto-approved state. */
export const isAgencyAutoApprovedStatus = (status: string | undefined | null): boolean => {
  if (!status) return false;
  const s = status.trim().toLowerCase();
  return (
    s === 'auto approved' ||
    s === 'auto approval' ||
    s === 'autoapproval' ||
    s === 'default approve' ||
    s === 'default approval'
  );
};

/** Checks whether an Agency status string represents an approved or auto-approved state. */
export const isAgencyApprovedStatus = (status: string | undefined | null): boolean => {
  if (!status) return false;
  return status.trim().toLowerCase() === 'approved' || isAgencyAutoApprovedStatus(status);
};

export interface AgencyActionPermissions {
  isPending: boolean;
  isApproved: boolean;
  isAutoApproved: boolean;
  isExplicitApproved: boolean;
  isCancelled: boolean;
  isRejected: boolean;
  isEditDisabled: boolean;
  canCancel: boolean;
  canCreateNext: boolean;
}

/**
 * Derives row/detail action permissions for Agency workflow forms:
 * - Auto Approved: no edit/next-stage restrictions and no cancel button
 * - Pending: edit and next stage disabled; cancel enabled
 * - Approved (manual): edit disabled; cancel and next stage enabled
 * - Cancelled / Rejected: edit enabled; cancel and next stage disabled
 */
export const getAgencyActionPermissions = (
  status: string | undefined | null,
  extraEditDisabled: boolean = false
): AgencyActionPermissions => {
  const normalized = String(status || '').trim().toLowerCase();
  const isPending = normalized === 'pending';
  const isAutoApproved = isAgencyAutoApprovedStatus(status);
  const isApproved = isAgencyApprovedStatus(status);
  const isExplicitApproved = isApproved && !isAutoApproved;
  const isCancelled = normalized === 'cancelled' || normalized === 'cancel';
  const isRejected = normalized === 'rejected' || normalized === 'reject';

  return {
    isPending,
    isApproved,
    isAutoApproved,
    isExplicitApproved,
    isCancelled,
    isRejected,
    isEditDisabled: isPending || isExplicitApproved || extraEditDisabled,
    canCancel: isPending || isExplicitApproved,
    canCreateNext: isApproved,
  };
};

const extractApprovalFields = (item: any) => {
  const target =
    item?.raw ||
    item?.rawItem ||
    item?.item ||
    item?.data ||
    item?._rawData ||
    item?._rawItem ||
    (item?.q_code || item?.qh_code
      ? item
      : item?.TblQuotationheaderinQuotationdetails?.[0]?.qd_pid || item) ||
    {};

  const isDeleted = Boolean(target.deleted || item?.deleted);

  const rawStatus =
    target.approvalstatus ??
    target.approvalStatus ??
    target.approval_status ??
    target.e_approvalstatus ??
    target.e_approval_status ??
    target.eh_approvalstatus ??
    target.eh_approval_status ??
    target.qh_approvalstatus ??
    target.qh_approval_status ??
    target.q_approvalstatus ??
    target.sh_approvalstatus ??
    target.dn_approvalstatus ??
    target.scn_approvalstatus ??
    target.so_approvalstatus ??
    target.s_approvalstatus ??
    target.seh_approvalstatus ??
    target.seh_approval_status ??
    target.spo_approvalstatus ??
    target.pl_approvalstatus ??
    target.d_approvalstatus ??
    target.dh_approvalstatus ??
    target.gi_approvalstatus ??
    target.gih_approvalstatus ??
    target.it_approvalstatus ??
    target.inv_approvalstatus ??
    target.ip_approvalstatus ??
    target.yep_approvalstatus ??
    item?.approvalstatus ??
    item?.approvalStatus ??
    item?.approval_status ??
    item?.e_approvalstatus ??
    item?.e_approval_status ??
    target.status ??
    item?.status;

  const flowVal =
    target.approvalflow ??
    target.approval_flow ??
    target.e_approvalflow ??
    target.e_approval_flow ??
    target.eh_approvalflow ??
    target.eh_approval_flow ??
    target.qh_approvalflow ??
    target.qh_approval_flow ??
    target.q_approvalflow ??
    target.sh_approvalflow ??
    target.dn_approvalflow ??
    target.scn_approvalflow ??
    target.so_approvalflow ??
    target.s_approvalflow ??
    target.seh_approvalflow ??
    target.seh_approval_flow ??
    target.spo_approvalflow ??
    target.pl_approvalflow ??
    target.d_approvalflow ??
    target.dh_approvalflow ??
    target.gi_approvalflow ??
    target.gih_approvalflow ??
    target.it_approvalflow ??
    target.inv_approvalflow ??
    target.ip_approvalflow ??
    target.yep_approvalflow ??
    item?.approvalflow ??
    item?.approval_flow ??
    item?.e_approvalflow ??
    item?.e_approval_flow;

  const numStatus =
    target.q_approved_status ??
    target.qh_approved_status ??
    target.approved_status ??
    target.s_status;

  const isFlowTrue =
    flowVal === true || flowVal === 'true' || flowVal === 1 || flowVal === '1';

  return { target, rawStatus, flowVal, numStatus, isDeleted, isFlowTrue };
};

/**
 * Universal approval status resolver across store and agency menus:
 * - When approvalflow is null, false, 0, or undefined -> returns "Auto Approved"
 * - When approvalflow is true -> returns the status from choices: PENDING, APPROVED, REJECTED, CANCELLED
 */
export const resolveApprovalStatus = (item: any): ApprovalStatusDisplay => {
  if (!item) return 'Auto Approved';

  const { rawStatus, numStatus, isDeleted, isFlowTrue } = extractApprovalFields(item);

  if (isDeleted) return 'Cancelled';

  // 1. If approvalflow is null or false (or 0 / undefined) -> "Auto Approved"
  if (!isFlowTrue) {
    return 'Auto Approved';
  }

  // 2. If approvalflow is true -> evaluate approvalstatus
  if (typeof rawStatus === 'string' && rawStatus.trim()) {
    const s = rawStatus.toUpperCase().trim();
    if (AUTO_OR_DEFAULT_APPROVAL_RE.test(s)) return 'Auto Approved';
    if (s === 'APPROVAL' || s === 'APPROVED' || s.includes('APPROV')) return 'Approved';
    if (s === 'REJECTED' || s.includes('REJECT')) return 'Rejected';
    if (s.includes('CANCEL')) return 'Cancelled';
    if (s === 'PENDING' || s.includes('PEND')) return 'Pending';
    return s as ApprovalStatusDisplay;
  }

  // Numerical status check (e.g. 1 = Approved, 2 = Rejected, 3 = Cancelled)
  if (numStatus !== undefined && numStatus !== null && numStatus !== '') {
    const num = Number(numStatus);
    if (num === 1) return 'Approved';
    if (num === 2) return 'Rejected';
    if (num === 3) return 'Cancelled';
  }

  return 'Pending';
};

/**
 * Agency-specific approval status resolver: preserves "Auto Approved" for explicit
 * Default Approve / Auto Approval statuses while delegating standard statuses cleanly.
 */
export const resolveAgencyApprovalStatus = (item: any): ApprovalStatusDisplay => {
  if (!item) return 'Pending';
  const { rawStatus } = extractApprovalFields(item);
  if (typeof rawStatus === 'string' && AUTO_OR_DEFAULT_APPROVAL_RE.test(rawStatus.trim())) {
    return 'Auto Approved';
  }
  return resolveApprovalStatus(item);
};

/**
 * Agency Customer Offer approval resolver: treats approvalflow === false (when not Rejected/Cancelled)
 * and Default Approve / Auto Approval statuses as "Auto Approved".
 */
export const resolveAgencyCustomerOfferStatus = (
  item: any
): 'Auto Approved' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled' => {
  if (!item) return 'Pending';
  const { rawStatus, flowVal, numStatus, isDeleted } = extractApprovalFields(item);

  if (isDeleted) return 'Cancelled';

  if (typeof rawStatus === 'string' && rawStatus.trim()) {
    const s = rawStatus.toUpperCase().trim();
    if (s.includes('CANCEL')) return 'Cancelled';
    if (s === 'REJECTED' || s.includes('REJECT')) return 'Rejected';
    if (AUTO_OR_DEFAULT_APPROVAL_RE.test(s)) return 'Auto Approved';
  }
  if (numStatus !== undefined && numStatus !== null && numStatus !== '') {
    const num = Number(numStatus);
    if (num === 2) return 'Rejected';
    if (num === 3) return 'Cancelled';
  }

  if (flowVal === false || flowVal === 'false' || flowVal === 0 || flowVal === '0') {
    return 'Auto Approved';
  }

  if (typeof rawStatus === 'string' && rawStatus.trim()) {
    const s = rawStatus.toUpperCase().trim();
    if (s === 'APPROVED' || s.includes('APPROV')) return 'Approved';
    if (s === 'PENDING' || s.includes('PEND')) return 'Pending';
  }
  if (numStatus !== undefined && numStatus !== null && numStatus !== '') {
    if (Number(numStatus) === 1) return 'Approved';
  }

  return 'Pending';
};

export const approvalStatusBadgeStyles: Record<string, string> = {
  'Auto Approved': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'auto approved': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'AUTO APPROVED': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'Approval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'approval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'APPROVAL': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'Approved': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'approved': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'APPROVED': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'Pending': "bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300",
  'pending': "bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300",
  'PENDING': "bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300",
  'Rejected': "bg-rose-100 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300",
  'rejected': "bg-rose-100 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300",
  'REJECTED': "bg-rose-100 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300",
  'Cancelled': "bg-slate-100 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300",
  'cancelled': "bg-slate-100 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300",
  'CANCELLED': "bg-slate-100 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300",
  'Autoapproval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'autoapproval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'AUTOAPPROVAL': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'Auto Approval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'auto approval': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'Default Approve': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
  'default approve': "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300",
};

export const getApprovalStampStyle = (status: string): string => {
  switch (status?.toLowerCase()) {
    case 'approval':
    case 'approved':
    case 'auto approved':
    case 'auto approval':
    case 'autoapproval':
    case 'default approve':
      return 'border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-10deg]';
    case 'pending':
      return 'border-amber-500/80 text-amber-600 bg-amber-50/50 dark:bg-amber-950/20 rotate-[-6deg]';
    case 'rejected':
      return 'border-rose-500/80 text-rose-600 bg-rose-50/50 dark:bg-rose-950/20 rotate-[-12deg]';
    case 'cancelled':
      return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
    default:
      return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
  }
};

export const APPROVAL_STATUS_FILTER_OPTIONS = [
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'PENDING', value: 'PENDING' },
  { label: 'CANCELLED', value: 'CANCELLED' },
  { label: 'REJECTED', value: 'REJECTED' },
  { label: 'APPROVED', value: 'APPROVED' },
] as const;

export const approvalFilterOptions = [
  { label: 'All Statuses', value: 'all' },
  ...APPROVAL_STATUS_FILTER_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
];

/** Returns true when ``val`` targets the Auto Approved (``approvalflow = false``) bucket. */
export const isAutoApprovedFilterValue = (val?: string | null): boolean => {
  if (!val) return false;
  const norm = String(val).toUpperCase().trim().replace(/_/g, ' ');
  return (
    norm === 'AUTO APPROVED' ||
    norm === 'AUTO APPROVAL' ||
    norm === 'AUTOAPPROVED' ||
    norm === 'DEFAULT APPROVE' ||
    norm === 'DEFAULT APPROVAL'
  );
};

/** Normalizes an Advanced Filter approval status selection (returns ``undefined`` for empty / ``"all"``). */
export const normalizeApprovalStatusFilterParam = (val?: string | null): string | undefined => {
  if (!val) return undefined;
  const trimmed = String(val).trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') return undefined;
  return trimmed;
};

/** Client-side matcher mirroring BE rules: Auto Approved => approvalflow === false/null; others => approvalstatus. */
export const matchesApprovalStatusFilter = (item: any, targetVal?: string | null): boolean => {
  const target = normalizeApprovalStatusFilterParam(targetVal);
  if (!target) return true;
  if (isAutoApprovedFilterValue(target)) {
    const flow = item?.approvalflow ?? item?.raw?.approvalflow ?? item?.rawItem?.approvalflow ?? item?._rawData?.approvalflow;
    return flow === false || flow === 0 || flow === 'false' || flow === '0' || flow === null || flow === undefined;
  }
  const targetUpper = target.toUpperCase();
  const rawStatus =
    item?.approvalstatus ??
    item?.approval_status ??
    item?.raw?.approvalstatus ??
    item?.rawItem?.approvalstatus ??
    item?._rawData?.approvalstatus ??
    '';
  if (String(rawStatus).toUpperCase().trim() === targetUpper) return true;
  const resolved = String(resolveTradingApprovalStatus(item) || '').toUpperCase().trim();
  return resolved === targetUpper;
};

/**
 * Universal approval status resolver across Trading modules:
 * - If approvalflow is null, false, 0, or undefined -> "Auto Approved"
 * - If approvalflow is true -> approvalstatus (e.g., PENDING, APPROVED, REJECTED, CANCELLED)
 */
export const resolveTradingApprovalStatus = (item: any): string => {
  if (!item) return 'Auto Approved';
  const target = item.data || item.rawItem || item.raw || item._rawData || item._rawItem || item;
  if (target.deleted || item.deleted) return 'CANCELLED';

  const flowVal =
    target.approvalflow ??
    target.approval_flow ??
    target.qh_approvalflow ??
    target.so_approvalflow ??
    target.sh_approvalflow ??
    target.dn_approvalflow ??
    target.pl_approvalflow ??
    target.spo_approvalflow ??
    target.e_approvalflow ??
    item.approvalflow ??
    item.approval_flow;

  if (flowVal === null || flowVal === false || flowVal === 'false' || flowVal === 0 || flowVal === '0' || flowVal === undefined) {
    return 'Auto Approved';
  }

  const rawStatus =
    target.approvalstatus ??
    target.approvalStatus ??
    target.approval_status ??
    target.qh_approvalstatus ??
    target.so_approvalstatus ??
    target.sh_approvalstatus ??
    target.dn_approvalstatus ??
    target.pl_approvalstatus ??
    target.spo_approvalstatus ??
    target.e_approvalstatus ??
    item.approvalstatus ??
    item.approval_status;

  if (typeof rawStatus === 'string' && rawStatus.trim()) {
    const s = rawStatus.toUpperCase().trim();
    if (s === 'APPROVED' || s.includes('APPROV')) {
      if (s.includes('AUTO')) return 'Auto Approved';
      return 'APPROVED';
    }
    if (s === 'REJECTED' || s.includes('REJECT')) return 'REJECTED';
    if (s.includes('CANCEL')) return 'CANCELLED';
    if (s === 'PENDING' || s.includes('PEND')) return 'PENDING';
    return s;
  }
  return 'PENDING';
};

export interface ApprovalFlowState {
  isApprovalFlow: boolean;
  approvalStatus: string;
  isApproved: boolean;
  isPending: boolean;
  isRejected: boolean;
  isCancelled: boolean;
  isEditAllowed: boolean;
  canCancel: boolean;
}

export type TradingApprovalFlowState = ApprovalFlowState;
export type StoreApprovalFlowState = ApprovalFlowState;

/**
 * Evaluates full approval workflow state for Trading module list pages:
 * 1. approvalflow: true
 *    - canCancel: true when status is not CANCELLED or REJECTED
 *    - isEditAllowed: true when CANCELLED or REJECTED or null status (other actions disabled)
 * 2. approvalflow: false
 *    - status: "Auto Approved"
 *    - isEditAllowed: true
 *    - canCancel: false
 */
export const getApprovalFlowState = (item: any): ApprovalFlowState => {
  if (!item) {
    return {
      isApprovalFlow: false,
      approvalStatus: 'Auto Approved',
      isApproved: true,
      isPending: false,
      isRejected: false,
      isCancelled: false,
      isEditAllowed: true,
      canCancel: false,
    };
  }

  const { target, rawStatus: extractedRawStatus, isDeleted, isFlowTrue } = extractApprovalFields(item);

  // 2. When approvalflow: false:
  if (!isFlowTrue) {
    return {
      isApprovalFlow: false,
      approvalStatus: 'Auto Approved',
      isApproved: true,
      isPending: false,
      isRejected: false,
      isCancelled: false,
      isEditAllowed: true,
      canCancel: false,
    };
  }

  // 1. When approvalflow: true:
  const rawStatus = String(extractedRawStatus || '').toUpperCase().trim();
  const isCancelled = isDeleted || rawStatus === 'CANCELLED' || rawStatus === 'CANCELED' || rawStatus.includes('CANCEL');
  const isRejected = !isCancelled && (rawStatus === 'REJECTED' || rawStatus.includes('REJECT'));
  if (!isCancelled && !isRejected && AUTO_OR_DEFAULT_APPROVAL_RE.test(rawStatus)) {
    return {
      isApprovalFlow: false,
      approvalStatus: 'Auto Approved',
      isApproved: true,
      isPending: false,
      isRejected: false,
      isCancelled: false,
      isEditAllowed: true,
      canCancel: false,
    };
  }
  const isApproved = !isCancelled && !isRejected && (
    rawStatus === 'APPROVED' || rawStatus === 'APPROVAL' ||
    rawStatus.includes('APPROV')
  );
  const isNullStatus = !rawStatus;
  const isPending = !isCancelled && !isRejected && !isApproved && !isNullStatus;

  const approvalStatus = isCancelled
    ? 'CANCELLED'
    : isRejected
      ? 'REJECTED'
      : isApproved
        ? 'APPROVED'
        : 'PENDING';

  return {
    isApprovalFlow: true,
    approvalStatus,
    isApproved,
    isPending,
    isRejected,
    isCancelled,
    isEditAllowed: isCancelled || isRejected || isNullStatus,
    canCancel: !isCancelled && !isRejected && !isNullStatus,
  };
};

export const getTradingApprovalFlowState = getApprovalFlowState;
export const getStoreApprovalFlowState = getApprovalFlowState;

export const tradingApprovalBadgeStyles: Record<string, string> = {
  'auto approved': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  'auto approval': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  'approved': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  'pending': "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  'rejected': "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
  'cancelled': "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-300 dark:border-slate-800",
};

export const getTradingApprovalStampStyle = (status: string): string => {
  switch (status?.toLowerCase()) {
    case 'auto approval':
    case 'auto approved':
    case 'approved':
      return 'border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-10deg]';
    case 'pending':
      return 'border-amber-500/80 text-amber-600 bg-amber-50/50 dark:bg-amber-950/20 rotate-[-6deg]';
    case 'rejected':
      return 'border-rose-500/80 text-rose-600 bg-rose-50/50 dark:bg-rose-950/20 rotate-[-12deg]';
    case 'cancelled':
      return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
    default:
      return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
  }
};

export { StatusStamp } from '@/components/ui/StatusStamp';
export type { StatusStampProps } from '@/components/ui/StatusStamp';

/**
 * Checks whether a delete API response intercepted deletion to trigger Delete Approval.
 */
export const isDeleteApprovalRequired = (res: any): boolean => {
  const payload = res?.data && typeof res.data === 'object' ? res.data : res;
  return Boolean(payload?.approval_required || res?.approval_required);
};

/**
 * Displays the appropriate toast after a CRUD delete call across Agency, Trading, and Store:
 * - info toast if a Delete Approval workflow intercepted deletion (`approval_required: true`)
 * - success toast if deleted immediately.
 * Returns `true` when Delete Approval was triggered.
 */
export const handleDeleteResponseToast = (res: any, deletedMessage: string): boolean => {
  const payload = res?.data && typeof res.data === 'object' ? res.data : res;
  if (payload?.approval_required || res?.approval_required) {
    toast.info(payload?.message || res?.message || 'Delete request submitted for approval.');
    return true;
  }
  toast.success(deletedMessage);
  return false;
};
