import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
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
  Briefcase,
  Clock,
  TrendingUp,
  Package,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { storeSupplierOfferService } from '@/services/store/storeServices';
import { apiClient } from '@/lib/api-client';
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
import { useStoreSupplierOfferStore } from '@/store/useStoreSupplierOfferStore';
import { cn } from '@/lib/utils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';

export default function StoreSupplierOfferPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    offers: rawOffers,
    loading,
    fetchOffers,
    deleteOffer,
    page,
    pageSize,
    totalRecords,
    setPage,
    setFilters,
    filters
  } = useStoreSupplierOfferStore();

  const offers = rawOffers as any[];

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
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [offerToDelete, setOfferToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!offerToDelete) return;
    try {
      setIsDeleting(true);
      const res = await deleteOffer(offerToDelete.id);
      handleDeleteResponseToast(res, 'Supplier offer deleted successfully');
      setDeleteModalOpen(false);
      setOfferToDelete(null);
    } catch (error) {
      console.error('Failed to delete supplier offer:', error);
      toast.error('Failed to delete supplier offer');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [offerToCancel, setOfferToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!offerToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeSupplierOfferService.patch(offerToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Supplier offer cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setOfferToCancel(null);
      fetchOffers();
    } catch (error: any) {
      console.error('Failed to cancel supplier offer:', error);
      toast.error(error?.message || 'Failed to cancel supplier offer');
    } finally {
      setIsCancelling(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers, page, filters]);

  const dateFromStr = filters.dateFrom ? format(new Date(filters.dateFrom), 'yyyy-MM-dd') : '';
  const dateToStr = filters.dateTo ? format(new Date(filters.dateTo), 'yyyy-MM-dd') : '';

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('supplier-offer', {
    business_type: 'store',
    from_date: dateFromStr || undefined,
    to_date: dateToStr || undefined,
  });

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting supplier offers...');
    try {
      await storeSupplierOfferService.export(filters.searchQuery);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export supplier offers:', error);
      toast.error('Failed to export supplier offers', { id: toastId });
    }
  };

  const statusStyles = {
    pending: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    active: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-amber-800",
    expired: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/30 dark:text-slate-350 dark:border-slate-700",
    approved: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    ordered: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    rejected: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'offerDate',
      header: 'Date',
      render: (off: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-300">
          {off.offerDate ? new Date(off.offerDate).toLocaleDateString('en-GB').replace(/\//g, '-') : 'N/A'}
        </span>
      )
    },
    {
      key: 'offerCode',
      header: 'Code',
      render: (off: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/supplier-offer/overview/${off.id}`)}
        >
          {off.offerCode}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      render: (off: any) => <span className="text-xs font-bold text-slate-900 border-l dark:border-slate-800 dark:text-white tracking-tight uppercase">{off.supplierName}</span>
    },
    {
      key: 'validUntil',
      header: 'Validity',
      render: (off: any) => <span className="text-xs text-slate-500 font-mono tracking-tight dark:text-slate-400">{off.validUntil}</span>
    },
    {
      key: 'amount',
      header: 'Value',
      align: 'right',
      render: (off: any) => {
        const displayCurrency = off.currency && off.currency !== '-' ? off.currency : '';
        return (
          <span className="text-xs font-semibold text-slate-905 dark:text-white font-mono">
            {displayCurrency ? `${displayCurrency} ` : ''}{Number(off.amount || 0).toLocaleString()}
          </span>
        );
      }
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (off: any) => {
        const status = resolveApprovalStatus(off);
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-2.5 py-0.5 rounded-full font-semibold border-0",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor]);

  // Fetch suppliers dropdown for Advanced Filter: /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['supplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
    staleTime: 1000 * 60 * 5,
  });

  const supplierOptions = useMemo(() => {
    const rawData =
      supplierDropdownRes?.data?.results ||
      supplierDropdownRes?.data ||
      supplierDropdownRes?.results ||
      supplierDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];
    return list
      .map((s: any) => {
        const id = s.id ?? s.value ?? s.supplier_id ?? s.com_id;
        const name =
          s.label ||
          s.com_displayname ||
          s.com_name ||
          s.name ||
          s.company_name ||
          s.com_legalname ||
          (id ? `Supplier #${id}` : '');
        return {
          label: String(name),
          value: String(id),
        };
      })
      .filter((item: any) => Boolean(item.value && item.value !== 'undefined'));
  }, [supplierDropdownRes]);

  const filterHeaders: FilterHeaderOption[] = useMemo(() => [
    {
      key: 'offerDate',
      label: 'Offer Date',
      type: 'date',
    },
    {
      key: 'offerCode',
      label: 'Offer Code',
      type: 'text',
    },
    {
      key: 'supplierName',
      label: 'Supplier Name',
      type: 'select',
      options: supplierOptions,
    },
    {
      key: 'approvalstatus',
      label: 'Approval Status',
      type: 'status',
    },
  ], [supplierOptions]);

  const actions = (off: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(off.raw || off);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">Offer Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={(e) => { e.stopPropagation(); navigate(`/store/supplier-offer/overview/${off.id}`); }}>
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
                  e.stopPropagation();
                  if (!isEditAllowed) {
                    if (isPending) {
                      toast.error("Editing is restricted while offer is pending approval. Cancel the offer to make edits.");
                    } else if (isApproved) {
                      toast.error("Offer is approved. Cancel the offer to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/supplier-offer/edit/${off.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-600")} /> Edit Offer
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOfferToCancel(off);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel offer
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  {off.is_order || off.hasOrder ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2 opacity-60 cursor-not-allowed dark:text-slate-400 font-medium py-2"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Order Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                      onClick={(e) => { e.stopPropagation(); navigate(`/store/order/create?supplierOfferId=${off.id}&returnUrl=${encodeURIComponent('/store/supplier-offer')}`, { state: { from: '/store/supplier-offer' } }); }}
                    >
                      <Package className="h-4 w-4 text-indigo-600" /> Create Order
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOfferToDelete(off);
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
              <BreadcrumbPage>Supplier Offer</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Supplier Offer Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} OFFERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                includeApprovalStatus={true}
                initialFilters={{
                  selectedField: filters.filterField || (filters.approvalstatus ? 'approvalstatus' : 'offerDate'),
                  searchValue: filters.searchQuery || '',
                  dateFrom: filters.dateFrom ? format(new Date(filters.dateFrom), 'yyyy-MM-dd') : '',
                  dateTo: filters.dateTo ? format(new Date(filters.dateTo), 'yyyy-MM-dd') : '',
                  status: filters.approvalstatus || filters.status || 'all',
                }}
                onApply={(result: FilterResult) => {
                  const field = result.selectedField;
                  const suppId = (result.searchValue || '').trim();
                  const isSupplier = field === 'supplierName' || field === 'Supplier Name' || field === 'supplier_id';
                  const isOfferCode = field === 'offerCode' || field === 'offer_code' || field === 'code';
                  const isStatus = field === 'approvalstatus' || field === 'approvalStatus' || field === 'status' || result.fieldType === 'status';

                  const targetStatus = (result.approvalStatus && result.approvalStatus !== 'all' ? result.approvalStatus : result.filters?.approvalstatus)
                    || (isStatus && result.searchValue && result.searchValue !== 'all' ? result.searchValue : undefined)
                    || (isStatus && result.status && result.status !== 'all' ? result.status : undefined);

                  const targetApprovalStatus = (targetStatus && targetStatus !== 'all') ? targetStatus : undefined;

                  setFilters({
                    filterField: field,
                    dateFrom: result.dateFrom ? new Date(result.dateFrom) : undefined,
                    dateTo: result.dateTo ? new Date(result.dateTo) : undefined,
                    status: targetApprovalStatus || 'all',
                    approvalstatus: targetApprovalStatus,
                    searchQuery: !isSupplier && !isOfferCode && !isStatus ? (result.searchValue || '') : '',
                    ...(isOfferCode && result.searchValue ? { offerCode: result.searchValue.trim() } : { offerCode: '' }),
                    ...(isSupplier && suppId ? {
                      supplierNames: [suppId],
                      supplier_id: !isNaN(Number(suppId)) ? Number(suppId) : suppId,
                    } : {
                      supplierNames: [],
                      supplier_id: undefined,
                    }),
                  });
                }}
                onReset={() => {
                  setFilters({
                    filterField: 'offerDate',
                    dateFrom: undefined,
                    dateTo: undefined,
                    status: 'all',
                    approvalstatus: undefined,
                    searchQuery: '',
                    offerCode: '',
                    supplierNames: [],
                    supplier_id: undefined,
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
                placeholder="Search by code or supplier..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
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
                onClick={() => navigate('/store/supplier-offer/create')}
              >
                <Plus className="h-4 w-4" /> Create Offer
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={offers}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            onChangePage={setPage}
            showRowsPerPage={false}
            loading={loading}
          />
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setOfferToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Supplier Offer"
        description="Are you sure you want to delete this supplier offer? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setOfferToCancel(null);
        }}
        title="Cancel Supplier Offer"
        moduleName="Supplier Offer"
        code={offerToCancel?.offerCode || offerToCancel?.offer_code || (offerToCancel?.id ? `#${offerToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
