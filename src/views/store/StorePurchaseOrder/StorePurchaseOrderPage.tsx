import { useState, useMemo, useEffect, useRef } from 'react';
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
  Printer,
  Calendar,
  Mail,
  Copy,
  Clock,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getDynamicKpiCurrencyOptions } from '@/utils/kpiCurrencyUtils';
import { StorePurchaseOrderFilterPopover, StorePurchaseOrderFilters } from './StorePurchaseOrderFilterPopover';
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
import { useStorePurchaseOrderStore } from '@/store/useStorePurchaseOrderStore';
import { storePurchaseOrderService } from '@/services/store/storeServices';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';

export default function StorePurchaseOrderPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();

  const {
    purchaseOrders,
    loading,
    page,
    totalRecords,
    filters,
    setFilters,
    resetFilters,
    setPage,
    fetchPurchaseOrders,
    deletePurchaseOrder
  } = useStorePurchaseOrderStore();

  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  // Debounce search input by 500ms
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== filters.searchQuery) {
        setFilters({ searchQuery: searchTerm });
        setPage(1);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm, filters.searchQuery, setFilters, setPage]);

  useEffect(() => {
    fetchPurchaseOrders();
  }, [fetchPurchaseOrders, page, filters]);

  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  const [kpiData, setKpiData] = useState<any>(null);
  useEffect(() => {
    apiClient.get('/api/storeapp/tblpurchaseorderheaderstore/kpi/')
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(console.error);
  }, []);

  const dynamicKpiCurrencyOptions = useMemo(
    () => getDynamicKpiCurrencyOptions(kpiData?.cards || [], kpiData),
    [kpiData]
  );

  const selectedCurrencyBreakdown = useMemo(() => {
    const breakdown = Array.isArray(kpiData?.currency_breakdown)
      ? kpiData.currency_breakdown
      : (Array.isArray(kpiData?.cards)
        ? (kpiData.cards.find((c: any) => Array.isArray(c?.currency_breakdown) && c.currency_breakdown.length > 0)?.currency_breakdown || [])
        : []);
    if (!kpiCurrency || kpiCurrency === 'ALL') return breakdown;
    return breakdown.filter((cb: any) => String(cb?.currency || '').toUpperCase() === kpiCurrency.toUpperCase());
  }, [kpiData, kpiCurrency]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
    setPage(1);
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [poToDelete, setPoToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!poToDelete) return;
    try {
      setIsDeleting(true);
      await deletePurchaseOrder(poToDelete.id);
      toast.success('Purchase order deleted successfully');
      setDeleteModalOpen(false);
      setPoToDelete(null);
    } catch (error) {
      toast.error('Failed to delete purchase order');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [emailPo, setEmailPo] = useState<any | null>(null);
  const [poToCancel, setPoToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!poToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storePurchaseOrderService.patch(poToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Purchase order cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setPoToCancel(null);
      fetchPurchaseOrders();
    } catch (error: any) {
      console.error('Failed to cancel purchase order:', error);
      toast.error(error?.message || 'Failed to cancel purchase order');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleApplyFilter = (appliedFilters: StorePurchaseOrderFilters) => {
    setFilters(appliedFilters, true);
    setPage(1);
  };

  const handleResetFilter = () => {
    resetFilters();
    setSearchTerm('');
    setPage(1);
  };

  const handleExport = async () => {
    try {
      await storePurchaseOrderService.export(searchTerm);
      toast.success('Purchase orders exported successfully');
    } catch (error) {
      toast.error('Failed to export purchase orders');
    }
  };

  const formatDateDisplay = (dateVal: any) => {
    if (!dateVal || dateVal === '-') return '-';
    try {
      const d = new Date(dateVal);
      return !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB').replace(/\//g, '-') : String(dateVal);
    } catch {
      return String(dateVal);
    }
  };

  const getCurrencySymbol = (curr: any) => {
    if (!curr) return '$';
    const str = String(curr).trim().toUpperCase();
    if (str === 'INR' || str === '₹' || str === '3') return '₹';
    if (str === 'EUR' || str === '€' || str === '2') return '€';
    if (str === 'GBP' || str === '£') return '£';
    if (str === 'USD' || str === '$' || str === '1') return '$';
    return curr.length <= 3 ? curr : '$';
  };

  const approvalStatusStyles: Record<string, string> = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
    rejected: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    pending: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'poDate',
      header: 'PO Date',
      render: (order: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(order.poDate)}
        </span>
      )
    },
    {
      key: 'poCode',
      header: 'Code',
      render: (order: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight whitespace-nowrap"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/purchase-order/overview/${order.id}`)}
        >
          {order.poCode || (order.id ? `PO${String(order.id).padStart(6, '0')}` : '-')}
        </span>
      )
    },
    {
      key: 'poScNo',
      header: 'PO SC No',
      render: (order: any) => (
        <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {order.poScNo || '-'}
        </span>
      )
    },
    {
      key: 'poScDate',
      header: 'PO SC Date',
      render: (order: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap">
          {formatDateDisplay(order.poScDate)}
        </span>
      )
    },
    {
      key: 'orderReference',
      header: 'Order Reference',
      render: (order: any) => (
        <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
          {order.orderReference || '-'}
        </span>
      )
    },
    {
      key: 'customerPo',
      header: 'Customer PO',
      render: (order: any) => (
        <span className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {order.customerPo || '-'}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      render: (order: any) => (
        <span className="text-xs text-slate-900 dark:text-white font-bold tracking-tight uppercase whitespace-nowrap">
          {order.supplierName || '-'}
        </span>
      )
    },
    {
      key: 'supplierAddress',
      header: 'Supplier Address',
      render: (order: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[150px] block" title={order.supplierAddress}>
          {order.supplierAddress || '-'}
        </span>
      )
    },
    {
      key: 'shippingAddress',
      header: 'Shipping Address',
      render: (order: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[150px] block" title={order.shippingAddress}>
          {order.shippingAddress || '-'}
        </span>
      )
    },
    {
      key: 'deliveryDate',
      header: 'Delivery Date',
      render: (order: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {formatDateDisplay(order.deliveryDate)}
        </span>
      )
    },
    {
      key: 'totalAmount',
      header: 'Total Amount',
      align: 'right',
      render: (order: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap">
          {getCurrencySymbol(order.currency)} {(order.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      align: 'center',
      render: (order: any) => {
        const status = resolveApprovalStatus(order.raw || order);
        return (
          <Badge
            variant="outline"
            className={cn(
              "h-6 px-2.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor]);

  const actions = (order: any) => {
    const rawOrder = order.raw || order;
    const isFullyShipped = Boolean(rawOrder?.is_fully_shipped);
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(rawOrder);
    const canEdit = isEditAllowed && !isFullyShipped;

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
              <DropdownMenuLabel className="dark:text-slate-200">PO Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/purchase-order/overview/${order.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => setEmailPo(order)}>
                <Mail className="h-4 w-4 text-blue-600" /> Send Email
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canEdit}
                className={cn(
                  "gap-2 font-medium",
                  !canEdit
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none"
                    : "cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                )}
                title={isFullyShipped ? "All items are fully shipped. Modifications are restricted." : undefined}
                onClick={(e) => {
                  if (!canEdit) {
                    e.preventDefault();
                    if (isFullyShipped) {
                      toast.error("All items in this Purchase Order are fully shipped. Further modifications are restricted.");
                    } else if (isPending) {
                      toast.error("Editing is restricted while PO is pending approval. Cancel the PO to make edits.");
                    } else if (isApproved) {
                      toast.error("PO is approved. Cancel the PO to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/purchase-order/edit/${order.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !canEdit ? "text-slate-400" : "text-emerald-600")} /> Edit PO
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setPoToCancel(order);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel order
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                    onClick={() => navigate(`/store/purchase-order/print/${order.id}`)}
                  >
                    <Printer className="h-4 w-4 text-indigo-600" /> Print PO
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                    onClick={() => navigate(`/store/supplier-schedule/create?poId=${order.id}&poNo=${order.poCode || order.id}`, { state: { poId: order.id, poNo: order.poCode } })}
                  >
                    <Calendar className="h-4 w-4 text-blue-650" /> Schedule Delivery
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
                    setPoToDelete(order);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete PO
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
              <BreadcrumbPage>Purchase Order</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Purchase Orders</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} POs REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <StorePurchaseOrderFilterPopover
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Total POs</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.total_pos || 0}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active contracts</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400">
                <Briefcase className="w-5 h-5" />
              </div>
              <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Cumulative Value</span>
            </div>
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
          </div>
          <div className="mt-3">
            {selectedCurrencyBreakdown.length > 1 ? (
              <div className="flex flex-col gap-1">
                {selectedCurrencyBreakdown.map((cb: any) => {
                  const count = cb.order_count ?? cb.count;
                  return (
                    <div key={cb.currency} className="flex items-baseline justify-between gap-2">
                      <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight font-mono">
                        {cb.formatted_value}
                      </span>
                      {count !== undefined && (
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          {cb.currency} ({count})
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {selectedCurrencyBreakdown[0]?.formatted_value || kpiData?.cumulative_value || '$0.0k'}
              </div>
            )}
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total active contract value</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Pending POs */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Pending POs</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpiData?.pending_pos || 0}
            </div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Awaiting action</span>
          </div>
        </div>

        {/* Card 4: Completed POs */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px] text-left">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-350">Completed POs</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {kpiData?.completed_pos || 0}
            </div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Successfully fulfilled</span>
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

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search code/supplier..."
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
                onClick={() => navigate('/store/purchase-order/create')}
              >
                <Plus className="h-4 w-4" /> Create PO
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={purchaseOrders}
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
          setPoToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Purchase Order"
        description="Are you sure you want to delete this purchase order? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setPoToCancel(null);
        }}
        title="Cancel Store Purchase Order"
        moduleName="Store Purchase Order"
        code={poToCancel?.poCode || poToCancel?.po_code || (poToCancel?.id ? `#${poToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />

      <DocumentEmailModal
        isOpen={!!emailPo}
        onClose={() => setEmailPo(null)}
        docType="Supplier PO"
        moduleLabel="Store"
        docCode={emailPo?.poCode || emailPo?.po_code || (emailPo?.id ? `SPO-${emailPo.id}` : '')}
        partyLabel="Supplier"
        partyName={(() => {
          const s = emailPo?.po_supplierkey || emailPo?.raw?.po_supplierkey;
          return typeof s === 'object' ? (s?.com_name || s?.com_displayname || '') : (emailPo?.supplierName || '');
        })()}
        companyId={(() => {
          const s = emailPo?.po_supplierkey || emailPo?.raw?.po_supplierkey;
          return typeof s === 'object' ? s?.id : s;
        })()}
        defaultToEmails={(() => {
          const s = emailPo?.po_supplierkey || emailPo?.raw?.po_supplierkey;
          return typeof s === 'object' && s?.com_email ? [s.com_email] : [];
        })()}
        summaryRows={emailPo ? [
          { label: 'PO No', value: emailPo.poCode || emailPo.po_code || '-' },
          { label: 'PO Date', value: emailPo.poDate || emailPo.po_date ? String(emailPo.poDate || emailPo.po_date).slice(0, 10) : '-' },
        ] : []}
      />
    </motion.div>
  );
}
