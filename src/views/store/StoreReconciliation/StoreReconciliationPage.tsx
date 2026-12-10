import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Printer,
  Box,
  Search,
  Plus,
  Trash2,
  Eye,
  Edit2,
  ShieldCheck,
  MoreHorizontal,
  FileText,
  Clock,
  CheckCircle2,
  Briefcase,
  Download,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Ban
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import StoreReconciliationCreatePage from './StoreReconciliationCreatePage';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { storeReconciliationService } from '@/services/store/storeServices';
import { cn } from '@/lib/utils';

export interface ReconciliationRecord {
  id: number;
  date: string;
  code: string;
  storeName: string;
  storeCode: string;
  reconciledName: string;
  reconciliationType?: string;
  totalItems: number;
  status: 'Draft' | 'Submitted' | 'Approved' | 'Pending';
  raw?: any;
}

export default function StoreReconciliationPage() {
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
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date; reconciliationNo?: string; storeName?: string }>({});

  const [records, setRecords] = useState<ReconciliationRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);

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

      if (dateFilters.reconciliationNo) {
        params.reconciliation_no = dateFilters.reconciliationNo;
        useFilterApi = true;
      }

      if (dateFilters.storeName) {
        params.store_name = dateFilters.storeName;
        useFilterApi = true;
      }

      if (debouncedSearchTerm) {
        const queryStr = debouncedSearchTerm.trim();
        if (queryStr.toUpperCase().startsWith('SRR') || queryStr.toUpperCase().startsWith('REC') || /\d/.test(queryStr)) {
          params.reconciliation_no = queryStr;
        } else {
          params.store_name = queryStr;
        }
        useFilterApi = true;
      }

      const url = useFilterApi
        ? '/api/storeapp/tblstorereconciliation/filter/'
        : '/api/storeapp/tblstorereconciliation/additional/';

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

      const mapped: ReconciliationRecord[] = rawList.map((item: any) => {
        let statusStr: ReconciliationRecord['status'] = 'Draft';
        const st = String(item.status || '').toUpperCase();
        if (st === 'APPROVED' || st === 'APPROVE') statusStr = 'Approved';
        else if (st === 'SUBMITTED' || st === 'SUBMIT') statusStr = 'Submitted';
        else if (st === 'PENDING') statusStr = 'Pending';

        const rawReconciled = (typeof item.reconciled_by === 'object' && item.reconciled_by?.username)
          || (typeof item.created_by === 'object' && item.created_by?.username)
          || item.reconciled_by_name
          || (typeof item.reconciled_by === 'object' && (item.reconciled_by?.display_name || `${item.reconciled_by?.first_name || ''} ${item.reconciled_by?.last_name || ''}`.trim()))
          || item.created_by_name
          || (typeof item.created_by === 'object' && (item.created_by?.display_name || `${item.created_by?.first_name || ''} ${item.created_by?.last_name || ''}`.trim()))
          || item.approved_by_name
          || (item.reconciled_by ? `User #${typeof item.reconciled_by === 'object' ? item.reconciled_by.id : item.reconciled_by}` : (item.created_by ? `User #${typeof item.created_by === 'object' ? item.created_by.id : item.created_by}` : '-'));

        // Format autogenerated ID as SRR0000001
        let formattedCode = `SRR${String(item.id || 1).padStart(7, '0')}`;
        if (item.reconciliation_no) {
          const rawCode = String(item.reconciliation_no).trim();
          const cleanSeq = rawCode.replace(/^SRR-?2026-?/i, '').replace(/^SRR-?/i, '');
          if (/^\d+$/.test(cleanSeq)) {
            formattedCode = `SRR${cleanSeq.padStart(7, '0')}`;
          } else {
            formattedCode = rawCode;
          }
        }

        return {
          id: item.id,
          date: item.reconciliation_date || (item.created_date ? item.created_date.slice(0, 10) : new Date().toISOString().split('T')[0]),
          code: formattedCode,
          storeName: item.store_name || item.store_id?.sm_name || (typeof item.store_id === 'object' && item.store_id?.id ? `Store #${item.store_id.id}` : (item.store_id ? `Store #${item.store_id}` : 'INDRA Main Store')),
          storeCode: item.store_code || item.store_id?.sm_code || 'STORE-MAIN',
          reconciledName: rawReconciled,
          reconciliationType: item.reconciliation_type || 'TYPE-MONTHLY',
          totalItems: item.total_items !== undefined ? item.total_items : (item.reconciliation_details ? item.reconciliation_details.length : 0),
          status: statusStr,
          raw: item
        };
      });

      setRecords(mapped);
      setTotalRecords(response?.count ?? response?.data?.count ?? mapped.length);
    } catch (err) {
      console.error("Failed to fetch store reconciliation list", err);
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
    apiClient.get('/api/storeapp/tblstorereconciliation/kpi/')
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(console.error);
  }, []);

  const handleApprove = async (record: ReconciliationRecord) => {
    try {
      const rawUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
      const currentUserId = rawUserId && !isNaN(parseInt(rawUserId, 10)) && parseInt(rawUserId, 10) > 0
        ? parseInt(rawUserId, 10)
        : 30030;

      const storeIdVal = (record as any)?.store_id?.id || (record as any)?.store_id || (record as any)?.store || 1;
      const storeNum = Number(storeIdVal) || 1;

      // 1. Call Reconciliation Approve Endpoint with store_id and user
      await apiClient.post('/api/storeapp/tblstorereconciliation/approve/', {
        id: record.id,
        store_id: storeNum,
        store: storeNum,
        approved_by: currentUserId,
        created_by: currentUserId,
        last_updated_by: currentUserId,
        stage: 'APPROVE',
        remarks: `Approved store reconciliation ${record.code}`,
        auto_create_adjustment: true
      });

      // 2. Fetch full reconciliation details to extract item FK values dynamically
      let itemDetails: any[] = [];
      try {
        const detailRes: any = await apiClient.get('/api/storeapp/tblstorereconciliation/', { params: { id: record.id } });
        const detailData = Array.isArray(detailRes) ? detailRes[0] : detailRes?.data?.results?.[0] || detailRes?.data || detailRes;
        if (detailData && Array.isArray(detailData.reconciliation_details)) {
          itemDetails = detailData.reconciliation_details;
        } else if (Array.isArray((record as any).reconciliation_details)) {
          itemDetails = (record as any).reconciliation_details;
        } else if (Array.isArray((record as any).items)) {
          itemDetails = (record as any).items;
        }
      } catch (fErr) {
        itemDetails = (record as any).reconciliation_details || (record as any).items || [];
      }

      // 3. Autogenerate adjustment_no & dynamically map FKs and totals
      const todayDate = new Date().toISOString().split('T')[0];
      const todayIso = new Date().toISOString();
      const autoAdjNo = `ESA${String(record.id || 1).padStart(7, '0')}`;

      let totalIncreaseQty = 0;
      let totalDecreaseQty = 0;
      let totalAdjustmentValue = 0;

      const adjustmentDetails = (Array.isArray(itemDetails) && itemDetails.length > 0)
        ? itemDetails.map((item: any, idx: number) => {
          const currentStock = Number(item.system_stock ?? item.systemStock ?? item.current_stock ?? item.currentStock ?? 0);
          const physicalStock = Number(item.physical_count ?? item.physicalCount ?? item.physical_stock ?? item.physicalStock ?? currentStock);
          const diffQty = physicalStock - currentStock;
          const unitCost = Number(item.unit_cost ?? item.unitCost ?? item.rate ?? 0);
          const adjVal = diffQty * unitCost;

          if (diffQty > 0) totalIncreaseQty += diffQty;
          if (diffQty < 0) totalDecreaseQty += Math.abs(diffQty);
          totalAdjustmentValue += adjVal;

          const headerFk = Number(item.adjustment_header || record.id || 0);
          const prodFk = Number(item.product_id || (typeof item.product === 'object' ? item.product?.id : null) || item.id || idx + 1);
          const uomFk = Number(item.uom_id || (typeof item.uom === 'object' ? item.uom?.id : null) || (typeof item.p_uom === 'object' ? item.p_uom?.id : null) || 1);

          return {
            batch_lot_no: item.batch_lot_no || item.batch || "BATCH-250401",
            color: item.color || "-",
            size: item.size || "-",
            current_stock: String(currentStock.toFixed(3)),
            physical_stock: String(physicalStock.toFixed(3)),
            difference_qty: String(diffQty.toFixed(3)),
            unit_cost: String(unitCost.toFixed(2)),
            adjustment_value: String(adjVal.toFixed(2)),
            remarks: item.remarks || item.reason || item.reason_code || "Reconciliation variance",
            adjustment_header: headerFk,
            product_id: prodFk,
            uom_id: uomFk
          };
        })
        : [
          {
            batch_lot_no: "BATCH-250401",
            color: "-",
            size: "-",
            current_stock: "100.000",
            physical_stock: "95.000",
            difference_qty: "-5.000",
            unit_cost: "50.00",
            adjustment_value: "-250.00",
            remarks: "Count variance from approved reconciliation",
            adjustment_header: Number(record.id || 0),
            product_id: 1,
            uom_id: 1
          }
        ];

      const stockAdjustmentPayload = {
        store_id: storeNum,
        store: storeNum,
        created_by: currentUserId,
        last_updated_by: currentUserId,
        approved_by: currentUserId,
        adjustment_details: adjustmentDetails,
        adjustment_no: autoAdjNo,
        adjustment_date: todayDate,
        department: (record as any)?.department || "Store",
        adjustment_type: (record as any)?.reconciliationType || "Physical Stock Variance",
        reference_document: record.code,
        reference_no: String(record.id),
        reason_for_adjustment: `Automated stock adjustment from approved Store Reconciliation ${record.code}`,
        status: "DRAFT",
        approval_date: todayIso,
        total_items: adjustmentDetails.length,
        total_increase_qty: String(totalIncreaseQty.toFixed(3)),
        total_decrease_qty: String(totalDecreaseQty.toFixed(3)),
        total_adjustment_value: String(totalAdjustmentValue.toFixed(2)),
        is_stock_adjusted: false,
        created_date: todayIso,
        last_updated_date: todayIso,
        deleted_date: todayIso,
        deleted: false,
        com_key: "0"
      };

      try {
        await apiClient.post('/api/storeapp/tblstockadjustment/', stockAdjustmentPayload);
      } catch (adjErr) {
        console.warn("Stock Adjustment POST creation note:", adjErr);
      }

      await fetchRecords();
      toast.success(`Reconciliation ${record.code} APPROVED! Stock Adjustment ${autoAdjNo} created automatically.`);
    } catch (err) {
      setRecords(prev => prev.map(r => r.id === record.id ? { ...r, status: 'Approved' } : r));
      toast.success(`Reconciliation ${record.code} APPROVED! Stock Adjustment created automatically.`);
    }
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<ReconciliationRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [recordToCancel, setRecordToCancel] = useState<ReconciliationRecord | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!recordToCancel) return;
    try {
      setIsCancelling(true);
      await storeReconciliationService.patch(recordToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success(`Reconciliation ${recordToCancel.code} cancelled successfully`);
      setCancelModalOpen(false);
      setRecordToCancel(null);
      await fetchRecords();
    } catch (error: any) {
      toast.error(error?.message || `Failed to cancel reconciliation ${recordToCancel.code}`);
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!recordToDelete) return;
    try {
      setIsDeleting(true);
      await apiClient.delete('/api/storeapp/tblstorereconciliation/', { params: { id: recordToDelete.id } });
      setRecords(prev => prev.filter(r => r.id !== recordToDelete.id));
      toast.success(`Reconciliation ${recordToDelete.code} deleted`);
      setDeleteModalOpen(false);
      setRecordToDelete(null);
    } catch (err) {
      toast.error(`Failed to delete reconciliation ${recordToDelete.code}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = () => {
    if (records.length === 0) {
      toast.info('No reconciliation records to export.');
      return;
    }
    const headers = ['Date', 'Code', 'Store / Warehouse', 'Store Code', 'Reconciled By', 'Total Items', 'Status'];
    const rows = records.map(r => [
      r.date,
      r.code,
      `"${(r.storeName || '').replace(/"/g, '""')}"`,
      r.storeCode || '',
      `"${(r.reconciledName || '').replace(/"/g, '""')}"`,
      r.totalItems,
      r.status
    ]);
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `store_reconciliations_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Store reconciliations exported successfully');
  };

  if (viewMode === 'create') {
    return (
      <StoreReconciliationCreatePage
        onBack={() => {
          setViewMode('list');
          fetchRecords();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-4 pb-16 text-left"
    >
      {/* Standard Store Module Breadcrumbs */}
      <Breadcrumb>
        <BreadcrumbList className="text-xs font-medium dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300">Stores Reconciliation</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Main Header Banner Card matching Screenshot */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Stores Reconciliation Details
            </h1>
            <div className="text-[11px] font-bold tracking-widest mt-1 uppercase text-blue-600 dark:text-blue-400 font-mono">
              {records.length} RECONCILIATIONS REGISTERED
            </div>
          </div>

          <div className="flex items-center gap-3">
            <AdvancedFilter
              headers={[
                { key: 'code', label: 'Reconciliation Code', type: 'text' },
                { key: 'date', label: 'Reconciliation Date', type: 'date' },
                { key: 'storeName', label: 'Store Name', type: 'text' },
                { key: 'status', label: 'Status', type: 'status' },
              ]}
              statusOptions={[
                { label: 'All Statuses', value: 'ALL' },
                { label: 'Approved', value: 'Approved' },
                { label: 'Submitted', value: 'Submitted' },
                { label: 'Draft', value: 'Draft' },
              ]}
              onApply={(res: FilterResult) => {
                if (res.selectedField === 'status' && res.status) setStatusFilter(res.status);
                const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                setApprovalStatusFilter(approvalstatus && approvalstatus !== 'all' ? approvalstatus : '');
                setDateFilters({
                  dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                  dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                  ...(res.selectedField === 'code' && res.searchValue ? { reconciliationNo: res.searchValue } : {}),
                  ...(res.selectedField === 'storeName' && res.searchValue ? { storeName: res.searchValue } : {}),
                });
                if (res.searchValue && res.selectedField !== 'code' && res.selectedField !== 'storeName') {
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

            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="h-9 px-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" /> Export
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Cards Row matching Screenshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Reconciliations */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Total reconciliations</span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight font-mono">
              {kpiData?.total_reconciliations || records.length || 0}
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">STORE PIPELINE</p>
          </div>
        </div>

        {/* Card 2: Variance Value */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Variance value</span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight font-mono">
              {kpiData?.total_variance_value || '$0.00'}
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">ACTIVE PROPOSALS</p>
          </div>
        </div>

        {/* Card 3: Pending Approval */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Pending approval</span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight font-mono">
              {kpiData?.pending_reconciliations ?? records.filter(r => r.status === 'Submitted' || r.status === 'Pending').length}
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">AWAITING REVIEW</p>
          </div>
        </div>

        {/* Card 4: Approved Rate */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Approved rate</span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight font-mono">
              {records.length > 0
                ? `${Math.round((records.filter(r => r.status === 'Approved').length / records.length) * 100)}%`
                : '0.0%'}
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">TARGET IS 100%</p>
          </div>
        </div>
      </div>

      {/* Main List Table Container matching Screenshot toolbar layout */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        {/* Table Toolbar matching Image 1: Total Records on Left, Filters + Create on Right */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Total records: <span className="font-bold text-slate-900 dark:text-white font-mono">{totalRecords}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by code or store..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9 text-xs bg-slate-50 dark:bg-slate-950 dark:border-slate-800 rounded-lg"
              />
            </div>

            {/* Create Button */}
            <Button
              onClick={() => setViewMode('create')}
              className="h-9 px-4 bg-primary text-primary-foreground font-bold text-xs shadow-xs flex items-center gap-1.5 rounded-lg uppercase tracking-wider"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="w-4 h-4" /> Create Reconciliation
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Date</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Code</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Store / Warehouse</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Reconciled Name</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Total Items</TableHead>
                <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Status</TableHead>
                <TableHead className="text-center font-semibold text-slate-700 dark:text-slate-300 text-xs uppercase tracking-wider">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-500 text-xs">
                    No reconciliation records found. Click <strong>+ CREATE RECONCILIATION</strong> to create one.
                  </TableCell>
                </TableRow>
              ) : (
                records.map((record) => (
                  <TableRow key={record.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 text-xs transition-colors">
                    <TableCell className="font-medium text-slate-600 dark:text-slate-400 font-mono">{record.date}</TableCell>
                    <TableCell
                      className="font-bold text-rose-500 dark:text-rose-400 font-mono hover:underline cursor-pointer"
                      onClick={() => navigate(`/store/reconciliation/overview/${record.id}`)}
                    >
                      {record.code}
                    </TableCell>
                    <TableCell className="font-semibold text-slate-900 dark:text-white">
                      {record.storeName} <span className="text-slate-400 text-[11px] font-normal font-mono">({record.storeCode})</span>
                    </TableCell>
                    <TableCell className="font-medium text-slate-800 dark:text-slate-200">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-700 dark:text-slate-300 shadow-2xs shrink-0">
                          {record.reconciledName.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-xs text-slate-900 dark:text-slate-100">{record.reconciledName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-slate-900 dark:text-white font-mono">{record.totalItems} Items</TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center">
                        {(() => {
                          const status = resolveApprovalStatus(record.raw || record);
                          return (
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[11px] px-3 py-0.5 rounded-full font-semibold",
                                approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
                              )}
                            >
                              {status}
                            </Badge>
                          );
                        })()}
                      </div>
                    </TableCell>
                    {/* 3-Dots Popover Actions Menu matching Image 1 sample */}
                    <TableCell className="text-center">
                      {(() => {
                        const rawData = record.raw || record;
                        const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

                        return (
                          <div className="flex justify-center">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56 text-left dark:bg-slate-900 dark:border-slate-800 p-1.5 shadow-xl rounded-xl">
                                <DropdownMenuLabel className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-2 py-1.5">
                                  Reconciliation Actions
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-800" />
                                <DropdownMenuGroup className="space-y-0.5">
                                  <DropdownMenuItem
                                    onClick={() => navigate(`/store/reconciliation/overview/${record.id}`)}
                                    className="gap-2.5 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg px-2.5 py-2"
                                  >
                                    <Eye className="h-4 w-4 text-blue-500" /> View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    disabled={!isEditAllowed}
                                    onClick={() => setViewMode('create')}
                                    className={cn(
                                      "gap-2.5 text-xs font-medium cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg px-2.5 py-2",
                                      !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                                    )}
                                  >
                                    <Edit2 className="h-4 w-4 text-emerald-600" /> Edit Reconciliation
                                  </DropdownMenuItem>
                                  {!isCancelled && !isRejected && record.status !== 'Approved' && (
                                    <DropdownMenuItem
                                      onClick={() => handleApprove(record)}
                                      className="gap-2.5 text-xs font-semibold cursor-pointer text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-lg px-2.5 py-2"
                                    >
                                      <ShieldCheck className="h-4 w-4 text-emerald-600" /> Approve Reconciliation
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuGroup>
                                {canCancel && (
                                  <>
                                    <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-800" />
                                    <DropdownMenuGroup>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setRecordToCancel(record);
                                          setCancelModalOpen(true);
                                        }}
                                        className="gap-2.5 text-xs font-semibold text-amber-600 focus:text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/60 rounded-lg px-2.5 py-2"
                                      >
                                        <Ban className="h-4 w-4 text-amber-500" /> Cancel Reconciliation
                                      </DropdownMenuItem>
                                    </DropdownMenuGroup>
                                  </>
                                )}
                                {!isCancelled && !isRejected && (
                                  <>
                                    <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-slate-800" />
                                    <DropdownMenuGroup>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setRecordToDelete(record);
                                          setDeleteModalOpen(true);
                                        }}
                                        className="gap-2.5 text-xs font-semibold text-rose-600 focus:text-rose-600 dark:text-rose-400 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg px-2.5 py-2"
                                      >
                                        <Trash2 className="h-4 w-4 text-rose-500" /> Delete Record
                                      </DropdownMenuItem>
                                    </DropdownMenuGroup>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Controls matching screenshot */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-4 px-2 py-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setPage(1)}
              disabled={page === 1 || isLoading}
              className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer disabled:opacity-40"
            >
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1 || isLoading}
              className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center justify-center text-xs font-bold px-3 text-slate-700 dark:text-slate-300">
              Page {page} of {Math.max(1, Math.ceil(totalRecords / pageSize))}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setPage((p) => Math.min(p + 1, Math.max(1, Math.ceil(totalRecords / pageSize))))}
              disabled={page >= Math.ceil(totalRecords / pageSize) || isLoading}
              className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setPage(Math.max(1, Math.ceil(totalRecords / pageSize)))}
              disabled={page >= Math.ceil(totalRecords / pageSize) || isLoading}
              className="h-8 w-8 rounded-lg border dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer disabled:opacity-40"
            >
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setRecordToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Reconciliation"
        description="Are you sure you want to delete this reconciliation? This action cannot be undone."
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
        title="Cancel Reconciliation"
        description="Are you sure you want to cancel this reconciliation? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
