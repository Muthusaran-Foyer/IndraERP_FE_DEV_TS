import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, NavLink } from 'react-router-dom';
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
  Printer
} from 'lucide-react';
import { format } from 'date-fns';
import { ScheduleFilterPopover, ScheduleFilters } from './ScheduleFilterPopover';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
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
import { cn } from '@/lib/utils';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles, handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { Ban } from 'lucide-react';


export default function TradingSchedulePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scheduleToDelete, setScheduleToDelete] = useState<string | number | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [scheduleToCancel, setScheduleToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [filters, setFilters] = useState<ScheduleFilters>({});
  const [isExporting, setIsExporting] = useState(false);

  const { data: scheduleData, isLoading: loading } = useQuery({
    queryKey: ['trading-schedules', currentPage, searchTerm, filters],
    queryFn: async () => {
      let response: any;
      if (searchTerm) {
        response = await apiClient.get('/api/tradingapp/tblscheduletrading/search/', {
          params: {
            page: currentPage,
            search: searchTerm,
          }
        });
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromVal = filters.from || filters.startDate;
        if (fromVal && String(fromVal).trim()) {
          const trimmed = String(fromVal).trim();
          payload.from = trimmed.includes(':') ? trimmed : `${trimmed} 00:00:00`;
        }

        const toVal = filters.to || filters.endDate;
        if (toVal && String(toVal).trim()) {
          const trimmed = String(toVal).trim();
          payload.to = trimmed.includes(':') ? trimmed : `${trimmed} 23:59:59`;
        }

        const customerVal = filters.customer !== undefined ? filters.customer : filters.customerId;
        if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
          const num = Number(customerVal);
          if (!isNaN(num) && num > 0) {
            payload.customer = num;
          }
        }

        const supplierVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
        if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
          const num = Number(supplierVal);
          if (!isNaN(num) && num > 0) {
            payload.supplier = num;
          }
        }

        const orderVal = filters.order !== undefined ? filters.order : filters.orderId;
        if (orderVal !== undefined && orderVal !== null && orderVal !== '') {
          const num = Number(orderVal);
          if (!isNaN(num) && num > 0) {
            payload.order = num;
          }
        }

        const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
        if (approvalStatusVal && String(approvalStatusVal).trim()) {
          payload.approvalstatus = String(approvalStatusVal).trim();
        }

        const codeVal = filters.code;
        if (codeVal && String(codeVal).trim()) {
          payload.code = String(codeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          response = await tradingScheduleService.filterSchedules(payload);
        } else {
          response = await apiClient.get('/api/tradingapp/tblscheduletrading/additional/', {
            params: {
              page: currentPage,
            }
          });
        }
      }

      const rawList = response?.results || response?.data?.results || (Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []));
      const totalCount = response?.count || response?.total || rawList.length;

      return {
        data: rawList,
        total: totalCount
      };
    }
  });

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('schedule', {
    business_type: 'trading',
    from_date: filters.from ? filters.from.split(' ')[0] : (filters.startDate || undefined),
    to_date: filters.to ? filters.to.split(' ')[0] : (filters.endDate || undefined),
  });

  const data = scheduleData?.data || [];
  const totalRecords = scheduleData?.total || 0;

  const deleteMutation = useMutation({
    mutationFn: async (id: string | number) => {
      return await apiClient.delete('/api/tradingapp/tblscheduletrading/', {
        params: { id }
      });
    },
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Schedule deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['trading-schedules'] });
      setDeleteModalOpen(false);
      setScheduleToDelete(null);
    },
    onError: (error: any) => {
      console.error("Failed to delete schedule", error);
      toast.error(error?.response?.data?.message || error?.message || 'Failed to delete schedule');
    }
  });

  const handleDelete = (id: string | number) => {
    setScheduleToDelete(id);
    setDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (scheduleToDelete != null) {
      deleteMutation.mutate(scheduleToDelete);
    }
  };

  const filtered = data;
  const paginatedSchedules = data;

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (_: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold ">
          {index + 1}
        </span>
      )
    },
    {
      key: 'sh_date',
      header: 'Date',
      width: 120,
      render: (item: any) => (
        <span className="text-xs text-slate-600 font-semibold dark:text-slate-300">
          {item.sh_date ? new Date(item.sh_date).toLocaleDateString('en-GB').replace(/\//g, '-') : '-'}
        </span>
      )
    },
    {
      key: 'sh_code',
      header: 'Schedule code',
      width: 150,
      render: (item: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/schedule/overview/${item.sh_code}`)}
        >
          {item.sh_code || '-'}
        </span>
      )
    },
    {
      key: 'sh_order_id',
      header: 'Order ID',
      width: 120,
      render: (item: any) => (
        <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">
          {typeof item.sh_order_id === 'object' && item.sh_order_id !== null
            ? item.sh_order_id.so_code || item.sh_order_id.id || '-'
            : item.sh_order_id || '-'}
        </span>
      )
    },
    {
      key: 'sh_order_quantity',
      header: 'Order Qty',
      width: 120,
      render: (item: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {item.sh_order_quantity ? Number(item.sh_order_quantity).toFixed(2) : '-'}
        </span>
      )
    },
    {
      key: 'sh_sheduled_quantity',
      header: 'Scheduled Qty',
      width: 120,
      render: (item: any) => (
        <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold border-x dark:border-slate-800 bg-slate-50/10 dark:bg-transparent px-3 py-2">
          {item.sh_sheduled_quantity ? Number(item.sh_sheduled_quantity).toFixed(2) : '-'}
        </span>
      )
    },
    {
      key: 'sh_status',
      header: 'Status',
      width: 130,
      className: 'text-center',
      render: (item: any) => {
        const status = resolveTradingApprovalStatus(item);
        const key = status.toLowerCase();
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-2.5 py-0.5 rounded-full font-semibold border",
              tradingApprovalBadgeStyles[key] || tradingApprovalBadgeStyles['auto approved']
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor, currentPage, pageSize]);

  const actions = (item: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(item);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 text-left dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Schedule actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/schedule/overview/${item.sh_code}`)}>
                <Eye className="h-4 w-4" /> View details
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
                      toast.error("Editing is restricted while schedule is pending approval. Please cancel the schedule to make edits.");
                    } else if (isApproved) {
                      toast.error("Schedule is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/schedule/edit/${item.sh_code}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Schedule is pending approval. Cancel the schedule to make edits."
                      : "Schedule is approved. Editing is disabled."
                    : "Edit"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setScheduleToCancel(item);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel schedule
                </DropdownMenuItem>
              )}

              <DropdownMenuItem className="gap-2 cursor-pointer text-rose-600 dark:text-rose-400 dark:hover:bg-slate-700" onClick={() => handleDelete(item.id)}>
                <Trash2 className="h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const exportFilters: any = {};
      const fromVal = filters.from || filters.startDate;
      if (fromVal && String(fromVal).trim()) {
        const trimmed = String(fromVal).trim();
        exportFilters.from = trimmed.includes(':') ? trimmed : `${trimmed} 00:00:00`;
      }
      const toVal = filters.to || filters.endDate;
      if (toVal && String(toVal).trim()) {
        const trimmed = String(toVal).trim();
        exportFilters.to = trimmed.includes(':') ? trimmed : `${trimmed} 23:59:59`;
      }
      const customerVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
        const num = Number(customerVal);
        if (!isNaN(num) && num > 0) exportFilters.customer = num;
      }
      const supplierVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
        const num = Number(supplierVal);
        if (!isNaN(num) && num > 0) exportFilters.supplier = num;
      }
      const orderVal = filters.order !== undefined ? filters.order : filters.orderId;
      if (orderVal !== undefined && orderVal !== null && orderVal !== '') {
        const num = Number(orderVal);
        if (!isNaN(num) && num > 0) exportFilters.order = num;
      }
      const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (approvalStatusVal && String(approvalStatusVal).trim()) {
        exportFilters.approvalstatus = String(approvalStatusVal).trim();
      }
      if (filters.code && String(filters.code).trim()) {
        exportFilters.code = String(filters.code).trim();
      }

      const blob = await tradingScheduleService.exportSchedules(searchTerm || undefined, exportFilters);

      let extension = 'csv';
      if (blob && (blob.type?.includes('spreadsheet') || blob.type?.includes('excel') || blob.type?.includes('vnd.ms-excel') || blob.type?.includes('vnd.openxmlformats-officedocument.spreadsheetml.sheet'))) {
        extension = 'xlsx';
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trading_schedules_${new Date().toISOString().slice(0, 10)}.${extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Schedules exported successfully');
    } catch (error: any) {
      console.error('Failed to export schedules:', error);
      toast.error(error?.message || 'Failed to export schedules');
    } finally {
      setIsExporting(false);
    }
  };

  const handleAction = (type: string, id: any) => {
    if (type === 'Edit') {
      navigate(`/trading/schedule/edit/${id}`);
    } else if (type === 'Delete') {
      handleDelete(id);
    }
  };

  const handlePrint = () => window.print();

  const hasActiveFilter = Boolean(searchTerm || Object.keys(filters).length > 0);
  const hasDataOrFilter = Boolean(totalRecords > 0 || paginatedSchedules.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} className="flex items-center gap-1 font-bold">Indra</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} className="font-bold">Trading</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-bold">Schedule</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Schedule Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} SCHEDULES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <ScheduleFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> {isExporting ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="mb-2" />

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col mb-6">
        {/* Upper table toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-2 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                <Input
                  placeholder="Search schedules..."
                  className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/schedule/create')}
            >
              <Plus className="h-4 w-4" /> Add Schedule
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedSchedules}
            actions={actions}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={loading}
            showRowsPerPage={false}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>


      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setScheduleToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Delete Schedule"
        description="Are you sure you want to delete this schedule? This action cannot be undone."
        isDeleting={deleteMutation.isPending}
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Schedule"
        code={scheduleToCancel?.sh_code || (scheduleToCancel?.id ? `#${scheduleToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!scheduleToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingScheduleService.updateSchedule(scheduleToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Schedule cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['trading-schedules'] });
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel schedule");
          } finally {
            setIsCancelling(false);
            setScheduleToCancel(null);
          }
        }}
      />
    </motion.div>
  );
}
