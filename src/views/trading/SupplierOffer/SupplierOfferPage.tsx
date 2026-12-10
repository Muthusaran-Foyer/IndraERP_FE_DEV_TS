import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Truck,
  Clock,
  TrendingUp,
  Briefcase,
  ShoppingCart,
  Package,
  CheckCircle2
} from 'lucide-react';
import { format } from 'date-fns';
import { SupplierOfferFilterPopover, SupplierOfferFilters } from './SupplierOfferFilterPopover';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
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
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { tradingSupplierOfferService } from '@/services/trading/tradingSupplierOfferService';
import { dropdownService } from '@/services/dropdownService';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles } from '@/utils/approvalStatusUtils';
import { Ban } from 'lucide-react';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];


export default function TradingSupplierOfferPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date }>({});
  const [filters, setFilters] = useState<SupplierOfferFilters>({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [offerToDelete, setOfferToDelete] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [offerToCancel, setOfferToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  // Fetch customers for lookup
  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customersList = useMemo(() => {
    return Array.isArray(custData) ? custData : custData?.data || [];
  }, [custData]);

  const { data: curData } = useQuery({
    queryKey: ['currenciesList'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('supplier-offer', {
    business_type: 'trading',
    from_date: dateFilters.dateFrom ? format(dateFilters.dateFrom, 'yyyy-MM-dd') : filters.startDate,
    to_date: dateFilters.dateTo ? format(dateFilters.dateTo, 'yyyy-MM-dd') : filters.endDate,
  });

  // Main React Query for Supplier Offers
  const { data, isLoading: loading, refetch } = useQuery({
    queryKey: ['tradingSupplierOffers', currentPage, activeSearch, statusFilter, dateFilters, companiesList, customersList, currenciesList, filters],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await tradingSupplierOfferService.searchOffers(currentPage, activeSearch);
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromVal = filters.from || filters.startDate;
        if (fromVal) {
          const datePart = fromVal.includes(' ') ? fromVal.split(' ')[0] : fromVal;
          payload.from = `${datePart} 00:00:00`;
        }

        const toVal = filters.to || filters.endDate;
        if (toVal) {
          const datePart = toVal.includes(' ') ? toVal.split(' ')[0] : toVal;
          payload.to = `${datePart} 23:59:59`;
        }

        if (filters.supplier && Array.isArray(filters.supplier) && filters.supplier.length > 0) {
          payload.supplier = filters.supplier.map(Number).filter(n => !isNaN(n));
        } else if (filters.supplierId) {
          const suppArr = Array.isArray(filters.supplierId) ? filters.supplierId : [filters.supplierId];
          const mapped = suppArr.map(Number).filter(n => !isNaN(n));
          if (mapped.length > 0) payload.supplier = mapped;
        }

        const custVal = filters.customer || filters.customerId;
        if (custVal && String(custVal).trim()) {
          payload.customer = String(custVal).trim();
        }

        if (filters.product && String(filters.product).trim()) {
          payload.product = String(filters.product).trim();
        }

        if (filters.destination && String(filters.destination).trim()) {
          payload.destination = String(filters.destination).trim();
        }

        const targetStatus = (filters.status && filters.status !== 'all') ? filters.status : '';
        if (targetStatus) {
          payload.status = targetStatus;
        }

        const targetApprovalStatus = (filters.approvalstatus && filters.approvalstatus !== 'all') ? filters.approvalstatus : '';
        if (targetApprovalStatus) {
          payload.approvalstatus = targetApprovalStatus;
        }

        const offerCodeVal = filters.offer_code || filters.offerCode;
        if (offerCodeVal && String(offerCodeVal).trim()) {
          payload.offer_code = String(offerCodeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          res = await tradingSupplierOfferService.filterOffers(payload);
        } else {
          res = await tradingSupplierOfferService.getOffers(currentPage);
        }
      }

      const rawData = res?.results || res?.data?.results || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

      const mappedOffers = rawData.map((item: any) => {
        const rawResponseTotal = item.total_amount ?? item.total_value ?? item.grand_total ?? item.total_price ?? item.amount ?? item.offer_total;
        const lineItemsSum = (item.OFFER_ID_inTblOffersMasterTrading || []).reduce((sum: number, child: any) => {
          const q = parseFloat(child.quantity) || 0;
          const p = parseFloat(child.price) || 0;
          return sum + (q * p);
        }, 0);

        const calculatedTotal = (rawResponseTotal !== undefined && rawResponseTotal !== null && !isNaN(parseFloat(rawResponseTotal)) && parseFloat(rawResponseTotal) > 0)
          ? parseFloat(rawResponseTotal)
          : lineItemsSum;

        let validUntil = '';
        if (item.validity_date) {
          validUntil = format(new Date(item.validity_date), 'yyyy-MM-dd');
        } else if (item.validity_days && item.offer_date) {
          const d = new Date(item.offer_date);
          d.setDate(d.getDate() + parseInt(item.validity_days));
          validUntil = format(d, 'yyyy-MM-dd');
        }

        // Supplier Name lookup
        let supplierName = '';
        const supplier = item.com_id;
        if (supplier && typeof supplier === 'object') {
          supplierName = supplier.name || supplier.com_name || supplier.company_name || String(supplier.id);
        } else if (supplier) {
          const match = companiesList.find((c: any) => String(c.id || c.value) === String(supplier));
          if (match) supplierName = match.name || match.com_name || match.company_name || match.label;
        }
        if (!supplierName) {
          supplierName = `Supplier #${supplier || 'N/A'}`;
        }

        // Customer Name lookup
        let customerName = item.cust_id?.username || item.cust_id?.name || item.customer_name || '';
        if (!customerName && item.cust_id) {
          const custIdStr = typeof item.cust_id === 'object' ? String(item.cust_id.id || item.cust_id.value) : String(item.cust_id);
          const match = customersList.find((c: any) => String(c.id || c.value) === custIdStr);
          if (match) customerName = match.name || match.com_name || match.company_name || match.username || match.label;
        }
        if (!customerName) {
          customerName = item.cust_id ? `Customer #${typeof item.cust_id === 'object' ? item.cust_id.id : item.cust_id}` : 'N/A';
        }

        const offerDetails = item.OFFER_ID_inTblOffersMasterTrading || item.items || item.details || [];
        const firstProd = offerDetails[0];
        const firstProdCurrency = firstProd?.currency_id?.id || firstProd?.currency_id || firstProd?.currency || item.payment || item.currency || item.currency_id;
        const curVal = firstProdCurrency;

        return {
          id: String(item.id),
          offerDate: item.offer_date ? new Date(item.offer_date).toISOString().split('T')[0] : '',
          offerCode: item.offer_code || item.offer_no || `SOF-${item.id}`,
          supplierName: supplierName,
          customerName: customerName,
          origin: item.place_dest || item.origin || item.port_of_loading || item.port_loading || 'N/A',
          destination: item.place_origin || item.destination || item.port_of_discharge || item.port_discharge || 'N/A',
          validUntil: validUntil,
          totalValue: calculatedTotal,
          currency: curVal || '3',
          currencySymbol: getCurrencySymbol(curVal, currenciesList),
          status: resolveTradingApprovalStatus(item),
          rawItem: item
        };
      });

      const totalCount = res?.count || res?.total || mappedOffers.length;
      return { offers: mappedOffers, totalRecords: totalCount };
    }
  });

  const offers = data?.offers || [];
  const totalRecords = data?.totalRecords || 0;
  const totalPages = Math.ceil(totalRecords / pageSize);


  const deleteMutation = useMutation({
    mutationFn: (id: string) => tradingSupplierOfferService.deleteOffer(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Supplier offer deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierOffers'] });
      setDeleteModalOpen(false);
      setOfferToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting offer:', error);
      toast.error('Failed to delete supplier offer');
    }
  });

  const confirmDelete = () => {
    if (offerToDelete) {
      deleteMutation.mutate(offerToDelete);
    }
  };

  const exportMutation = useMutation({
    mutationFn: (exportFilters: any) => tradingSupplierOfferService.exportOffers(exportFilters),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `supplier_offers_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Supplier offers exported successfully');
    },
    onError: (error) => {
      console.error('Failed to export:', error);
      toast.error('Failed to export supplier offers');
    }
  });

  const handlePrint = () => window.print();

  const handleExport = () => {
    let exportFilters: any = {};
    if (activeSearch) {
      exportFilters = { search: activeSearch };
    } else {
      const fromVal = filters.from || filters.startDate;
      if (fromVal) {
        const datePart = fromVal.includes(' ') ? fromVal.split(' ')[0] : fromVal;
        exportFilters.from = `${datePart} 00:00:00`;
      }
      const toVal = filters.to || filters.endDate;
      if (toVal) {
        const datePart = toVal.includes(' ') ? toVal.split(' ')[0] : toVal;
        exportFilters.to = `${datePart} 23:59:59`;
      }
      if (filters.supplier && Array.isArray(filters.supplier) && filters.supplier.length > 0) {
        exportFilters.supplier = filters.supplier.join(',');
      }
      if (filters.customer) exportFilters.customer = filters.customer;
      if (filters.product) exportFilters.product = filters.product;
      if (filters.destination) exportFilters.destination = filters.destination;
      if (filters.status && filters.status !== 'all') exportFilters.status = filters.status;
      if (filters.approvalstatus && filters.approvalstatus !== 'all') exportFilters.approvalstatus = filters.approvalstatus;
      const exportOfferCode = filters.offer_code || filters.offerCode;
      if (exportOfferCode && String(exportOfferCode).trim()) exportFilters.offer_code = String(exportOfferCode).trim();
    }
    exportMutation.mutate(exportFilters);
  };

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (item: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold ">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      )
    },
    {
      key: 'date',
      header: 'Date',
      width: 120,
      render: (off: any) => (
        <span className="text-xs text-slate-600 font-semibold dark:text-slate-300">
          {off.offerDate ? off.offerDate.split('-').reverse().join('-') : ''}
        </span>
      )
    },
    {
      key: 'offerCode',
      header: 'Offer No',
      width: 150,
      render: (off: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/supplier-offer/overview/${off.id}`)}
        >
          {off.offerCode}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier',
      width: 180,
      render: (off: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase truncate max-w-[170px] inline-block">
          {off.supplierName}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer',
      width: 180,
      render: (off: any) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[170px] inline-block">
          {off.customerName}
        </span>
      )
    },
    {
      key: 'origin',
      header: 'Place of Origin',
      width: 120,
      render: (off: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[110px] inline-block">
          {off.origin}
        </span>
      )
    },
    {
      key: 'destination',
      header: 'Place of Destination',
      width: 120,
      render: (off: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[110px] inline-block">
          {off.destination}
        </span>
      )
    },
    {
      key: 'validUntil',
      header: 'Valid Until',
      width: 100,
      render: (off: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
          {off.validUntil ? off.validUntil.split('-').reverse().join('-') : 'N/A'}
        </span>
      )
    },
    {
      key: 'totalValue',
      header: 'Total amount',
      width: 150,
      className: 'text-right pr-6',
      render: (off: any) => (
        <span className="text-xs font-semibold text-slate-900 dark:text-white border-x dark:border-slate-800 bg-slate-50/10 dark:bg-transparent px-3 py-2 block w-full text-right">
          {off.currencySymbol || '$'} {off.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      render: (off: any) => {
        const status = resolveTradingApprovalStatus(off.rawItem || off);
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
    },
  ], [navigate, primaryColor, currentPage, pageSize]);

  const actions = (off: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(off);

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
              <DropdownMenuLabel>Offer actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/supplier-offer/overview/${off.id}`)}>
                <Eye className="h-4 w-4 text-blue-500" /> View details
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
                      toast.error("Editing is restricted while offer is pending approval. Please cancel the offer to make edits.");
                    } else if (isApproved) {
                      toast.error("Offer is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/supplier-offer/edit/${off.id}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Offer is pending approval. Cancel the offer to make edits."
                      : "Offer is approved. Editing is disabled."
                    : "Edit details"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setOfferToCancel(off);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel offer
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                  onClick={() => {
                    if (isPending) {
                      toast.error("Creating order is restricted while offer is pending approval.");
                      return;
                    }
                    navigate(`/trading/customer-order/create`, { state: { supplierOffer: off } });
                  }}
                >
                  <ShoppingCart className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Create order
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => {
                  setOfferToDelete(off.id);
                  setDeleteModalOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete offer
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const dateFromStr = dateFilters.dateFrom ? format(dateFilters.dateFrom, 'yyyy-MM-dd') : '';
  const dateToStr = dateFilters.dateTo ? format(dateFilters.dateTo, 'yyyy-MM-dd') : '';
  const hasActiveFilter = Boolean(searchQuery || activeSearch || Object.keys(filters).length > 0 || (statusFilter && statusFilter !== 'all'));
  const hasDataOrFilter = Boolean(totalRecords > 0 || offers.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-2"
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
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Supplier Offer</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Supplier Offer Details</h2>

          </div>

          <div className="flex flex-col items-end gap-1 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <SupplierOfferFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setSearchQuery('');
                    setActiveSearch('');
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}

              <button
                onClick={handleExport}
                disabled={exportMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {exportMutation.isPending ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="mb-2" />

      {/* Main Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        {/* Upper table toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-2 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>


          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <>
                {/* Live Search */}
                <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                  <Input
                    placeholder="Search by code or supplier..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>
              </>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/supplier-offer/create')}
            >
              <Plus className="h-4 w-4" /> New Offer
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={offers}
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
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Supplier Offer"
        description="Are you sure you want to delete this supplier offer? This action cannot be undone."
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Supplier Offer"
        code={offerToCancel?.offer_no || offerToCancel?.offerCode || (offerToCancel?.id ? `#${offerToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!offerToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingSupplierOfferService.updateOffer(offerToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Supplier offer cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['tradingSupplierOffers'] });
            refetch();
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel supplier offer");
          } finally {
            setIsCancelling(false);
            setOfferToCancel(null);
          }
        }}
      />
    </motion.div>
  );
}
