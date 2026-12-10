import { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Calendar,
  Truck,
  Ship,
  Clock,
  Briefcase,
  CheckCircle2,
  FileText,
  TrendingUp,
  Ban
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StoreScheduleFilterPopover, StoreScheduleFilters } from './StoreScheduleFilterPopover';
import { Input } from '@/components/ui/input';
import { apiClient } from '@/lib/api-client';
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
import { useStoreScheduleStore } from '@/store/useStoreScheduleStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { storeScheduleService } from '@/services/store/storeServices';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function StoreSchedulePage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    schedules,
    loading,
    page,
    totalRecords,
    filters,
    setFilters,
    resetFilters,
    setPage,
    fetchSchedules,
    deleteSchedule
  } = useStoreScheduleStore();

  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilters({ searchQuery: searchTerm });
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm, setFilters]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules, page, filters]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('schedule', {
    business_type: 'store',
    from_date: (filters as any).dateFrom ? format(new Date((filters as any).dateFrom), 'yyyy-MM-dd') : undefined,
    to_date: (filters as any).dateTo ? format(new Date((filters as any).dateTo), 'yyyy-MM-dd') : undefined,
  });

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scheduleToDelete, setScheduleToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!scheduleToDelete) return;
    try {
      setIsDeleting(true);
      await deleteSchedule(scheduleToDelete.id);
      toast.success('Store schedule deleted successfully');
      setDeleteModalOpen(false);
      setScheduleToDelete(null);
    } catch (error) {
      toast.error('Failed to delete store schedule');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [scheduleToCancel, setScheduleToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!scheduleToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeScheduleService.patch(scheduleToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Schedule cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setScheduleToCancel(null);
      fetchSchedules();
    } catch (error: any) {
      console.error('Failed to cancel schedule:', error);
      toast.error(error?.message || 'Failed to cancel schedule');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleApplyFilter = (appliedFilters: StoreScheduleFilters) => {
    setFilters(appliedFilters, true);
    setPage(1);
  };

  const handleResetFilter = () => {
    resetFilters();
    setSearchTerm('');
    setPage(1);
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting store schedules...');
    try {
      await storeScheduleService.export(filters.searchQuery);
      toast.success('Store schedules exported successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export store schedules:', error);
      toast.error('Failed to export store schedules', { id: toastId });
    }
  };

  const statusStyles: Record<string, string> = {
    pending: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    scheduled: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
    dispatched: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
    delivered: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    active: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    completed: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    cancelled: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
    inactive: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-300 dark:border-slate-800",
  };

  const formatDateDisplay = (dateVal: any) => {
    if (!dateVal) return '-';
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      return d.toLocaleDateString('en-GB').replace(/\//g, '-');
    } catch {
      return String(dateVal);
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'scheduleDate',
      header: 'Schedule Date',
      render: (s: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(s.scheduleDate)}
        </span>
      )
    },
    {
      key: 'scheduleCode',
      header: 'Schedule Code',
      render: (s: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight whitespace-nowrap"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/schedule/overview/${s.scheduleCode && s.scheduleCode !== '-' ? s.scheduleCode : s.id}`)}
        >
          {s.scheduleCode || '-'}
        </span>
      )
    },
    {
      key: 'orderNo',
      header: 'Order No',
      render: (s: any) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-mono font-medium whitespace-nowrap">
          {s.orderNo || '-'}
        </span>
      )
    },
    {
      key: 'customerPoNo',
      header: 'Customer PO No',
      render: (s: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap">
          {s.customerPoNo || '-'}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer Name',
      render: (s: any) => (
        <span className="text-xs text-slate-900 dark:text-white font-bold tracking-tight uppercase whitespace-nowrap">
          {s.customerName || '-'}
        </span>
      )
    },
    {
      key: 'totalProducts',
      header: 'Products',
      render: (s: any) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-mono font-semibold whitespace-nowrap">
          {s.totalProducts ?? (s.products?.length || '-')}
        </span>
      )
    },
    {
      key: 'totalScheduledQuantity',
      header: 'Scheduled Qty',
      render: (s: any) => (
        <span className="text-xs text-slate-900 dark:text-white font-bold font-mono whitespace-nowrap">
          {s.totalScheduledQuantity !== undefined ? Number(s.totalScheduledQuantity).toFixed(2) : '-'}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (s: any) => {
        const status = resolveApprovalStatus(s.raw || s);
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    },
    {
      key: 'supplierPoNo',
      header: 'Supplier PO No',
      render: (s: any) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-mono font-medium whitespace-nowrap">
          {s.supplierPoNo || '-'}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      render: (s: any) => (
        <span className="text-xs text-slate-800 dark:text-slate-200 font-semibold uppercase whitespace-nowrap">
          {s.supplierName || '-'}
        </span>
      )
    },
    {
      key: 'customerScheduleDate',
      header: 'Customer Schedule Date',
      render: (s: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(s.customerScheduleDate)}
        </span>
      )
    },
    {
      key: 'supplierScheduleDate',
      header: 'Supplier Schedule Date',
      render: (s: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(s.supplierScheduleDate)}
        </span>
      )
    },
    {
      key: 'storeName',
      header: 'Store Name',
      render: (s: any) => {
        const val = typeof s.storeName === 'object' && s.storeName !== null
          ? (s.storeName.sm_name || s.storeName.sm_code || s.storeName.name || '-')
          : s.storeName;
        return (
          <span className="text-xs text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
            {val || '-'}
          </span>
        );
      }
    }
  ], [navigate, primaryColor]);

  const actions = (s: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(s.raw || s);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">Schedule Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/schedule/overview/${s.scheduleCode && s.scheduleCode !== '-' ? s.scheduleCode : s.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 font-medium",
                  !isEditAllowed
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none"
                    : "cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                )}
                onClick={(e) => {
                  if (!isEditAllowed) {
                    e.preventDefault();
                    if (isPending) {
                      toast.error("Editing is restricted while schedule is pending approval. Cancel the schedule to make edits.");
                    } else if (isApproved) {
                      toast.error("Schedule is approved. Cancel the schedule to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/schedule/edit/${s.scheduleCode && s.scheduleCode !== '-' ? s.scheduleCode : s.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-650")} /> Edit Schedule
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setScheduleToCancel(s);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel schedule
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  {s.is_despatch || s.is_shipment ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2 opacity-60 cursor-not-allowed dark:text-slate-400 font-medium py-2"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Despatch Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                      onClick={() => {
                        navigate(`/store/shipment/create?scheduleId=${s.id}`);
                      }}
                    >
                      <Truck className="h-4 w-4 text-emerald-600" /> Create Despatch
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                    onClick={() => {
                      window.open('https://id.ups.com/u/login/identifier?state=hKFo2SB2TjVHTlBOZ2JNN2R6Zk1LZmViUEtRbUhnQ19PdHo5U6Fur3VuaXZlcnNhbC1sb2dpbqN0aWTZIGU1N2hPTllPNTItNklnWm1OVGhJS0pxZDhfREpQNHIxo2NpZNkgaHdMRVROQnNxTWNzemtmRVA5RVNHaEZZMjI1YTlvZmM&ui_locales=en', '_blank');
                    }}
                  >
                    <Truck className="h-4 w-4 text-sky-600" /> UPS Tracking
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setScheduleToDelete(s);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Schedule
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
              <BreadcrumbPage>Store Schedule</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Schedule Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} SCHEDULES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <StoreScheduleFilterPopover
                onApply={handleApplyFilter}
                onReset={handleResetFilter}
                initialFilters={filters}
                primaryColor={primaryColor}
              />
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} />

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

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
                placeholder="Search by shipment code, order no..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearchSubmit();
                  }
                }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/schedule/create')}
              >
                <Plus className="h-4 w-4" /> Create Schedule
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={schedules}
            actions={actions}
            page={page}
            pageSize={10}
            totalRecords={totalRecords}
            onChangePage={setPage}
            loading={loading}
            showRowsPerPage={false}
          />
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setScheduleToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Schedule"
        description="Are you sure you want to delete this schedule? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setScheduleToCancel(null);
        }}
        title="Cancel Store Schedule"
        moduleName="Store Schedule"
        code={scheduleToCancel?.scheduleCode || scheduleToCancel?.s_code || (scheduleToCancel?.id ? `#${scheduleToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
