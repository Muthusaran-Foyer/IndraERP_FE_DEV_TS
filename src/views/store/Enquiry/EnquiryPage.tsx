import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  FileText,
  Briefcase,
  Clock,
  TrendingUp,
  Package,
  IndianRupee,
  Send,
  ChevronDown,
  Check,
  CheckCircle2,
  Ban
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { storeEnquiryService } from '@/services/store/storeServices';
import { AdvancedFilter, FilterResult, FilterHeaderOption } from '@/components/store/advancedFilter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { useStoreEnquiryStore } from '@/store/useStoreEnquiryStore';
import { cn } from '@/lib/utils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { dropdownService } from '@/services/dropdownService';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

const statusStyles = {
  pending: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  offered: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  ordered: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  cancelled: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
};

const APPROVAL_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
  { label: 'Auto Approved', value: 'Auto Approved' },
];

export default function StoreEnquiryPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    enquiries,
    fetchEnquiries,
    deleteEnquiry,
    page,
    pageSize,
    totalRecords,
    setPage,
    setPageSize,
    setFilters,
    filters,
    loading
  } = useStoreEnquiryStore();

  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [rfqEnquiry, setRfqEnquiry] = useState<any | null>(null);
  const queryClient = useQueryClient();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [enquiryToDelete, setEnquiryToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [enquiryToCancel, setEnquiryToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!enquiryToCancel) return;
    try {
      setIsCancelling(true);
      const targetId = enquiryToCancel.id;
      try {
        await storeEnquiryService.patch(targetId, { approvalstatus: 'CANCELLED' });
      } catch {
        await storeEnquiryService.update(targetId, { approvalstatus: 'CANCELLED' });
      }
      toast.success('Enquiry cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setEnquiryToCancel(null);

      // Invalidate both local store and React Query caches so edit page gets fresh status
      useStoreEnquiryStore.getState().invalidateCache();
      await fetchEnquiries(true);
      queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiry', String(targetId)] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail', String(targetId)] });
      queryClient.removeQueries({ queryKey: ['storeEnquiry', String(targetId)] });
      queryClient.removeQueries({ queryKey: ['storeEnquiryDetail', String(targetId)] });
    } catch (error: any) {
      console.error('Failed to cancel enquiry:', error);
      toast.error(error?.message || 'Failed to cancel enquiry');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!enquiryToDelete) return;
    try {
      setIsDeleting(true);
      const res = await deleteEnquiry(enquiryToDelete.id);
      handleDeleteResponseToast(res, 'Enquiry deleted successfully');
      setDeleteModalOpen(false);
      setEnquiryToDelete(null);
    } catch (error) {
      console.error('Failed to delete enquiry:', error);
      toast.error('Failed to delete enquiry');
    } finally {
      setIsDeleting(false);
    }
  };
  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('enquiry', {
    business_type: 'store',
    from_date: filters.from_date,
    to_date: filters.to_date,
  });

  // 1. Companies / Customers Dropdown (/api/agencyapp/dropdown/company/)
  const { data: companiesRes } = useQuery({
    queryKey: ['filterCompaniesDropdown'],
    queryFn: () => dropdownService.getCompanies(),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
  });

  const customerOptions = useMemo(() => {
    const raw = Array.isArray(companiesRes)
      ? companiesRes
      : companiesRes?.data?.results || companiesRes?.data || companiesRes?.results || [];
    const mapped = raw.map((c: any) => {
      if (!c) return null;
      const rawVal = c.value !== undefined && c.value !== null
        ? c.value
        : (c.id !== undefined && c.id !== null ? c.id : c.c_id);
      const rawLabel = c.label || c.com_name || c.com_displayname || c.company_name || c.c_name || c.customer_name || c.name;
      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }
      return {
        label: String(rawLabel && rawLabel !== 'undefined' ? rawLabel : `Customer #${rawVal}`),
        value: String(rawVal),
      };
    }).filter((c): c is { label: string; value: string } => Boolean(c));

    const seen = new Set<string>();
    const unique = mapped.filter((opt: any) => {
      if (seen.has(opt.value)) return false;
      seen.add(opt.value);
      return true;
    });

    return [{ label: 'All Customers', value: '' }, ...unique];
  }, [companiesRes]);

  // 2. Sales Persons / Users Dropdown (/api/agencyapp/dropdown/users/)
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['filterSalesPersonsDropdown'],
    queryFn: () => dropdownService.getSalesPersons(),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
  });

  const salesPersonOptions = useMemo(() => {
    const raw = Array.isArray(salesPersonsRes)
      ? salesPersonsRes
      : salesPersonsRes?.data?.results || salesPersonsRes?.data || salesPersonsRes?.results || [];
    const mapped = raw.map((u: any) => {
      if (!u) return null;
      const rawVal = u.value !== undefined && u.value !== null ? u.value : u.id;
      const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim();
      const rawLabel = u.label || u.display_name || (fullName || u.username || u.name);

      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }
      return {
        label: String(rawLabel || `User #${rawVal}`),
        value: String(rawVal),
      };
    }).filter((u): u is { label: string; value: string } => Boolean(u));

    const seen = new Set<string>();
    const unique = mapped.filter((opt: any) => {
      if (seen.has(opt.value)) return false;
      seen.add(opt.value);
      return true;
    });

    return [{ label: 'All Sales Persons', value: '' }, ...unique];
  }, [salesPersonsRes]);

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'enquiryDate',
      header: 'Date',
      width: 120,
      render: (enq: any) => (
        <span className="text-xs text-slate-650 font-semibold font-mono dark:text-slate-350">
          {enq.enquiryDate ? new Date(enq.enquiryDate).toLocaleDateString('en-GB').replace(/\//g, '-') : ''}
        </span>
      )
    },
    {
      key: 'enquiryCode',
      header: 'Code',
      width: 120,
      render: (enq: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/enquiry/overview/${enq.id}`)}
        >
          {enq.enquiryCode || enq.enquiry_code}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer name',
      type: 'select' as const,
      options: customerOptions,
      width: 200,
      render: (enq: any) => (
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase">
          {enq.customerName || enq.customer_name}
        </span>
      )
    },
    {
      key: 'contactName',
      header: 'Contact',
      width: 150,
      render: (enq: any) => {
        const contactName = (enq.contactName && enq.contactName !== '-')
          ? enq.contactName
          : ((enq.contact_name && enq.contact_name !== '-')
            ? enq.contact_name
            : ((enq.contactPerson && enq.contactPerson !== '-')
              ? enq.contactPerson
              : (enq.contact || (enq.contactNumber && !enq.contactNumber.match(/^\+?[\d\s\-()]+$/) ? enq.contactNumber : null) || '-')));
        const phoneOrEmail = (enq.contactNumber && enq.contactNumber !== contactName && (enq.contactNumber.match(/^\+?[\d\s\-()]+$/) || enq.contactNumber.includes('@')))
          ? enq.contactNumber
          : null;
        return (
          <div className="flex flex-col text-left">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{contactName}</span>
            {phoneOrEmail && (
              <span className="text-[10px] text-slate-400 font-mono">{phoneOrEmail}</span>
            )}
          </div>
        );
      }
    },
    {
      key: 'salesPerson',
      header: 'Sales person',
      type: 'select' as const,
      options: salesPersonOptions,
      width: 180,
      render: (enq: any) => (
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
          {enq.salesPerson || enq.sales_person || '-'}
        </span>
      )
    },
    {
      key: 'totalQuantity',
      header: 'Total Qty',
      width: 100,
      align: 'right',
      className: 'text-right',
      render: (enq: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono">
          {Number(enq.totalQuantity !== undefined ? enq.totalQuantity : (enq.qty || 0)).toLocaleString()}
        </span>
      )
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      align: 'center',
      className: 'text-center',
      width: 140,
      type: 'status' as const,
      options: APPROVAL_STATUS_OPTIONS,
      render: (enq: any) => {
        const status = resolveApprovalStatus(enq);
        return (
          <Badge
            variant="secondary"
            className={cn(
              "text-[10px] px-3 py-0.5 rounded-full font-bold tracking-wider",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor, customerOptions, salesPersonOptions]);

  const filterHeaders = useMemo(() =>
    columns.filter(c => c.key !== 'totalQuantity' && c.key !== 'contactName' && c.key !== 'qty' && c.key !== 'contact_name'),
    [columns]
  );


  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  // Debounce search input by 500ms to decouple typing from network API queries
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== (filters.searchQuery || '')) {
        setFilters({ searchQuery: searchTerm });
        setPage(1);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm, filters.searchQuery, setFilters, setPage]);

  const successRate = useMemo(() => {
    if (!enquiries || enquiries.length === 0) return 0;
    const orderedCount = enquiries.filter(e => e.status === 'ordered').length;
    return Math.round((orderedCount / enquiries.length) * 100);
  }, [enquiries]);

  const totalItemsRequested = useMemo(() => {
    if (!enquiries) return 0;
    return enquiries.reduce((sum, e) => sum + Number(e.totalQuantity || 0), 0);
  }, [enquiries]);

  useEffect(() => {
    fetchEnquiries(true);
  }, [fetchEnquiries, page, filters]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting store enquiries...');
    try {
      await storeEnquiryService.export(filters.searchQuery);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export store enquiries:', error);
      toast.error('Failed to export store enquiries', { id: toastId });
    }
  };

  const dateFromStr = filters.dateFrom ? format(new Date(filters.dateFrom), 'yyyy-MM-dd') : '';
  const dateToStr = filters.dateTo ? format(new Date(filters.dateTo), 'yyyy-MM-dd') : '';



  const actions = (enq: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(enq);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-48 bg-white dark:bg-slate-800 dark:border-slate-700 shadow-xl rounded-xl p-1.5 z-50">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2.5 py-1">Enquiry actions</DropdownMenuLabel>
              <DropdownMenuItem
                className="gap-2.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 rounded-lg py-2 px-2.5"
                onClick={() => navigate(`/store/enquiry/overview/${enq.id}`)}
              >
                <FileText className="h-4 w-4 text-blue-500" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2.5 text-xs font-medium rounded-lg py-2 px-2.5",
                  !isEditAllowed
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                    : "cursor-pointer text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
                )}
                onClick={() => {
                  if (!isEditAllowed) {
                    if (isPending) {
                      toast.error("Editing is restricted while enquiry is under approval. Cancel the enquiry to make edits.");
                    } else if (isApproved) {
                      toast.error("Enquiry is approved. Cancel the enquiry to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/enquiry/edit/${enq.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-500")} /> Edit enquiry
              </DropdownMenuItem>
              {canCancel && (
                <DropdownMenuItem
                  className="gap-2.5 cursor-pointer text-xs font-medium text-amber-600 focus:text-amber-600 dark:hover:bg-slate-700 rounded-lg py-2 px-2.5"
                  onClick={() => {
                    setEnquiryToCancel(enq);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel enquiry
                </DropdownMenuItem>
              )}
              {!isCancelled && !isRejected && (
                <>
                  {Boolean(enq.is_rfq_generated || enq.is_rfq || (enq as any)?.is_rfq_generated === 'true' || (enq as any)?.is_rfq === 'true') ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2.5 opacity-50 cursor-not-allowed text-xs font-medium text-slate-400 rounded-lg py-2 px-2.5"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> RFQ Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 rounded-lg py-2 px-2.5"
                      onClick={() => {
                        setRfqEnquiry(enq);
                        setRfqModalOpen(true);
                      }}
                    >
                      <Send className="h-4 w-4 text-indigo-500" /> Send RFQ
                    </DropdownMenuItem>
                  )}
                  {enq.is_offer ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2.5 opacity-50 cursor-not-allowed text-xs font-medium text-slate-400 rounded-lg py-2 px-2.5"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Offer Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 rounded-lg py-2 px-2.5"
                      onClick={() => navigate(`/store/customer-offer/create?enquiryId=${enq.id || enq.enquiryCode}&returnUrl=${encodeURIComponent('/store/enquiry')}`, { state: { from: '/store/enquiry' } })}
                    >
                      <IndianRupee className="h-4 w-4 text-amber-500" /> Create Offer
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-700" />
                <DropdownMenuItem
                  className="gap-2.5 text-xs font-medium text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 rounded-lg py-2 px-2.5"
                  onClick={() => {
                    setEnquiryToDelete(enq);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4 text-rose-500" /> Delete record
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6"
    >
      {/* Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Enquiry</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 uppercase">
              <Briefcase className="h-6 w-6" style={{ color: primaryColor }} /> Store Enquiry
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Manage store customer enquiries, quotes, and product specifications
            </p>
          </div>
          <div className="flex items-center gap-3">
            <AdvancedFilter
              headers={filterHeaders}
              onApply={(res: FilterResult) => {
                const nextAdv: Record<string, any> = {};
                const fieldKey = res.selectedField;
                const val = res.searchValue;

                if (fieldKey === 'customerName' || fieldKey === 'customer' || fieldKey === 'customerId' || fieldKey === 'customer_id') {
                  if (val && val !== 'all') {
                    nextAdv.customer_id = val;
                    nextAdv.customerId = val;
                  }
                } else if (fieldKey === 'enquiryCode' || fieldKey === 'code' || fieldKey === 'enquiry_code' || fieldKey === 'e_code') {
                  if (val && val.trim()) {
                    const trimmed = val.trim();
                    nextAdv.enquiry_code = trimmed;
                    nextAdv.code = trimmed;
                    nextAdv.e_code = trimmed;
                    nextAdv.enquiryCode = trimmed;
                  }
                } else if (fieldKey === 'enquiryDate' || fieldKey === 'date' || res.fieldType === 'date') {
                  if (res.dateFrom) {
                    nextAdv.from = res.dateFrom;
                    nextAdv.from_date = res.dateFrom;
                  }
                  if (res.dateTo) {
                    nextAdv.to = res.dateTo;
                    nextAdv.to_date = res.dateTo;
                  }
                } else if (fieldKey === 'salesPerson' || fieldKey === 'sales_person' || fieldKey === 'salesPersonId') {
                  if (val && val !== 'all') {
                    nextAdv.sales_person = val;
                    nextAdv.salesPersonId = val;
                  }
                } else if (fieldKey === 'totalQuantity' || fieldKey === 'qty' || fieldKey === 'quantity' || res.fieldType === 'number') {
                  if (res.minAmount) {
                    nextAdv.min_amount = res.minAmount;
                    nextAdv.minAmount = res.minAmount;
                    nextAdv.min_qty = res.minAmount;
                  }
                  if (res.maxAmount) {
                    nextAdv.max_amount = res.maxAmount;
                    nextAdv.maxAmount = res.maxAmount;
                    nextAdv.max_qty = res.maxAmount;
                  }
                  if (!res.minAmount && !res.maxAmount && val) {
                    nextAdv.min_amount = val;
                    nextAdv.minAmount = val;
                    nextAdv.min_qty = val;
                  }
                } else if (fieldKey === 'approvalstatus' || fieldKey === 'approvalStatus' || fieldKey === 'status' || res.fieldType === 'status') {
                  const nextStatus = res.approvalStatus || res.filters?.approvalstatus || res.status;
                  if (nextStatus && nextStatus !== 'all') {
                    nextAdv.approvalstatus = nextStatus;
                    nextAdv.status = nextStatus;
                  }
                } else if (val && val.trim()) {
                  nextAdv[fieldKey] = val.trim();
                }

                setFilters(nextAdv, true);
                setPage(1);
              }}
              onReset={() => {
                setFilters({}, true);
                setPage(1);
              }}
              primaryColor={primaryColor}
            />
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-655 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} />

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code or customer..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchSubmit();
                }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/enquiry/create')}
              >
                <Plus className="h-4 w-4" /> Create Enquiry
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={enquiries}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            onChangePage={setPage}
            onChangePageSize={setPageSize}
            showRowsPerPage={false}
            loading={loading}
          />
        </div>
      </div>

      {/* Generate RFQ Modal */}
      <GenerateRFQModal
        isOpen={rfqModalOpen}
        onClose={() => setRfqModalOpen(false)}
        enquiry={rfqEnquiry}
      />

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setEnquiryToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Enquiry"
        description="Are you sure you want to delete this enquiry? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <AlertDialogContent className="max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl p-6">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center border border-amber-200 dark:border-amber-800/60">
                <Ban className="h-5 w-5" />
              </div>
              <AlertDialogTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
                Cancel Store Enquiry
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Are you sure you want to cancel enquiry <span className="font-semibold text-slate-700 dark:text-slate-200">{enquiryToCancel?.enquiry_code || enquiryToCancel?.id}</span>?
              Cancelling the enquiry will unlock it so you can make edits.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel
              disabled={isCancelling}
              onClick={() => {
                setCancelModalOpen(false);
                setEnquiryToCancel(null);
              }}
              className="h-8 text-xs font-semibold px-4 rounded-lg border-slate-200 dark:border-slate-700"
            >
              Close
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isCancelling}
              onClick={(e) => {
                e.preventDefault();
                handleCancelConfirm();
              }}
              className="h-8 text-xs font-semibold px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isCancelling ? 'Cancelling...' : 'Confirm Cancel'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
