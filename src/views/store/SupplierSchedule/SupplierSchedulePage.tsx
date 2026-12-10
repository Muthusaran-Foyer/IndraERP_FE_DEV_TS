import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  FileText,
  Briefcase,
  Clock,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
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
import { storeSupplierScheduleService } from '@/services/store/storeServices';
import { useSupplierScheduleStore } from '@/store/useSupplierScheduleStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';

export default function SupplierSchedulePage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { schedules, loading, page, setPage, totalRecords, filters, setFilters, fetchSchedules, deleteSchedule } = useSupplierScheduleStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilters({ searchQuery: searchTerm });
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm, setFilters]);

  const [kpiData, setKpiData] = useState<any>(null);
  useEffect(() => {
    apiClient.get('/api/storeapp/tblsupplierscheduleheaderstore/kpi/')
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(console.error);
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [page, filters]);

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
      toast.success('Supplier schedule deleted successfully');
      setDeleteModalOpen(false);
      setScheduleToDelete(null);
    } catch (error) {
      toast.error('Failed to delete supplier schedule');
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
      await storeSupplierScheduleService.patch(scheduleToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Supplier schedule cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setScheduleToCancel(null);
      fetchSchedules();
    } catch (error: any) {
      console.error('Failed to cancel supplier schedule:', error);
      toast.error(error?.message || 'Failed to cancel supplier schedule');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleExport = async () => {
    try {
      await storeSupplierScheduleService.export(searchTerm);
      toast.success('Supplier schedules exported successfully');
    } catch (error) {
      toast.error('Failed to export supplier schedules');
    }
  };

  const formatDateDisplay = (dateVal: any) => {
    if (!dateVal || dateVal === '-') return '-';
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
      render: (sch: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(sch.scheduleDate)}
        </span>
      )
    },
    {
      key: 'scheduleCode',
      header: 'Schedule Code',
      render: (sch: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight whitespace-nowrap"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/supplier-schedule/overview/${sch.id}`)}
        >
          {sch.scheduleCode || '-'}
        </span>
      )
    },
    {
      key: 'poNo',
      header: 'PO NO',
      render: (sch: any) => <span className="text-xs text-slate-700 dark:text-slate-300 font-mono font-medium whitespace-nowrap">{sch.poNo || '-'}</span>
    },
    {
      key: 'poDate',
      header: 'PO Date',
      render: (sch: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(sch.poDate)}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      render: (sch: any) => <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase whitespace-nowrap">{sch.supplierName || '-'}</span>
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (sch: any) => {
        const status = resolveApprovalStatus(sch.raw || sch);
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-3 py-0.5 rounded-full font-semibold",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor]);

  const actions = (sch: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(sch.raw || sch);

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
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/supplier-schedule/overview/${sch.id}`)}>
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
                  navigate(`/store/supplier-schedule/edit/${sch.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-650")} /> Edit Schedule
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setScheduleToCancel(sch);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel schedule
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setScheduleToDelete(sch);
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
              <BreadcrumbPage>Supplier Schedule</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Supplier Schedule Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} SCHEDULES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={columns}
                onApply={(res: FilterResult) => {
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  setFilters({
                    searchQuery: res.searchValue && res.selectedField !== 'scheduleCode' && res.selectedField !== 'supplierName' ? res.searchValue : '',
                    dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                    dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                    scheduleCode: res.selectedField === 'scheduleCode' ? (res.searchValue || '') : undefined,
                    supplierName: res.selectedField === 'supplierName' ? (res.searchValue || '') : undefined,
                    approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                  });
                }}
                onReset={() => {
                  setFilters({ searchQuery: '', dateFrom: undefined, dateTo: undefined, scheduleCode: undefined, supplierName: undefined, approvalstatus: undefined });
                  setSearchTerm('');
                }}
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 mb-6">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Schedules</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.total_schedules || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.pending_schedules || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
            <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Completed</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.completed_schedules || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Scheduled Qty</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.scheduled_quantity || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
            <Briefcase className="w-6 h-6 text-purple-600 dark:text-purple-400" />
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
          <div className="font-semibold text-slate-700 dark:text-slate-350 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code or supplier..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setFilters({ searchQuery: e.target.value });
                }}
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
                onClick={() => navigate('/store/supplier-schedule/create')}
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
        title="Delete Supplier Schedule"
        description="Are you sure you want to delete this supplier schedule? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setScheduleToCancel(null);
        }}
        title="Cancel Supplier Schedule"
        moduleName="Supplier Schedule"
        code={scheduleToCancel?.scheduleCode || scheduleToCancel?.s_code || (scheduleToCancel?.id ? `#${scheduleToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
