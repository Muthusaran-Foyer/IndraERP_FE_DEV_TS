import { useState, useMemo, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  CheckCircle2,
  Settings,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Loader2,
  FileText,
  User,
  Layers,
  ArrowRight,
  Clock,
  XCircle,
  RotateCw,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { useQuery } from '@tanstack/react-query';
import { approvalService, ApiApprovalRequest } from '@/services/approvals/approvalService';
import { useApprovalStore } from '@/store/useApprovalStore';
import { queryClient } from '@/lib/queryClient';

export interface DocumentApprovalDisplayItem {
  id: string | number;
  documentNo: string;
  workflowName: string;
  createdBy: string;
  currentStep: number;
  totalSteps: number;
  approversCount: number;
  appliedDate: string;
  status: string;
  rawData: ApiApprovalRequest & { associated_request_ids?: (string | number)[] };
  associatedRequestIds?: (string | number)[];
  lineItemCount?: number;
}

export default function AdmissionApprovalsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Debounce search input to avoid hitting API on every keystroke
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch approval requests from backend API with server-side pagination & filtering
  const { data: response, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['approvalRequestsList', selectedStatus, debouncedSearch, currentPage, pageSize],
    queryFn: () => {
      const params: Record<string, any> = {
        status: selectedStatus,
        page: currentPage,
        page_size: pageSize,
      };
      if (debouncedSearch) {
        return approvalService.searchApprovalRequests(debouncedSearch, params);
      }
      return approvalService.getApprovalRequests(params);
    },
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
  });

  const rawList: ApiApprovalRequest[] = response?.results || [];

  // Transform raw data and group by Auto Generated Code across Agency, Trading, and Store
  const approvalList: DocumentApprovalDisplayItem[] = useMemo(() => {
    const rawItems = (rawList || []).map((item, index) => {
      const docDetails = item.target_object_details || {};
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
        docDetails.s_code ||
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
      const isValidCode = !isInternalString && Boolean(rawCode) && rawCode.length > 0;
      const docNo = isValidCode ? rawCode : `DOC-${item.id || index + 1}`;

      const workflowName =
        item.workflow?.workflow_name ||
        item.workflow_name ||
        (item.document_type ? `${item.document_type} Approval` : 'Document Approval');

      const createdBy =
        docDetails.created_by ||
        item.created_by_name ||
        item.user_name ||
        item.initiated_by_name ||
        'Admin';

      let formattedDate = 'N/A';
      const rawDate = item.applied_date || item.created_at || docDetails.date;
      if (rawDate) {
        try {
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            formattedDate = d.toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
          }
        } catch {
          formattedDate = String(rawDate);
        }
      }

      const totalSteps = item.total_steps || item.approvers_count || (item.stages?.length || 1);
      const currentStep = item.current_step || 1;
      const statusVal = String(
        item.status || item.target_object_details?.target_status || 'PENDING'
      ).toUpperCase();

      return {
        id: item.id || index + 1,
        documentNo: docNo,
        isValidAutoCode: isValidCode,
        workflowName,
        createdBy,
        currentStep,
        totalSteps,
        approversCount: item.approvers_count || totalSteps,
        appliedDate: formattedDate,
        status: statusVal,
        rawData: item,
      };
    });

    // Group approval records sharing the same Auto Generated Code
    const groupedMap = new Map<string, DocumentApprovalDisplayItem>();

    for (const item of rawItems) {
      const groupKey = item.isValidAutoCode
        ? `${item.documentNo.toUpperCase()}__${item.workflowName}`
        : `REQ_${item.id}`;

      if (!groupedMap.has(groupKey)) {
        groupedMap.set(groupKey, {
          id: item.id,
          documentNo: item.documentNo,
          workflowName: item.workflowName,
          createdBy: item.createdBy,
          currentStep: item.currentStep,
          totalSteps: item.totalSteps,
          approversCount: item.approversCount,
          appliedDate: item.appliedDate,
          status: item.status,
          rawData: {
            ...item.rawData,
            associated_request_ids: [item.id],
          },
          associatedRequestIds: [item.id],
          lineItemCount: 1,
        });
      } else {
        const existing = groupedMap.get(groupKey)!;
        existing.associatedRequestIds!.push(item.id);
        existing.lineItemCount = (existing.lineItemCount || 1) + 1;

        if (existing.rawData) {
          existing.rawData.associated_request_ids = existing.associatedRequestIds;
        }

        // Prioritize request that requires current logged-in user's approval
        if (item.rawData?.can_approve && !existing.rawData?.can_approve) {
          existing.id = item.id;
          existing.rawData.can_approve = true;
          existing.currentStep = item.currentStep;
        }

        // Keep status accurate for group
        if (item.status === 'REJECTED') {
          existing.status = 'REJECTED';
        }
      }
    }

    return Array.from(groupedMap.values());
  }, [rawList]);

  const totalCount = response?.count !== undefined ? response.count : rawList.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Sync pending count to store based on total pending count from backend API
  useEffect(() => {
    if (selectedStatus === 'PENDING' && !debouncedSearch && response?.count !== undefined) {
      useApprovalStore.getState().setPendingCount(response.count);
    }
  }, [response?.count, selectedStatus, debouncedSearch]);

  // Server-side paginated data items for the active page
  const paginatedData = approvalList;

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
            <CheckCircle2 className="w-3.5 h-3.5" />
            APPROVED
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
            <XCircle className="w-3.5 h-3.5" />
            REJECTED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
            <Clock className="w-3.5 h-3.5 animate-pulse" />
            PENDING
          </span>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-4 sm:space-y-6 px-3 sm:px-6 pb-12 text-left"
    >
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-200">Approvals</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-5 md:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 shadow-2xs"
            style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
          >
            <ClipboardCheck className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white truncate">
                Document Approvals
              </h1>
              <span className="text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                Workflow Center
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 font-medium line-clamp-2">
              Review, track, and act on multi-level document approval requests across your ERP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 self-stretch sm:self-auto shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'] });
              refetch();
              useApprovalStore.getState().fetchPendingCount();
            }}
            disabled={isFetching}
            className="w-full sm:w-auto h-8.5 sm:h-9 px-3.5 rounded-xl text-xs font-bold gap-2 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5 sm:gap-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 sm:p-3 shadow-2xs">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/70 dark:bg-slate-950/60 rounded-xl border border-slate-200/60 dark:border-slate-800/60 overflow-x-auto no-scrollbar">
          {(['PENDING', 'ALL', 'APPROVED', 'REJECTED'] as const).map((statusKey) => (
            <button
              key={statusKey}
              onClick={() => {
                setSelectedStatus(statusKey);
                setCurrentPage(1);
              }}
              className={`flex-1 sm:flex-initial text-center px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${selectedStatus === statusKey
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
            >
              {statusKey === 'ALL' ? 'All' : statusKey.charAt(0) + statusKey.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400" />
          <Input
            placeholder="Search by document #, workflow, initiator..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-8 sm:pl-9 pr-8 sm:pr-9 h-8.5 sm:h-9 text-xs bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 rounded-xl"
          />
          {isFetching && debouncedSearch ? (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-slate-400" />
          ) : searchTerm ? (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCurrentPage(1);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Content Card (Table on Desktop, Cards on Mobile) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" style={{ color: primaryColor }} />
            <p className="text-xs text-slate-500 font-medium">Loading approval requests...</p>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <p className="text-xs text-red-500 font-bold">Failed to load approval requests</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="text-xs font-bold rounded-lg"
            >
              Retry
            </Button>
          </div>
        ) : (
          <>
            {/* Mobile Cards View (Visible on < md screens) */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-850">
              {paginatedData.length > 0 ? (
                paginatedData.map((row) => (
                  <div
                    key={row.id}
                    onClick={() => navigate(`/approvals/document/${row.id}`)}
                    className="p-3.5 space-y-2.5 active:bg-slate-50 dark:active:bg-slate-850/50 cursor-pointer transition-colors text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs">
                          {row.documentNo}
                        </span>
                        {row.lineItemCount && row.lineItemCount > 1 && (
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">
                            {row.lineItemCount} items
                          </span>
                        )}
                      </div>
                      <div className="shrink-0">
                        {renderStatusBadge(row.status)}
                      </div>
                    </div>

                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                      {row.workflowName}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/60">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[9px] font-black text-slate-700 dark:text-slate-200 shrink-0">
                          {row.createdBy.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate font-medium text-slate-700 dark:text-slate-300">{row.createdBy}</span>
                      </div>
                      <div className="flex items-center gap-1 justify-end font-medium">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{row.appliedDate}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Level {row.currentStep} of {row.totalSteps}
                        </span>
                        {row.status === 'PENDING' && row.rawData?.can_approve && (
                          <span className="inline-flex items-center text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 animate-pulse">
                            Action Required
                          </span>
                        )}
                      </div>

                      <Button
                        size="sm"
                        variant={row.status === 'PENDING' && row.rawData?.can_approve ? 'default' : 'outline'}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/approvals/document/${row.id}`);
                        }}
                        className={`h-7 px-2.5 text-[11px] font-bold rounded-lg gap-1 ${
                          row.status === 'PENDING' && row.rawData?.can_approve
                            ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-2xs'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {row.status === 'PENDING' && row.rawData?.can_approve ? 'Approve' : 'Review'}
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs font-medium text-slate-400 px-4">
                  <ClipboardCheck className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                  <p className="font-bold text-slate-600 dark:text-slate-300 text-sm">No approval requests found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {searchTerm ? 'Try adjusting your search criteria.' : 'There are currently no records for this status.'}
                  </p>
                </div>
              )}
            </div>

            {/* Desktop Table View (Hidden on mobile, Visible on md+) */}
            <div className="hidden md:block overflow-x-auto min-w-full">
              <Table>
                <TableHeader className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      <div className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-slate-400" />
                        <span>DOCUMENT NUMBER</span>
                      </div>
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      <div className="flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-slate-400" />
                        <span>WORKFLOW NAME</span>
                      </div>
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span>CREATED BY</span>
                      </div>
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-center">
                      <span>LEVEL / APPROVERS</span>
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      <span>APPLIED DATE</span>
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider text-center">
                      <span>STATUS</span>
                    </TableHead>
                    <TableHead className="py-3.5 w-20 text-center">
                      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase tracking-wider">ACTION</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 dark:divide-slate-850">
                  {paginatedData.length > 0 ? (
                    paginatedData.map((row) => (
                      <TableRow
                        key={row.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-850/50 transition-colors group cursor-pointer"
                        onClick={() => navigate(`/approvals/document/${row.id}`)}
                      >
                        {/* Document Number */}
                        <TableCell className="py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs">
                              {row.documentNo}
                            </span>
                            {row.lineItemCount && row.lineItemCount > 1 && (
                              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200/80 dark:border-slate-700">
                                {row.lineItemCount} items
                              </span>
                            )}
                          </div>
                        </TableCell>

                        {/* Workflow Name */}
                        <TableCell className="py-4 text-xs font-bold text-slate-900 dark:text-white">
                          {row.workflowName}
                        </TableCell>

                        {/* Created By */}
                        <TableCell className="py-4">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[10px] font-black text-slate-700 dark:text-slate-200">
                              {row.createdBy.charAt(0).toUpperCase()}
                            </div>
                            <span>{row.createdBy}</span>
                          </div>
                        </TableCell>

                        {/* Approver Levels / Stages */}
                        <TableCell className="py-4 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              <span>Level {row.currentStep} of {row.totalSteps}</span>
                              <span className="text-slate-400 font-normal">({row.approversCount} {row.approversCount === 1 ? 'approver' : 'approvers'})</span>
                            </div>
                            {row.status === 'PENDING' && (
                              row.rawData?.can_approve ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                  Your Approval Required
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-slate-400">
                                  Awaiting Level {row.currentStep} Approver
                                </span>
                              )
                            )}
                          </div>
                        </TableCell>

                        {/* Applied Date */}
                        <TableCell className="py-4 text-xs font-medium text-slate-600 dark:text-slate-400">
                          {row.appliedDate}
                        </TableCell>

                        {/* Status */}
                        <TableCell className="py-4 text-center">
                          {renderStatusBadge(row.status)}
                        </TableCell>

                        {/* Action */}
                        <TableCell className="py-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant={row.status === 'PENDING' && row.rawData?.can_approve ? 'default' : 'ghost'}
                            onClick={() => navigate(`/approvals/document/${row.id}`)}
                            className={`h-8 px-3 text-xs font-bold rounded-xl gap-1 transition-all cursor-pointer ${row.status === 'PENDING' && row.rawData?.can_approve
                                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            title="Open Approval Details"
                          >
                            {row.status === 'PENDING' && row.rawData?.can_approve ? 'Approve' : 'Review'}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="py-16 text-center text-xs font-medium text-slate-400">
                        <ClipboardCheck className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                        <p className="font-bold text-slate-600 dark:text-slate-300 text-sm">No approval requests found</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {searchTerm ? 'Try adjusting your search criteria.' : 'There are currently no records for this status.'}
                        </p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-3.5 border-t border-slate-100 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-950/20">
          <div className="flex items-center gap-3 sm:gap-4 flex-wrap justify-center sm:justify-start">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
              Showing {totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} entries
            </div>

            {/* Page Size Selector */}
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 font-bold text-slate-700 dark:text-slate-300 cursor-pointer focus:outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1 || isFetching}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed"
              title="First Page"
            >
              <ChevronsLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1 || isFetching}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed"
              title="Previous Page"
            >
              <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
            <div className="text-xs font-bold px-2 sm:px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Page {currentPage} of {totalPages}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage >= totalPages || isFetching}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed"
              title="Next Page"
            >
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage >= totalPages || isFetching}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:cursor-not-allowed"
              title="Last Page"
            >
              <ChevronsRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
