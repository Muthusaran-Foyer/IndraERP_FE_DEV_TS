import { useState, useEffect, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Trash2,
  Eye,
  Edit2,
  CheckCircle2,
  MoreHorizontal,
  ArrowLeft,
  FileText,
  Clock,
  Briefcase,
  Download,
  Ban
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { storeStockAdjustmentService } from '@/services/store/storeServices';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';
import StockAdjustmentCreatePage from './StockAdjustmentCreatePage';
import { GenerateStockModal } from '@/components/store/GenerateStockModal';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';

export interface AdjustmentRecord {
  id: number;
  reconciliation_id?: number;
  reconciliationId?: number;
  date: string;
  code: string;
  warehouseName: string;
  warehouseCode: string;
  departmentCode: string;
  adjustmentType: string;
  totalItems: number;
  totalIncreaseQty: number;
  totalDecreaseQty: number;
  adjustmentValue: number;
  status: 'Draft' | 'Validated' | 'Approved' | 'Stock Adjusted';
  store_id?: number;
  items?: any[];
  raw?: any;
}

export default function StockAdjustmentPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [viewMode, setViewMode] = useState<'list' | 'create'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

  // Debounce search input by 500ms to decouple typing from network API queries
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date; adjustmentNo?: string; warehouseName?: string }>({});

  const [records, setRecords] = useState<AdjustmentRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [selectedRecordForUpdate, setSelectedRecordForUpdate] = useState<AdjustmentRecord | null>(null);

  // Fetch list dynamically from backend API targeting /additional/ with pagination
  const fetchRecords = async () => {
    setIsLoading(true);
    try {
      const params: any = { page };
      let useFilterApi = false;

      if (statusFilter && statusFilter !== 'ALL') {
        params.status = statusFilter;
        useFilterApi = true;
      }

      if (approvalStatusFilter && approvalStatusFilter !== 'all') {
        params.approvalstatus = approvalStatusFilter;
        useFilterApi = true;
      }

      if (dateFilters.dateFrom) {
        const fromDateStr = dateFilters.dateFrom.toISOString().split('T')[0];
        params.from = fromDateStr;
        params.start_date = fromDateStr;
        useFilterApi = true;
      }
      if (dateFilters.dateTo) {
        const toDateStr = dateFilters.dateTo.toISOString().split('T')[0];
        params.to = toDateStr;
        params.end_date = toDateStr;
        useFilterApi = true;
      }

      if (dateFilters.adjustmentNo) {
        params.adjustment_no = dateFilters.adjustmentNo;
        useFilterApi = true;
      }

      if (dateFilters.warehouseName) {
        params.store_name = dateFilters.warehouseName;
        useFilterApi = true;
      }

      if (debouncedSearchTerm) {
        const queryStr = debouncedSearchTerm.trim();
        if (queryStr.toUpperCase().startsWith('ADJ') || queryStr.toUpperCase().startsWith('REC') || /\d/.test(queryStr)) {
          params.adjustment_no = queryStr;
        } else {
          params.store_name = queryStr;
        }
        useFilterApi = true;
      }

      const url = useFilterApi
        ? '/api/storeapp/tblstockadjustment/filter/'
        : '/api/storeapp/tblstockadjustment/additional/';

      const response: any = await apiClient.get(url, { params });

      const rawList = Array.isArray(response)
        ? response
        : Array.isArray(response?.data?.items)
          ? response.data.items
          : Array.isArray(response?.items)
            ? response.items
            : Array.isArray(response?.data)
              ? response.data
              : Array.isArray(response?.results)
                ? response.results
                : Array.isArray(response?.data?.results)
                  ? response.data.results
                  : [];

      const mapped: AdjustmentRecord[] = rawList.map((item: any) => {
        const rawStatus = item.status ? String(item.status).replace(/_/g, ' ') : (item.is_stock_adjusted ? 'Stock Adjusted' : 'Draft');
        const statusStr = rawStatus;

        const numItems = Number(item.total_items ?? item.items_count ?? item.items?.length ?? 0);
        const incQty = parseFloat(item.total_increase_qty ?? item.increase_qty ?? 0);
        const decQty = parseFloat(item.total_decrease_qty ?? item.decrease_qty ?? 0);
        const recId = item.reconciliation_id || item.reconciliation || item.store_reconciliation_id || item.reconciliation_header_id || item.reconciliation_id_id;

        // Clean warehouse name: remove any "STORE-MAIN", "(STORE-MAIN)", or "INDRA Main Store" placeholders
        const rawStore =
          item.store_name ||
          item.store?.sm_name ||
          item.store?.name ||
          item.sm_name ||
          (typeof item.store_id === 'object' && item.store_id !== null ? (item.store_id.sm_name || item.store_id.name || item.store_id.store_name) : '') ||
          (item.store_id ? `Store #${item.store_id}` : (item.department || 'Store'));

        let cleanStoreName = String(rawStore || '');
        cleanStoreName = cleanStoreName
          .replace(/\(STORE[- ]?MAIN\)/gi, '')
          .replace(/STORE[- ]?MAIN/gi, '')
          .replace(/INDRA Main Store/gi, 'Store')
          .trim();
        if (!cleanStoreName) cleanStoreName = 'Store';

        return {
          id: item.id,
          reconciliation_id: recId ? Number(recId) : undefined,
          reconciliationId: recId ? Number(recId) : undefined,
          date: item.adjustment_date || (item.created_date ? item.created_date.slice(0, 10) : new Date().toISOString().split('T')[0]),
          code: item.adjustment_no || `ESA${String(item.id || 1).padStart(7, '0')}`,
          warehouseName: cleanStoreName,
          warehouseCode: item.store_code || '',
          departmentCode: item.department || 'DEP-STORES',
          adjustmentType: item.adjustment_type || 'Physical Stock Variance',
          totalItems: numItems,
          totalIncreaseQty: incQty,
          totalDecreaseQty: decQty,
          adjustmentValue: parseFloat(item.total_adjustment_value || 0),
          status: statusStr,
          raw: item
        };
      });

      setRecords(mapped);
      setTotalRecords(response?.count ?? response?.data?.count ?? mapped.length);
    } catch (err) {
      console.error("Failed to fetch stock adjustment list", err);
      setRecords([]);
      setTotalRecords(0);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [debouncedSearchTerm, statusFilter, approvalStatusFilter, dateFilters, page]);

  const [kpiData, setKpiData] = useState<any>(null);
  useEffect(() => {
    apiClient.get('/api/storeapp/tblstockadjustment/kpi/')
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(console.error);
  }, []);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<AdjustmentRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [recordToCancel, setRecordToCancel] = useState<AdjustmentRecord | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!recordToCancel) return;
    try {
      setIsCancelling(true);
      await storeStockAdjustmentService.patch(recordToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success(`Stock Adjustment ${recordToCancel.code} cancelled successfully`);
      setCancelModalOpen(false);
      setRecordToCancel(null);
      await fetchRecords();
    } catch (error: any) {
      toast.error(error?.message || `Failed to cancel stock adjustment ${recordToCancel.code}`);
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!recordToDelete) return;
    try {
      setIsDeleting(true);
      await apiClient.delete('/api/storeapp/tblstockadjustment/', { params: { id: recordToDelete.id } });
      setRecords(prev => prev.filter(r => r.id !== recordToDelete.id));
      toast.success(`Adjustment ${recordToDelete.code} deleted`);
      setDeleteModalOpen(false);
      setRecordToDelete(null);
    } catch (err) {
      toast.error(`Failed to delete adjustment ${recordToDelete.code}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = () => {
    if (records.length === 0) {
      toast.info('No stock adjustment records to export.');
      return;
    }
    const headers = ['Date', 'Adjustment No', 'Warehouse', 'Adjustment Type', 'Total Items', 'Increase Qty', 'Decrease Qty', 'Adjustment Value', 'Status'];
    const rows = records.map(r => [
      r.date,
      r.code,
      `"${(r.warehouseName || '').replace(/"/g, '""')}"`,
      r.adjustmentType,
      r.totalItems,
      r.totalIncreaseQty,
      r.totalDecreaseQty,
      r.adjustmentValue,
      r.status
    ]);
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `stock_adjustments_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Stock adjustments exported successfully');
  };

  const columns = useMemo<ColumnConfig<AdjustmentRecord>[]>(() => [
    {
      key: 'date',
      header: 'Date',
      render: (record: AdjustmentRecord) => (
        <span className="font-medium text-slate-600 dark:text-slate-400 font-mono text-xs">
          {record.date}
        </span>
      )
    },
    {
      key: 'code',
      header: 'Adjustment No',
      render: (record: AdjustmentRecord) => (
        <span
          className="font-bold font-mono hover:underline cursor-pointer text-xs tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/stock-adjustment/overview/${record.id}`)}
        >
          {record.code}
        </span>
      )
    },
    {
      key: 'warehouseName',
      header: 'Warehouse',
      render: (record: AdjustmentRecord) => (
        <span className="font-semibold text-slate-900 dark:text-white text-xs">
          {record.warehouseName}
        </span>
      )
    },
    {
      key: 'adjustmentType',
      header: 'Adjustment Type',
      render: (record: AdjustmentRecord) => (
        <span className="text-slate-600 dark:text-slate-400 font-mono text-xs">
          {record.adjustmentType}
        </span>
      )
    },
    {
      key: 'totalItems',
      header: 'Total Items',
      align: 'center',
      render: (record: AdjustmentRecord) => (
        <Badge variant="outline" className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px]">
          {record.totalItems}
        </Badge>
      )
    },
    {
      key: 'totalIncreaseQty',
      header: 'Increase Qty',
      align: 'right',
      render: (record: AdjustmentRecord) => (
        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 text-xs">
          {record.totalIncreaseQty > 0 ? `+${record.totalIncreaseQty.toFixed(2)}` : '0.00'}
        </span>
      )
    },
    {
      key: 'totalDecreaseQty',
      header: 'Decrease Qty',
      align: 'right',
      render: (record: AdjustmentRecord) => (
        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 text-xs">
          {record.totalDecreaseQty > 0 ? `-${record.totalDecreaseQty.toFixed(2)}` : '0.00'}
        </span>
      )
    },
    {
      key: 'adjustmentValue',
      header: 'Adjustment Value (₹)',
      align: 'right',
      render: (record: AdjustmentRecord) => (
        <span className="font-bold font-mono text-slate-900 dark:text-white text-xs">
          ₹ {record.adjustmentValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (record: AdjustmentRecord) => {
        const status = resolveApprovalStatus(record.raw || record);
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] py-0.5 px-2.5 font-semibold capitalize rounded-full",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor]);

  const actions = (record: AdjustmentRecord) => {
    const rawData = record.raw || record;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-52 text-left dark:bg-slate-800 dark:border-slate-700 p-1.5 shadow-xl rounded-xl">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-2 py-1.5">
                Adjustment Actions
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-700" />
              <DropdownMenuItem
                onClick={() => navigate(`/store/stock-adjustment/overview/${record.id}`)}
                className="gap-2.5 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg px-2.5 py-2"
              >
                <Eye className="h-4 w-4 text-blue-500" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isEditAllowed}
                onClick={() => navigate(`/store/stock-adjustment/edit/${record.id}`)}
                className={cn(
                  "gap-2.5 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg px-2.5 py-2",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
              >
                <Edit2 className="h-4 w-4 text-emerald-600" /> Edit Adjustment
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-700" />
                <DropdownMenuItem
                  onClick={() => {
                    setRecordToCancel(record);
                    setCancelModalOpen(true);
                  }}
                  className="gap-2.5 text-xs font-semibold text-amber-600 focus:text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/60 rounded-lg px-2.5 py-2"
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel Stock Adjustment
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-700" />
                <DropdownMenuItem
                  onClick={() => {
                    setRecordToDelete(record);
                    setDeleteModalOpen(true);
                  }}
                  className="gap-2.5 text-xs font-semibold text-rose-600 focus:text-rose-600 dark:text-rose-400 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg px-2.5 py-2"
                >
                  <Trash2 className="h-4 w-4 text-rose-500" /> Delete Record
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const filterHeaders = useMemo(() => [
    { key: 'code', label: 'Adjustment No', type: 'text' as const },
    { key: 'date', label: 'Adjustment Date', type: 'date' as const },
    { key: 'warehouseName', label: 'Warehouse', type: 'text' as const },
    { key: 'status', label: 'Status', type: 'status' as const },
  ], []);

  if (viewMode === 'create') {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          onClick={() => { setViewMode('list'); fetchRecords(); }}
          className="dark:border-slate-800 text-xs gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Adjustment List
        </Button>
        <StockAdjustmentCreatePage />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-16 text-left"
    >
      {/* Standard Store Module Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList className="text-xs font-bold uppercase">
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbPage className="dark:text-slate-200">Stock Adjustment</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card - Standard Store Module Layout with Filter in Top Right */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Stock Adjustment Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} RECORDS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                includeApprovalStatus={true}
                statusOptions={[
                  { label: 'All Statuses', value: 'ALL' },
                  { label: 'Stock Adjusted', value: 'Stock Adjusted' },
                  { label: 'Validated', value: 'Validated' },
                  { label: 'Draft', value: 'Draft' },
                ]}
                onApply={(res: FilterResult) => {
                  if (res.selectedField === 'status' && res.status) setStatusFilter(res.status);
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  setApprovalStatusFilter(approvalstatus && approvalstatus !== 'all' ? approvalstatus : '');
                  setDateFilters({
                    dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                    dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                    ...(res.selectedField === 'code' && res.searchValue ? { adjustmentNo: res.searchValue } : {}),
                    ...(res.selectedField === 'warehouseName' && res.searchValue ? { warehouseName: res.searchValue } : {}),
                  });
                  if (res.searchValue && res.selectedField !== 'code' && res.selectedField !== 'warehouseName') {
                    setSearchTerm(res.searchValue);
                  }
                }}
                onReset={() => {
                  setStatusFilter('ALL');
                  setApprovalStatusFilter('');
                  setSearchTerm('');
                  setDateFilters({});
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
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Adjustments</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.total_adjustments || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending Adjustments</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.pending_adjustments || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center">
            <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Approved Adjustments</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.approved_adjustments || 0}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Net Adj Value</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.net_adjustment_value || '$0.0k'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
            <Briefcase className="w-6 h-6 text-purple-600 dark:text-purple-400" />
          </div>
        </div>
      </div>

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
                placeholder="Search by code or warehouse..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/stock-adjustment/create')}
              >
                <Plus className="h-4 w-4" /> Create Adjustment
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={records}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            onChangePage={setPage}
            loading={isLoading}
            showRowsPerPage={false}
          />
        </div>
      </div>

      {/* SCN Stock Generation Transaction Form Modal */}
      {selectedRecordForUpdate && (
        <GenerateStockModal
          open={selectedRecordForUpdate !== null}
          onClose={() => setSelectedRecordForUpdate(null)}
          initialRecord={selectedRecordForUpdate}
          initialStockAdjustmentId={selectedRecordForUpdate.id}
          onSuccess={() => {
            setRecords(prev => prev.map(r => r.id === selectedRecordForUpdate.id ? { ...r, status: 'Stock Adjusted' } : r));
            setSelectedRecordForUpdate(null);
            fetchRecords();
          }}
        />
      )}

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setRecordToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Stock Adjustment"
        description="Are you sure you want to delete this stock adjustment? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setRecordToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Stock Adjustment"
        description="Are you sure you want to cancel this stock adjustment? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
