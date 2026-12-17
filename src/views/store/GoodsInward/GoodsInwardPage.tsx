import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  FileText,
  DollarSign,
  Clock,
  CheckCircle2,
  Briefcase,
  Ban
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { format } from 'date-fns';
import { AdvancedFilter, FilterResult, FilterHeaderOption } from '@/components/store/advancedFilter';
import { dropdownService } from '@/services/dropdownService';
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
import { storeGoodsInwardService } from '@/services/store/storeServices';
import { useGoodsInwardStore } from '@/store/useGoodsInwardStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  filterKpiCardsByCurrency,
  getDynamicKpiCurrencyOptions,
  isKpiValueCard,
} from '@/utils/kpiCurrencyUtils';

export default function GoodsInwardPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    goodsInwards,
    loading,
    page,
    setPage,
    totalRecords,
    filters,
    setFilters,
    fetchGoodsInwards,
    deleteGoodsInward
  } = useGoodsInwardStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  useEffect(() => {
    const handler = setTimeout(() => {
      if ((filters.searchQuery || '') !== searchTerm) {
        setFilters({ searchQuery: searchTerm });
      }
    }, 400);
    return () => clearTimeout(handler);
  }, [searchTerm, filters.searchQuery, setFilters]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [giToDelete, setGiToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [giToCancel, setGiToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!giToCancel) return;
    try {
      setIsCancelling(true);
      await storeGoodsInwardService.patch(giToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Goods Inward record cancelled successfully');
      setCancelModalOpen(false);
      setGiToCancel(null);
      await fetchGoodsInwards();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel Goods Inward record');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!giToDelete) return;
    try {
      setIsDeleting(true);
      await deleteGoodsInward(giToDelete.id);
      toast.success('Goods Inward record deleted successfully');
      setDeleteModalOpen(false);
      setGiToDelete(null);
    } catch (error) {
      toast.error('Failed to delete Goods Inward record');
    } finally {
      setIsDeleting(false);
    }
  };

  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  const { cards: kpiCards, metrics: kpiMetrics, isLoading: isLoadingKpi } = useKPICards('goods-inward', {
    business_type: 'store',
    from_date: filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : undefined,
    to_date: filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : undefined,
  });

  const dynamicKpiCurrencyOptions = useMemo(
    () => getDynamicKpiCurrencyOptions(kpiCards, kpiMetrics),
    [kpiCards, kpiMetrics]
  );

  const displayKpiCards = useMemo(
    () => filterKpiCardsByCurrency(kpiCards, kpiCurrency),
    [kpiCards, kpiCurrency]
  );

  const renderKpiHeaderRight = (card: any) => {
    if (!isKpiValueCard(card)) return null;

    return (
      <Select value={kpiCurrency} onValueChange={(val) => setKpiCurrency(val || 'ALL')}>
        <SelectTrigger className="h-6 text-[10px] px-2 py-0 font-bold border rounded-md bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:ring-0 focus:ring-offset-0 min-w-[70px] max-w-[100px] shadow-none cursor-pointer">
          <SelectValue placeholder="All" />
        </SelectTrigger>
        <SelectContent className="text-xs min-w-[120px]">
          {dynamicKpiCurrencyOptions.map((c) => (
            <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
              {c.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  const itemsPerPage = 10;

  useEffect(() => {
    fetchGoodsInwards();
  }, [fetchGoodsInwards, page, filters]);

  const handleExport = async () => {
    try {
      await storeGoodsInwardService.export(searchTerm);
      toast.success('Goods Inward records exported successfully');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export Goods Inward records');
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'giDate',
      header: 'GI Date',
      render: (gi: any) => (
        <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-300">
          {new Date(gi.giDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')}
        </span>
      )
    },
    {
      key: 'giCode',
      header: 'Code',
      render: (gi: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/gi/overview/${gi.id}`)}
        >
          {gi.giCode}
        </span>
      )
    },
    {
      key: 'supplierInvoiceNo',
      header: 'Supplier Invoice No.',
      render: (gi: any) => <span className="text-xs text-slate-505 dark:text-slate-400 font-mono">{gi.supplierInvoiceNo}</span>
    },
    {
      key: 'storeName',
      header: 'Store Name',
      render: (gi: any) => <span className="text-xs text-slate-600 font-semibold dark:text-slate-300">{gi.storeName}</span>
    },
    {
      key: 'poCode',
      header: 'PO Code',
      render: (gi: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{gi.poCode}</span>
    },
    {
      key: 'poDate',
      header: 'PO Date',
      render: (gi: any) => (
        <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-300">
          {new Date(gi.poDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')}
        </span>
      )
    },
    {
      key: 'totalValue',
      header: 'Total Value',
      align: 'right',
      render: (gi: any) => (
        <span className="text-xs font-semibold text-slate-905 dark:text-white font-mono">
          {gi.totalValue.toLocaleString()}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (gi: any) => {
        const status = resolveApprovalStatus(gi.raw || gi);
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

  // Fetch Store Master Dropdown from api/configapp/tblstoremaster/dropdown/
  const { data: storeDropdownData } = useQuery({
    queryKey: ['storeMasterDropdownGI'],
    queryFn: async () => {
      try {
        const response: any = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
        const list = Array.isArray(response) ? response : (response?.data?.results || response?.data || response?.results || []);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (err) {
        console.error("Failed to fetch store master dropdown from /api/configapp/tblstoremaster/dropdown/", err);
      }
      try {
        const fb: any = await dropdownService.getStoreMasterDropdown();
        return Array.isArray(fb) ? fb : (fb?.data?.results || fb?.data || fb?.results || []);
      } catch {
        return [];
      }
    }
  });

  const storeFilterOptions = useMemo(() => {
    const raw = storeDropdownData;
    const list = Array.isArray(raw) ? raw : (raw?.results || raw?.data?.results || raw?.data || []);
    return list.map((s: any) => {
      const numId = s.id ?? s.value ?? s.pk ?? s.sm_id ?? (typeof s === 'number' ? s : null);
      const nameVal = (
        s.sm_name ||
        s.name ||
        s.store_name ||
        s.storeName ||
        s.sm_store_name ||
        s.sm_storename ||
        s.label ||
        s.display_name ||
        ''
      ).trim();
      const codeVal = (
        s.sm_code ||
        s.code ||
        s.store_code ||
        s.sm_store_code ||
        s.sm_storecode ||
        ''
      ).trim();

      const labelStr = nameVal && codeVal && nameVal.toLowerCase() !== codeVal.toLowerCase()
        ? `${nameVal} (${codeVal})`
        : (nameVal || codeVal || (numId ? `Store #${numId}` : 'Store'));

      return {
        label: labelStr,
        value: String(numId || s.id)
      };
    });
  }, [storeDropdownData]);

  // Advanced Filter Headers:
  // Strictly removes Code, SC No, PO Code, Total Value, and Status, while keeping Store Name dropdown and Approval Status
  const filterHeaders = useMemo<FilterHeaderOption[]>(() => [
    { key: 'giDate', label: 'GI Date', type: 'date' },
    { key: 'supplierInvoiceNo', label: 'Supplier Invoice No.', type: 'text' },
    {
      key: 'store_id',
      label: 'Store Name',
      type: 'select',
      options: storeFilterOptions,
    },
    { key: 'poDate', label: 'PO Date', type: 'date' },
  ], [storeFilterOptions]);

  const actions = (gi: any) => {
    const rawData = gi.raw || gi;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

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
              <DropdownMenuLabel className="dark:text-slate-200">GI Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/gi/overview/${gi.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem 
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
                onClick={() => navigate(`/store/gi/edit/${gi.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit GI
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setGiToCancel(gi);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel Goods Inward
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setGiToDelete(gi);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Record
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const totalValue = useMemo(() => {
    return goodsInwards.reduce((sum, gi) => sum + (gi.totalValue || 0), 0);
  }, [goodsInwards]);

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
              <BreadcrumbPage>Goods Inward</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Goods Inward Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} RECORDS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                includeApprovalStatus={true}
                onApply={(res: FilterResult) => {
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  const store_id = res.selectedField === 'store_id' ? (res.searchValue || '') : (res.filters?.store_id || undefined);
                  const supplierInvoiceNo = res.selectedField === 'supplierInvoiceNo' ? (res.searchValue || '') : (res.filters?.supplierInvoiceNo || undefined);

                  setFilters({
                    dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                    dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                    store_id: store_id && store_id !== 'all' ? store_id : undefined,
                    storeId: store_id && store_id !== 'all' ? store_id : undefined,
                    supplierInvoiceNo: supplierInvoiceNo || undefined,
                    approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                  });
                }}
                onReset={() => {
                  setFilters({
                    dateFrom: undefined,
                    dateTo: undefined,
                    store_id: undefined,
                    storeId: undefined,
                    supplierInvoiceNo: undefined,
                    approvalstatus: undefined,
                  });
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
      <div className="mt-6 mb-6">
        <KPICardGrid cards={displayKpiCards} isLoading={isLoadingKpi} renderCardHeaderRight={renderKpiHeaderRight} />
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
                placeholder="Search by code, store or invoice no..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/gi/create')}
              >
                <Plus className="h-4 w-4" /> Create GI
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={goodsInwards}
            actions={actions}
            page={page}
            pageSize={itemsPerPage}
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
          setGiToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Goods Inward Record"
        description="Are you sure you want to delete this goods inward record? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setGiToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Goods Inward"
        description="Are you sure you want to cancel this goods inward record? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
