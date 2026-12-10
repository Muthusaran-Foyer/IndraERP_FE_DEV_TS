import { useState, useMemo, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Building2,
  Calendar,
  ArrowLeft,
  Save,
  FileText,
  Clock,
  CheckCircle2,
  Briefcase,
  Ban
} from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { handleDeleteResponseToast, resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { yepService } from '@/services/store/yepService';
import { storeMasterService } from '@/services/config/storeMasterService';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';

export interface ReconciliationItem {
  itemCode: string;
  description: string;
  uom: string;
  systemQty: number;
  physicalQty: number;
  unitPrice: number;
  reasonCode: string;
}

export interface YepRecord {
  id: string;
  storeId?: number;
  documentCode: string;
  fiscalYear: string;
  warehouseLocation: string;
  auditClosingDate: string;
  preparedBy: string;
  auditStatus: 'Verified' | 'In Progress' | 'Draft' | 'Closed' | string;
  executiveRemarks: string;
  systemBookValue: number;
  physicalCountValue: number;
  items: ReconciliationItem[];
  rawHeader?: any;
}

export default function YepPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<'list' | 'create'>('list');
  const [yepList, setYepList] = useState<YepRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filterState, setFilterState] = useState<{
    searchQuery?: string;
    dateFrom?: string;
    dateTo?: string;
    approvalstatus?: string;
    yepCode?: string;
  }>({});

  // Debounce search input by 500ms to decouple typing from network API queries
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== (filterState.searchQuery || '')) {
        setPage(1);
        setFilterState(prev => ({ ...prev, searchQuery: searchTerm || undefined }));
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm, filterState.searchQuery]);

  const fetchYepList = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page };
      if (filterState.dateFrom) params.start_date = filterState.dateFrom;
      if (filterState.dateTo) params.end_date = filterState.dateTo;
      if (filterState.searchQuery) params.search = filterState.searchQuery;
      if (filterState.approvalstatus) params.approvalstatus = filterState.approvalstatus;
      if (filterState.yepCode) params.yep_code = filterState.yepCode;

      const result = await yepService.getYepRecords(params);
      setYepList(result.records);
      setTotalRecords(result.count);
    } catch (error) {
      console.error('Failed to fetch YEP list:', error);
      toast.error('Failed to fetch YEP records from server');
    } finally {
      setLoading(false);
    }
  }, [page, filterState]);

  useEffect(() => {
    fetchYepList();
  }, [fetchYepList]);

  const [kpiData, setKpiData] = useState<any>(null);
  useEffect(() => {
    apiClient.get('/api/storeapp/tblyepstore/kpi/')
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(console.error);
  }, []);

  // Create / Edit Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [storeOptions, setStoreOptions] = useState<{ id: number; store_name: string }[]>([]);
  const [formData, setFormData] = useState({
    storeId: 0,
    documentCode: '',
    fiscalYear: '',
    warehouseLocation: '',
    auditClosingDate: new Date().toISOString().split('T')[0],
    preparedBy: '',
    auditStatus: 'Draft' as string,
    executiveRemarks: '',
  });

  const [userOptions, setUserOptions] = useState<{ id: number; display_name: string }[]>([]);

  useEffect(() => {
    const loadStores = async () => {
      try {
        const res = await storeMasterService.getStores(1, '');
        if (res && Array.isArray(res.results)) {
          setStoreOptions(res.results.map((s: any) => ({
            id: s.id,
            store_name: s.sm_name || s.store_name || s.name || `Store #${s.id}`
          })));
        }
      } catch (err) {
        console.error('Failed to fetch stores for dropdown:', err);
      }
    };

    const loadUsers = async () => {
      try {
        const res = await dropdownService.getSalesPersons();
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        if (Array.isArray(list)) {
          setUserOptions(list.map((u: any) => ({
            id: u.id,
            display_name: u.display_name || u.username || `User #${u.id}`
          })));
        }
      } catch (err) {
        console.error('Failed to fetch users for dropdown:', err);
      }
    };

    loadStores();
    loadUsers();
  }, []);

  const [reconciliationItems, setReconciliationItems] = useState<ReconciliationItem[]>([]);

  const resetForm = () => {
    setEditingId(null);
    const defaultStore = storeOptions[0];
    setFormData({
      storeId: defaultStore ? defaultStore.id : 0,
      documentCode: '',
      fiscalYear: '',
      warehouseLocation: defaultStore ? defaultStore.store_name : '',
      auditClosingDate: new Date().toISOString().split('T')[0],
      preparedBy: '',
      auditStatus: 'Draft',
      executiveRemarks: '',
    });
    setReconciliationItems([]);
  };

  const handleEditYep = (yep: YepRecord) => {
    setEditingId(yep.id);
    setFormData({
      storeId: yep.storeId || 0,
      documentCode: yep.documentCode,
      fiscalYear: yep.fiscalYear,
      warehouseLocation: yep.warehouseLocation,
      auditClosingDate: yep.auditClosingDate,
      preparedBy: yep.preparedBy,
      auditStatus: yep.auditStatus,
      executiveRemarks: yep.executiveRemarks,
    });
    setReconciliationItems(yep.items || []);
    setViewMode('create');
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [yepToDelete, setYepToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [yepToCancel, setYepToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!yepToCancel) return;
    try {
      setIsCancelling(true);
      await yepService.patch(yepToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('YEP Record cancelled successfully');
      setCancelModalOpen(false);
      setYepToCancel(null);
      fetchYepList();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel YEP record');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!yepToDelete) return;
    try {
      setIsDeleting(true);
      await yepService.deleteYep(yepToDelete.id);
      toast.success('YEP Record deleted successfully');
      setDeleteModalOpen(false);
      setYepToDelete(null);
      fetchYepList();
    } catch (error) {
      console.error('Failed to delete YEP record:', error);
      toast.error('Failed to delete YEP record');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddRowItem = () => {
    setReconciliationItems(prev => [
      ...prev,
      {
        itemCode: '',
        description: '',
        uom: '',
        systemQty: 0,
        physicalQty: 0,
        unitPrice: 0,
        reasonCode: '',
      },
    ]);
  };

  const handleRemoveRowItem = (index: number) => {
    setReconciliationItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleRowItemChange = (index: number, field: keyof ReconciliationItem, value: any) => {
    setReconciliationItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  // Calculations for Reconciliation Items
  const reconciliationTotals = useMemo(() => {
    let systemQty = 0;
    let physicalQty = 0;
    let systemValuation = 0;
    let physicalValuation = 0;

    reconciliationItems.forEach(item => {
      systemQty += item.systemQty;
      physicalQty += item.physicalQty;
      systemValuation += item.systemQty * item.unitPrice;
      physicalValuation += item.physicalQty * item.unitPrice;
    });

    const variance = physicalQty - systemQty;
    const valuationImpact = physicalValuation - systemValuation;

    return {
      systemQty,
      physicalQty,
      variance,
      systemValuation,
      physicalValuation,
      valuationImpact,
    };
  }, [reconciliationItems]);

  const handleSaveYep = async () => {
    if (editingId) {
      try {
        const currentRecord = yepList.find(y => y.id === editingId);
        const raw = currentRecord?.rawHeader || {};
        const payload = {
          ...raw,
          id: Number(editingId),
          yep_code: formData.documentCode,
          fiscal_year: formData.fiscalYear,
          audit_closing_date: formData.auditClosingDate,
          prepared_by_auditor: formData.preparedBy,
          audit_status: formData.auditStatus,
          closing_remarks: formData.executiveRemarks,
          store_id: Number(formData.storeId) || raw.store_id || 0,
        };
        await yepService.updateYep(payload);
        toast.success('YEP Record updated successfully');
        fetchYepList();
        setViewMode('list');
      } catch (error) {
        console.error('Failed to update YEP record:', error);
        toast.error('Failed to update YEP record');
      }
    } else {
      try {
        const payload = {
          store_id: Number(formData.storeId) || 0,
          fiscal_year: formData.fiscalYear,
          audit_closing_date: formData.auditClosingDate,
          prepared_by_auditor: formData.preparedBy,
          closing_remarks: formData.executiveRemarks,
        };
        await yepService.createYep(payload);
        toast.success('New YEP Record created successfully');
        fetchYepList();
        setViewMode('list');
      } catch (error) {
        console.error('Failed to create YEP record:', error);
        toast.error('Failed to create YEP record');
      }
    }
  };

  const filteredYepList = useMemo(() => {
    return yepList.filter(y => {
      const query = (searchTerm || filterState.searchQuery || '').toLowerCase();
      if (query) {
        const matchesCode = y.documentCode.toLowerCase().includes(query);
        const matchesWarehouse = y.warehouseLocation.toLowerCase().includes(query);
        const matchesAuditor = y.preparedBy.toLowerCase().includes(query);
        const matchesYear = y.fiscalYear.toLowerCase().includes(query);
        if (!matchesCode && !matchesWarehouse && !matchesAuditor && !matchesYear) return false;
      }

      if (filterState.dateFrom) {
        if (new Date(y.auditClosingDate) < new Date(filterState.dateFrom)) return false;
      }
      if (filterState.dateTo) {
        if (new Date(y.auditClosingDate) > new Date(filterState.dateTo)) return false;
      }

      return true;
    });
  }, [yepList, searchTerm, filterState]);

  const handleExportCSV = async () => {
    try {
      const blob = await yepService.exportYepCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yep_records_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported successfully');
    } catch (error) {
      console.error('Failed to export CSV:', error);
      toast.error('Failed to export CSV file');
    }
  };

  const handleApplyDateFilter = async () => {
    if (!fromDate && !toDate) {
      fetchYepList();
      return;
    }
    setLoading(true);
    try {
      const records = await yepService.filterYepRecords(fromDate, toDate);
      setYepList(records);
      toast.success('Filter applied successfully');
    } catch (error) {
      console.error('Failed to apply date filter:', error);
      toast.error('Failed to apply date filter');
    } finally {
      setLoading(false);
    }
  };

  const handleResetDateFilter = () => {
    setFromDate('');
    setToDate('');
    fetchYepList();
    toast.success('Filter reset successfully');
  };

  const statusStyles: Record<string, string> = {
    verified: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    "in progress": "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
    draft: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    closed: "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
  };

  const columns = useMemo<ColumnConfig<YepRecord>[]>(() => [
    {
      key: 'documentCode',
      header: 'YEP Document Code',
      render: (y: YepRecord) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/yep/overview/${y.id}`)}
        >
          {y.documentCode}
        </span>
      )
    },
    {
      key: 'fiscalYear',
      header: 'Fiscal Year',
      render: (y: YepRecord) => <span className="text-xs text-slate-600 font-medium dark:text-slate-350">{y.fiscalYear}</span>
    },
    {
      key: 'warehouseLocation',
      header: 'Warehouse Location',
      render: (y: YepRecord) => <span className="text-xs text-slate-600 font-semibold dark:text-slate-350">{y.warehouseLocation}</span>
    },
    {
      key: 'auditClosingDate',
      header: 'Audit Closing Date',
      render: (y: YepRecord) => (
        <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-350">
          {y.auditClosingDate ? new Date(y.auditClosingDate).toLocaleDateString('en-GB').replace(/\//g, '-') : ''}
        </span>
      )
    },
    {
      key: 'preparedBy',
      header: 'Prepared By / Auditor',
      render: (y: YepRecord) => <span className="text-xs text-slate-500 dark:text-slate-400">{y.preparedBy}</span>
    },
    {
      key: 'systemBookValue',
      header: 'System Book Value',
      align: 'right',
      render: (y: YepRecord) => (
        <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
          €{y.systemBookValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'physicalCountValue',
      header: 'Physical Count Value',
      align: 'right',
      render: (y: YepRecord) => (
        <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
          €{y.physicalCountValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'auditStatus',
      header: 'Audit Status',
      align: 'center',
      render: (y: YepRecord) => (
        <Badge
          variant="outline"
          className={cn(
            "h-6 px-2.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
            statusStyles[y.auditStatus.toLowerCase()] || statusStyles.verified
          )}
        >
          {y.auditStatus}
        </Badge>
      )
    },
    {
      key: 'approvalstatus',
      header: 'Approval Status',
      align: 'center',
      render: (y: YepRecord) => {
        const rawData = y.rawHeader || y;
        const status = resolveApprovalStatus(rawData);
        return (
          <Badge
            variant="outline"
            className={cn(
              "px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize tracking-wider border",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [primaryColor]);

  const actions = (y: YepRecord) => {
    const rawData = y.rawHeader || y;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">YEP Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/yep/overview/${y.id}`)}>
                <Eye className="h-4 w-4 text-blue-600" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
                onClick={() => navigate(`/store/yep/edit/${y.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit YEP
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setYepToCancel(y);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel YEP
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setYepToDelete(y);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete YEP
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
      className="max-w-[1600px] mx-auto space-y-6 pb-12"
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
              <BreadcrumbPage>Year End Processing (YEP)</BreadcrumbPage>
            </BreadcrumbItem>
            {viewMode === 'create' && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{editingId ? 'Edit YEP' : 'Create YEP'}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {viewMode === 'list' ? (
        <>
          {/* Unified Header Card with Date Filter */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Year End Processing (YEP)
                </h2>
                <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
                  {filteredYepList.length} YEP RECORDS REGISTERED
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full lg:w-auto">
                {/* Live Search (Decoupled with Debounce) */}
                <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                  <Input
                    placeholder="Search by code, warehouse, or auditor..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        setPage(1);
                        setFilterState(prev => ({ ...prev, searchQuery: searchTerm || undefined }));
                      }
                    }}
                  />
                </div>

                <AdvancedFilter
                  headers={[
                    { key: 'yepCode', label: 'YEP Code', type: 'text' },
                    { key: 'date', label: 'Closing Date', type: 'date' },
                  ]}
                  onApply={(res: FilterResult) => {
                    const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                    setPage(1);
                    setFilterState({
                      searchQuery: res.selectedField !== 'yepCode' ? (res.searchValue || undefined) : undefined,
                      yepCode: res.selectedField === 'yepCode' ? (res.searchValue || undefined) : undefined,
                      dateFrom: res.dateFrom || undefined,
                      dateTo: res.dateTo || undefined,
                      approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                    });
                  }}
                  onReset={() => {
                    setPage(1);
                    setFilterState({});
                    setFromDate('');
                    setToDate('');
                    setSearchTerm('');
                  }}
                  primaryColor={primaryColor}
                />
                {/* Date Filter Section */}
                <div className="bg-white p-2.5 rounded-xl flex items-end gap-3 dark:bg-slate-800 text-left">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">From Date</label>
                    <Input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-36 h-8 bg-white dark:bg-slate-950 dark:border-slate-800 dark:text-white text-xs cursor-pointer"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">To Date</label>
                    <Input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-36 h-8 bg-white dark:bg-slate-950 dark:border-slate-800 dark:text-white text-xs cursor-pointer"
                    />
                  </div>
                  <Button
                    className="text-white text-xs font-bold px-4 h-8 cursor-pointer"
                    style={{ backgroundColor: primaryColor }}
                    onClick={handleApplyDateFilter}
                  >
                    Apply
                  </Button>
                  <Button
                    variant="outline"
                    className="text-xs font-bold px-3 h-8 cursor-pointer dark:border-slate-700"
                    onClick={handleResetDateFilter}
                  >
                    Reset
                  </Button>
                </div>

                <button
                  onClick={handleExportCSV}
                  className="flex items-center mt-7 gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 " /> Export CSV
                </button>
              </div>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 mb-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                  <FileText className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Total YEP Records</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {kpiData?.total_yep_records || 0}
                </div>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">All time</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                  <Clock className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Pending Audits</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {kpiData?.pending_audits || 0}
                </div>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Awaiting action</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Approved Audits</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {kpiData?.approved_audits || 0}
                </div>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Successfully closed</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
                  <Briefcase className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Total Variance Value</span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {kpiData?.total_variance_value || '$0.0k'}
                </div>
              </div>
              <div className="flex items-end justify-between mt-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Overall impact</span>
              </div>
            </div>
          </div>

          {/* Main Table Grid Card */}
          <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">
            {/* Upper table toolbar */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
              <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
                Total records: {totalRecords}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
                {/* Create YEP Button */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                  <Button
                    className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center cursor-pointer"
                    style={{ backgroundColor: primaryColor }}
                    onClick={() => {
                      navigate('/store/yep/create');
                    }}
                  >
                    <Plus className="h-4 w-4" /> Create YEP
                  </Button>
                </div>
              </div>
            </div>

            <div className="relative">
              <ReusableTable
                columns={columns}
                data={filteredYepList}
                actions={actions}
                loading={loading}
                page={page}
                pageSize={pageSize}
                totalRecords={totalRecords}
                onChangePage={setPage}
                onChangePageSize={setPageSize}
                showRowsPerPage={false}
              />
            </div>
          </div>
        </>
      ) : (
        /* Create YEP Page View */
        <div className="space-y-6">
          {/* Header Action Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setViewMode('list')}
                className="h-9 w-9 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {editingId ? 'Edit Year End Processing (YEP)' : 'Create Year End Processing (YEP)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Annual inventory closing, physical verification count, and stock valuation audit
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setViewMode('list')}
                className="h-9 px-4 text-xs font-bold uppercase tracking-wider dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveYep}
                className="h-9 px-4 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-md"
                style={{ backgroundColor: primaryColor }}
              >
                <Save className="h-4 w-4" /> Save YEP
              </Button>
            </div>
          </div>

          {/* Section 1: General YEP Details (Image 2 design) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm text-left space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">General YEP Details</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Configure audit closing parameters and warehouse details</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {editingId !== null && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">YEP Document Code</label>
                  <Input
                    value={formData.documentCode}
                    disabled={true}
                    className="h-10 text-xs font-mono font-semibold bg-slate-100 dark:bg-slate-800/80 cursor-not-allowed text-slate-500"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Fiscal Closing Year</label>
                <Input
                  value={formData.fiscalYear}
                  onChange={(e) => setFormData({ ...formData, fiscalYear: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-800/50"
                  placeholder="2025 - 2026"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Store Warehouse Location</label>
                {storeOptions.length > 0 ? (
                  <select
                    value={formData.storeId}
                    onChange={(e) => {
                      const selectedId = Number(e.target.value);
                      const selectedStore = storeOptions.find(s => s.id === selectedId);
                      setFormData({
                        ...formData,
                        storeId: selectedId,
                        warehouseLocation: selectedStore ? selectedStore.store_name : ''
                      });
                    }}
                    className="w-full h-10 px-3 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-md font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                  >
                    <option value={0}>Select Store Warehouse</option>
                    {storeOptions.map(s => (
                      <option key={s.id} value={s.id}>{s.store_name}</option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={formData.warehouseLocation}
                    onChange={(e) => setFormData({ ...formData, warehouseLocation: e.target.value })}
                    className="h-10 text-xs bg-slate-50 dark:bg-slate-800/50"
                    placeholder="Central Warehouse - Main Depot"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Audit Closing Date</label>
                <Input
                  type="date"
                  value={formData.auditClosingDate}
                  onChange={(e) => setFormData({ ...formData, auditClosingDate: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-800/50 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Prepared By / Auditor</label>
                {userOptions.length > 0 ? (
                  <select
                    value={formData.preparedBy}
                    onChange={(e) => setFormData({ ...formData, preparedBy: e.target.value })}
                    className="w-full h-10 px-3 text-xs bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-md font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                  >
                    <option value="">Select Auditor / User</option>
                    {userOptions.map((u) => (
                      <option key={u.id} value={u.display_name}>
                        {u.display_name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    value={formData.preparedBy}
                    onChange={(e) => setFormData({ ...formData, preparedBy: e.target.value })}
                    className="h-10 text-xs bg-slate-50 dark:bg-slate-800/50"
                    placeholder="Select or enter Prepared By / Auditor"
                  />
                )}
              </div>

              {editingId !== null && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Audit Status</label>
                  <Input
                    value={formData.auditStatus}
                    disabled={true}
                    className="h-10 text-xs bg-slate-100 dark:bg-slate-800/80 cursor-not-allowed text-slate-500 font-semibold"
                  />
                </div>
              )}

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Executive Closing Remarks</label>
                <Input
                  value={formData.executiveRemarks}
                  onChange={(e) => setFormData({ ...formData, executiveRemarks: e.target.value })}
                  className="h-10 text-xs bg-slate-50 dark:bg-slate-800/50"
                  placeholder="Annual year-end inventory closing count and valuation audit completed."
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setYepToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete YEP Record"
        description="Are you sure you want to delete this YEP record? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setYepToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel YEP"
        description="Are you sure you want to cancel this YEP record? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}

