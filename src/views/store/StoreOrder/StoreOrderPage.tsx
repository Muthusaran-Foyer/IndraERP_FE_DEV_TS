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
  Printer,
  Calendar,
  Mail,
  Copy,
  Briefcase,
  CheckCircle2,
  Clock,
  Ban
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { storeOrderService } from '@/services/store/storeServices';
import { StoreOrderFilterPopover, StoreOrderFilters } from './StoreOrderFilterPopover';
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
import { useStoreOrderStore } from '@/store/useStoreOrderStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { EmailCustomerModal } from '@/components/store/EmailCustomerModal';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import {
  filterKpiCardsByCurrency,
  getDynamicKpiCurrencyOptions,
  isKpiValueCard,
} from '@/utils/kpiCurrencyUtils';

export default function StoreOrderPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    orders,
    salesPersons,
    loading,
    page,
    totalRecords,
    filters,
    setFilters,
    resetFilters,
    setPage,
    fetchOrders,
    deleteOrder
  } = useStoreOrderStore();

  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedEmailOrder, setSelectedEmailOrder] = useState<any>(null);
  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  // Fetch currencies from API
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies(),
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const currencyOptions = useMemo(() => {
    const list = currenciesList.map((c: any) => ({
      code: (c.currency_code || c.code || c.name || String(c.id)).toUpperCase(),
      name: c.currency_name || c.name || c.currency_code || String(c.id),
      symbol: c.symbol || c.currency_symbol || '',
    }));

    const defaultCurrencies = [
      { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
      { code: 'USD', name: 'US Dollar', symbol: '$' },
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'GBP', name: 'British Pound', symbol: '£' },
      { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
      { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
    ];

    const map = new Map<string, { code: string; name: string; symbol: string }>();
    defaultCurrencies.forEach((c) => {
      map.set(c.code, c);
    });
    list.forEach((c: any) => {
      if (c.code && !map.has(c.code)) map.set(c.code, c);
    });

    return Array.from(map.values());
  }, [currenciesList]);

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
    fetchOrders();
  }, [fetchOrders, page, filters]);

  const fromDateStr = filters.from_date || (filters.dateFrom ? filters.dateFrom.toISOString().split('T')[0] : undefined);
  const toDateStr = filters.to_date || (filters.dateTo ? filters.dateTo.toISOString().split('T')[0] : undefined);

  const { cards: kpiCards, metrics: kpiMetrics, isLoading: isLoadingKpi } = useKPICards('customer-order', {
    business_type: 'store',
    from_date: fromDateStr,
    to_date: toDateStr,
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

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
    setPage(1);
  };

  const handleApplyFilter = (appliedFilters: StoreOrderFilters) => {
    setFilters(appliedFilters, true);
    setPage(1);
  };

  const handleResetFilter = () => {
    resetFilters();
    setSearchTerm('');
    setPage(1);
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!orderToDelete) return;
    try {
      setIsDeleting(true);
      await deleteOrder(orderToDelete.id);
      toast.success('Store order deleted successfully');
      setDeleteModalOpen(false);
      setOrderToDelete(null);
    } catch (error) {
      toast.error('Failed to delete store order');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!orderToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeOrderService.patch(orderToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Store order cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setOrderToCancel(null);
      fetchOrders();
    } catch (error: any) {
      console.error('Failed to cancel store order:', error);
      toast.error(error?.message || 'Failed to cancel store order');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting store orders...');
    try {
      await storeOrderService.export(searchTerm);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export store orders:', error);
      toast.error('Failed to export store orders', { id: toastId });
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

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'orderDate',
      header: 'Order Date',
      render: (order: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-300">
          {formatDateDisplay(order.orderDate)}
        </span>
      )
    },
    {
      key: 'orderCode',
      header: 'Order Code',
      render: (order: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/order/overview/${order.id}`)}
        >
          {order.orderCode}
        </span>
      )
    },
    {
      key: 'custPO',
      header: 'Customer PO No',
      render: (order: any) => <span className="text-xs text-slate-600 dark:text-slate-400 font-mono font-medium">{order.custPO || '-'}</span>
    },
    {
      key: 'custPODate',
      header: 'Customer PO Date',
      render: (order: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
          {formatDateDisplay(order.custPODate)}
        </span>
      )
    },
    {
      key: 'scNo',
      header: 'Supplier SC No',
      render: (order: any) => <span className="text-xs text-slate-600 dark:text-slate-400 font-mono font-medium">{order.scNo || '-'}</span>
    },
    {
      key: 'scDate',
      header: 'Supplier SC Date',
      render: (order: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
          {formatDateDisplay(order.scDate)}
        </span>
      )
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (order: any) => <span className="text-xs text-slate-800 dark:text-slate-200 font-bold truncate max-w-[180px] block">{order.customer || '-'}</span>
    },
    {
      key: 'salesPerson',
      header: 'Sales Person',
      render: (order: any) => <span className="text-xs text-slate-600 font-semibold dark:text-slate-350">{order.salesPerson || '-'}</span>
    },
    {
      key: 'discount',
      header: 'Discount(%)',
      align: 'right',
      render: (order: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-350 font-mono">
          {Number(order.discount || 0).toFixed(2)}%
        </span>
      )
    },
    {
      key: 'totalValue',
      header: 'Total Value',
      align: 'right',
      render: (order: any) => {
        const cur = order.currency;
        let symbol = '₹';
        if (cur) {
          const upper = String(cur).trim().toUpperCase();
          if (upper === 'INR' || upper === '₹' || upper.includes('RUPEE')) symbol = '₹';
          else if (upper === 'USD' || upper === '$' || upper.includes('DOLLAR')) symbol = '$';
          else if (upper === 'EUR' || upper === '€' || upper.includes('EURO')) symbol = '€';
          else if (upper === 'GBP' || upper === '£') symbol = '£';
          else if (isNaN(Number(cur))) symbol = `${cur} `;
        }
        return (
          <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
            {symbol}{Number(order.totalValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (order: any) => {
        const status = resolveApprovalStatus(order.raw || order);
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
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (order: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[150px] block" title={order.remarks}>
          {order.remarks || '-'}
        </span>
      )
    }
  ], [navigate, primaryColor]);

  const actions = (order: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(order.raw || order);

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
              <DropdownMenuLabel className="dark:text-slate-200">Order Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/order/overview/${order.id}`)}>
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
                      toast.error("Editing is restricted while order is pending approval. Cancel the order to make edits.");
                    } else if (isApproved) {
                      toast.error("Order is approved. Cancel the order to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/order/edit/${order.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-650")} /> Edit Order
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setOrderToCancel(order);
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
                    onClick={() => navigate(`/store/order/print/${order.id}`)}
                  >
                    <Printer className="h-4 w-4 text-indigo-600" /> Print Order
                  </DropdownMenuItem>
                  {order.is_schedule || order.is_scheduled ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2 opacity-60 cursor-not-allowed dark:text-slate-400 font-medium py-2"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Schedule Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                      onClick={() => navigate(`/store/schedule/create?orderId=${order.id}&orderNo=${order.orderCode || order.so_code || order.id}`, { state: { orderId: order.id, orderNo: order.orderCode || order.so_code } })}
                    >
                      <Calendar className="h-4 w-4 text-emerald-600" /> Schedule Delivery
                    </DropdownMenuItem>
                  )}
                  {order.is_mail_sent || order.is_mail || order.is_email_sent ? (
                    <DropdownMenuItem
                      disabled
                      className="gap-2 opacity-50 cursor-not-allowed text-slate-400 font-bold text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Email Sent
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem
                      className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                      onClick={() => {
                        setSelectedEmailOrder(order);
                        setEmailModalOpen(true);
                      }}
                    >
                      <Mail className="h-4 w-4 text-amber-600" /> Email Customer
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                    onClick={() => navigate(`/store/order/create?duplicateId=${order.id}`)}
                  >
                    <Copy className="h-4 w-4 text-purple-600" /> Duplicate Order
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
                    setOrderToDelete(order);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Order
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
              <BreadcrumbPage>Order</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Briefcase className="h-5 w-5" style={{ color: primaryColor }} /> Store Order Management
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} ORDERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <StoreOrderFilterPopover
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
      <KPICardGrid cards={displayKpiCards} isLoading={isLoadingKpi} renderCardHeaderRight={renderKpiHeaderRight} />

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
                placeholder="Search by code or customer..."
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
                onClick={() => navigate('/store/order/create')}
              >
                <Plus className="h-4 w-4" /> Create Order
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={orders}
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

      <EmailCustomerModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        orderData={selectedEmailOrder}
      />

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setOrderToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Order"
        description="Are you sure you want to delete this order? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setOrderToCancel(null);
        }}
        title="Cancel Store Order"
        moduleName="Store Order"
        code={orderToCancel?.orderCode || orderToCancel?.so_code || (orderToCancel?.id ? `#${orderToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
