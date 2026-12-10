import { useState, useMemo, useEffect } from 'react';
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
  Tag,
  Briefcase,
  DollarSign,
  Ban
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { storeSupplierPriceListService } from '@/services/store/storeServices';
import { apiClient } from '@/lib/api-client';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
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
import { useStoreSupplierPriceListStore } from '@/store/useStoreSupplierPriceListStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function StoreSupplierPriceListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    priceLists,
    loading,
    page,
    totalRecords,
    filters,
    setFilters,
    setPage,
    fetchPriceLists,
    deletePriceList
  } = useStoreSupplierPriceListStore();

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

  useEffect(() => {
    fetchPriceLists();
  }, [fetchPriceLists, page, filters]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('supplier-pricelist', {
    business_type: 'store',
    from_date: (filters as any)?.dateFrom ? format(new Date((filters as any).dateFrom), 'yyyy-MM-dd') : undefined,
    to_date: (filters as any)?.dateTo ? format(new Date((filters as any).dateTo), 'yyyy-MM-dd') : undefined,
  });

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [plToDelete, setPlToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!plToDelete) return;
    try {
      setIsDeleting(true);
      await deletePriceList(plToDelete.id);
      toast.success('Supplier price list deleted successfully');
      setDeleteModalOpen(false);
      setPlToDelete(null);
    } catch (error) {
      toast.error('Failed to delete price list');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [plToCancel, setPlToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!plToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeSupplierPriceListService.patch(plToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Supplier price list cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setPlToCancel(null);
      fetchPriceLists();
    } catch (error: any) {
      console.error('Failed to cancel supplier price list:', error);
      toast.error(error?.message || 'Failed to cancel supplier price list');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting supplier price lists...');
    try {
      await storeSupplierPriceListService.export(searchTerm);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export supplier price lists:', error);
      toast.error('Failed to export supplier price lists', { id: toastId });
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'priceListCode',
      header: 'Price List Code',
      type: 'text',
      render: (pl: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/price-list/overview/${pl.id}`)}
        >
          {pl.priceListCode}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      render: (pl: any) => <span className="text-xs font-bold text-slate-900 border-l dark:border-slate-800 dark:text-white tracking-tight uppercase">{pl.supplierName}</span>
    },
    {
      key: 'createdAt',
      header: 'Date Created',
      render: (pl: any) => {
        const val = pl.createdAt;
        let display = 'N/A';
        if (val) {
          if (/^\d{2}[-/]\d{2}[-/]\d{4}/.test(val)) {
            display = val.replace(/\//g, '-');
          } else {
            const d = new Date(val);
            display = !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : val;
          }
        }
        return (
          <span className="text-xs text-slate-650 font-semibold font-mono dark:text-slate-355">
            {display}
          </span>
        );
      }
    },
    {
      key: 'itemsCount',
      header: 'Items',
      align: 'center',
      render: (pl: any) => (
        <span className="px-3 py-0.5 bg-slate-900 text-white rounded-full text-[10px] font-semibold dark:bg-slate-800 dark:text-slate-300 dark:border dark:border-slate-700">
          {pl.itemsCount} Items
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (pl: any) => {
        const status = resolveApprovalStatus(pl.raw || pl);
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

  const actions = (pl: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(pl.raw || pl);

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
              <DropdownMenuLabel className="dark:text-slate-200">Price List Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/price-list/overview/${pl.id}`)}>
                <Eye className="h-4 w-4 text-blue-655" /> View Details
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
                      toast.error("Editing is restricted while price list is pending approval. Cancel the price list to make edits.");
                    } else if (isApproved) {
                      toast.error("Price list is approved. Cancel the price list to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/price-list/edit/${pl.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-650")} /> Edit Price List
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setPlToCancel(pl);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel price list
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setPlToDelete(pl);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete List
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
              <BreadcrumbPage>Supplier Price List</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Supplier Price List Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} PRICE AGREEMENTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={columns}
                onApply={(res: FilterResult) => {
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  setFilters({
                    searchQuery: res.searchValue && res.selectedField !== 'priceListCode' && res.selectedField !== 'supplierName' ? res.searchValue : '',
                    dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                    dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                    splCode: res.selectedField === 'priceListCode' ? (res.searchValue || '') : undefined,
                    supplierNames: res.selectedField === 'supplierName' ? [res.searchValue || ''] : undefined,
                    approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                  });
                }}
                onReset={() => {
                  setFilters({
                    dateFrom: undefined,
                    dateTo: undefined,
                    searchQuery: '',
                    splCode: '',
                    supplierNames: [],
                    approvalstatus: undefined,
                  });
                  setSearchTerm('');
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
                placeholder="Search by code or supplier..."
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
                onClick={() => navigate('/store/price-list/create')}
              >
                <Plus className="h-4 w-4" /> Add Price List
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={priceLists}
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
          setPlToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Supplier Price List"
        description="Are you sure you want to delete this price list? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setPlToCancel(null);
        }}
        title="Cancel Supplier Price List"
        moduleName="Supplier Price List"
        code={plToCancel?.price_list_code || plToCancel?.code || (plToCancel?.id ? `#${plToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
