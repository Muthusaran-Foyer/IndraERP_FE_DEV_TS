import { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Package,
  Clock,
  TrendingUp,
  Briefcase,
  Calendar,
  Mail,
  Copy,
  Eye,
  Printer
} from 'lucide-react';
import { format } from 'date-fns';
import { CustomerOrderFilterPopover, CustomerOrderFilters } from './CustomerOrderFilterPopover';
import { OrderSummaryMailModal } from './OrderSummaryMailModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { AdvancedFilterPopover } from '@/components/agency/AdvancedFilterPopover';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { dropdownService } from '@/services/dropdownService';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles } from '@/utils/approvalStatusUtils';
import { Ban } from 'lucide-react';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import {
  filterKpiCardsByCurrency,
  getDynamicKpiCurrencyOptions,
  isKpiValueCard,
} from '@/utils/kpiCurrencyUtils';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];


export default function TradingCustomerOrderPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';

  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date }>({});
  const [filters, setFilters] = useState<CustomerOrderFilters>({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<string | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [orderToDuplicate, setOrderToDuplicate] = useState<string | null>(null);

  const [mailModalOpen, setMailModalOpen] = useState(false);
  const [orderForMail, setOrderForMail] = useState<any>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCustomers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  // Fetch currencies for KPI and lookup
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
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

  const { cards: kpiCards, metrics: kpiMetrics, isLoading: isLoadingKpi } = useKPICards('customer-order', {
    business_type: 'trading',
    from_date: dateFilters.dateFrom ? format(dateFilters.dateFrom, 'yyyy-MM-dd') : undefined,
    to_date: dateFilters.dateTo ? format(dateFilters.dateTo, 'yyyy-MM-dd') : undefined,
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

  // Main React Query for Trading Customer Orders
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['tradingCustomerOrders', currentPage, activeSearch, statusFilter, dateFilters, companiesList, filters],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await tradingOrderService.searchOrders(currentPage, activeSearch);
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromDate = filters.from || filters.startDate;
        if (fromDate && String(fromDate).trim()) {
          payload.from = String(fromDate).split(' ')[0].trim();
        }

        const toDate = filters.to || filters.endDate;
        if (toDate && String(toDate).trim()) {
          payload.to = String(toDate).split(' ')[0].trim();
        }

        const customerVal = filters.customer !== undefined ? filters.customer : filters.customerId;
        if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
          const num = Array.isArray(customerVal) ? Number(customerVal[0]) : Number(customerVal);
          if (!isNaN(num) && num > 0) payload.customer = num;
        }

        const supplierVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
        if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
          const num = Array.isArray(supplierVal) ? Number(supplierVal[0]) : Number(supplierVal);
          if (!isNaN(num) && num > 0) payload.supplier = num;
        }

        const quotationVal = filters.quotation !== undefined ? filters.quotation : filters.quotationId;
        if (quotationVal !== undefined && quotationVal !== null && quotationVal !== '') {
          const num = Array.isArray(quotationVal) ? Number(quotationVal[0]) : Number(quotationVal);
          if (!isNaN(num) && num > 0) payload.quotation = num;
        }

        const salesPersonVal = filters.sales_person !== undefined ? filters.sales_person : filters.salesPersonId;
        if (salesPersonVal !== undefined && salesPersonVal !== null && salesPersonVal !== '') {
          const num = Array.isArray(salesPersonVal) ? Number(salesPersonVal[0]) : Number(salesPersonVal);
          if (!isNaN(num) && num > 0) payload.sales_person = num;
        }

        const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined) || (statusFilter !== 'all' ? statusFilter : undefined);
        if (approvalStatusVal && String(approvalStatusVal).trim()) {
          payload.approvalstatus = String(approvalStatusVal).trim();
        }

        const codeVal = filters.code || filters.orderNo;
        if (codeVal && String(codeVal).trim()) {
          payload.code = String(codeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          res = await tradingOrderService.filterOrders(payload);
        } else {
          res = await tradingOrderService.getOrders(currentPage);
        }
      }

      const rawData = res?.results || res?.data?.results || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

      const mappedOrders = rawData.map((item: any) => {
        const calculatedTotal = (item.agen_trad_po_idFROMTblMasterOrderTrading || []).reduce((sum: number, child: any) => {
          const q = parseFloat(child.quantity) || 0;
          const p = parseFloat(child.price) || 0;
          return sum + (q * p);
        }, 0);

        // Resolve Customer Name
        let customerName = '';
        const custObj = item.so_cutomer_id;
        if (custObj && typeof custObj === 'object') {
          customerName = custObj.com_displayname || custObj.com_name || String(custObj.id);
        } else if (custObj) {
          const match = companiesList.find((c: any) => String(c.id) === String(custObj));
          if (match) customerName = match.com_displayname || match.name || match.com_name;
        }
        if (!customerName) {
          customerName = `Customer #${custObj || 'N/A'}`;
        }

        // Currency code resolution
        const currencySymbol = getCurrencySymbol(item.so_cus_currency);

        return {
          id: String(item.id),
          orderDate: item.so_order_date ? new Date(item.so_order_date).toISOString().split('T')[0] : '',
          orderCode: item.so_code || `ORD-${item.id}`,
          customerName: customerName,
          customerPoNo: item.so_cus_pono || '',
          customerPoDate: item.so_cus_po_date ? new Date(item.so_cus_po_date).toISOString().split('T')[0] : '',
          supplierScNo: item.so_sup_scno || '',
          supplierScDate: item.so_sup_sc_date ? new Date(item.so_sup_sc_date).toISOString().split('T')[0] : '',
          supplierName: item.so_supplier_id?.com_displayname || item.so_supplier_id?.com_name || item.so_supplier_id?.name || '',
          salesPerson: item.so_sales_person_id?.username || item.so_sales_person_id?.first_name || item.so_sales_person_id?.name || '',
          discount: item.so_discount || '',
          remarks: item.so_remarks || '',
          totalValue: parseFloat(item.so_total_value) || calculatedTotal,
          currencySymbol: currencySymbol || '$',
          status: resolveTradingApprovalStatus(item),
          _rawData: item
        };
      });

      const totalCount = res?.count || res?.total || mappedOrders.length;
      return { orders: mappedOrders, totalRecords: totalCount };
    }
  });

  const orders = data?.orders || [];
  const totalRecords = data?.totalRecords || 0;
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.ceil(totalRecords / pageSize);

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'orderDate',
      header: 'Order date',
      width: 120,
      render: (c: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{c.orderDate ? c.orderDate.split('-').reverse().join('-') : ''}</span>
    },
    {
      key: 'orderCode',
      header: 'Order no',
      width: 120,
      render: (c: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer "
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/customer-order/overview/${c.id}`)}
        >
          {c.orderCode}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer',
      width: 200,
      render: (c: any) => <div className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{c.customerName}</div>
    },
    {
      key: 'customerPoNo',
      header: 'PO no',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">{c.customerPoNo}</span>
    },
    {
      key: 'customerPoDate',
      header: 'Customer PO Date',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{c.customerPoDate ? c.customerPoDate.split('-').reverse().join('-') : '-'}</span>
    },
    {
      key: 'supplierScNo',
      header: 'Supplier SC No',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">{c.supplierScNo || '-'}</span>
    },
    {
      key: 'supplierScDate',
      header: 'Supplier SC Date',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{c.supplierScDate ? c.supplierScDate.split('-').reverse().join('-') : '-'}</span>
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      width: 180,
      render: (c: any) => <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-tight">{c.supplierName || '-'}</span>
    },
    {
      key: 'salesPerson',
      header: 'Sales Person',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{c.salesPerson || '-'}</span>
    },
    {
      key: 'discount',
      header: 'Discount(%)',
      width: 120,
      className: "text-right",
      render: (c: any) => <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.discount ? `${c.discount}%` : '-'}</span>
    },
    {
      key: 'remarks',
      header: 'Remarks',
      width: 200,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[180px] block" title={c.remarks}>{c.remarks || '-'}</span>
    },
    {
      key: 'totalValue',
      header: 'Order value',
      width: 150,
      className: "text-right",
      render: (c: any) => <span className="text-right font-semibold text-slate-900 dark:text-white text-xs border-x dark:border-slate-800 bg-slate-50/10 dark:bg-transparent">{c.currencySymbol || '$'} {c.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      className: "text-center",
      render: (c: any) => {
        const status = resolveTradingApprovalStatus(c._rawData || c);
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
  ], [navigate, primaryColor]);

  const actions = (order: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(order._rawData || order);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 text-left dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Order management</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/customer-order/overview/${order.id}`)}>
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
                      toast.error("Editing is restricted while order is pending approval. Please cancel the order to make edits.");
                    } else if (isApproved) {
                      toast.error("Order is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/customer-order/edit/${order.id}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Order is pending approval. Cancel the order to make edits."
                      : "Order is approved. Editing is disabled."
                    : "Modify order"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Modify order
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setOrderToCancel(order._rawData || order);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel order
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => {
                      if (isPending) {
                        toast.error("Duplicating order is restricted while order is pending approval.");
                        return;
                      }
                      setOrderToDuplicate(order.id);
                      setDuplicateModalOpen(true);
                    }}
                  >
                    <Copy className="h-4 w-4 text-purple-500" /> Duplicate record
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => {
                      if (isPending) {
                        toast.error("Scheduling is restricted while order is pending approval.");
                        return;
                      }
                      if (order._rawData) {
                        navigate('/trading/schedule/create', { state: { orderData: order._rawData } });
                      } else {
                        toast.error('Failed to parse order details');
                      }
                    }}
                  >
                    <Calendar className="h-4 w-4 text-indigo-600" /> Schedule
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => navigate(`/trading/customer-order/print/${order.id}`)}
                  >
                    <Printer className="h-4 w-4 text-amber-600" /> Print Order
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => {
                      setOrderForMail(order);
                      setMailModalOpen(true);
                    }}
                  >
                    <Mail className="h-4 w-4 text-cyan-600" /> Order summary mail
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => {
                  setOrderToDelete(order.id);
                  setDeleteModalOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete record
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tradingOrderService.deleteOrder(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Trading order cancelled successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingCustomerOrders'] });
      setDeleteModalOpen(false);
      setOrderToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting order:', error);
      toast.error('Failed to cancel trading order');
    }
  });

  const confirmDelete = () => {
    if (orderToDelete) {
      deleteMutation.mutate(orderToDelete);
    }
  };

  const duplicateMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const fullOrderRes = await tradingOrderService.getOrderById(orderId);
      const data = Array.isArray(fullOrderRes?.data || fullOrderRes) ? (fullOrderRes?.data || fullOrderRes)[0] : (fullOrderRes?.data || fullOrderRes);

      if (!data) throw new Error("Order not found");

      const payload = {
        so_order_date: data.so_order_date,
        so_order_type: data.so_order_type,
        so_cutomer_id: data.so_cutomer_id?.id || data.so_cutomer_id,
        so_supplier_id: data.so_supplier_id?.id || data.so_supplier_id,
        so_cus_pono: data.so_cus_pono,
        so_cus_po_date: data.so_cus_po_date,
        so_cus_currency: data.so_cus_currency?.id || data.so_cus_currency,
        so_cus_payment_term_id: data.so_cus_payment_term_id?.id || data.so_cus_payment_term_id,
        so_cus_delivery_terms: data.so_cus_delivery_terms,
        so_discount: data.so_discount,
        so_remarks: data.so_remarks || "",
        so_sales_person_id: data.so_sales_person_id?.id || data.so_sales_person_id,
        q_catalog_id: data.q_catalog_id?.id || data.q_catalog_id,
        so_approval: 0,
        so_approver: 1,
        so_price_type: data.so_price_type || 1,
        so_tax_applicable: data.so_tax_applicable,
        so_tax_remarks: data.so_tax_remarks || "",
        so_sales_group: data.so_sales_group || "",
        so_quotation_no: data.so_quotation_no || "",
        so_packing_list_type: data.so_packing_list_type || "",
        so_product_type: data.so_product_type || 1,
        com_key: 1,
        agen_trad_po_idFROMTblMasterOrderTrading: (data.agen_trad_po_idFROMTblMasterOrderTrading || []).map((item: any) => ({
          product_id: item.product_id?.id || item.product_id,
          uom: item.uom || "PCS",
          packing_uom: item.packing_uom || "",
          quantity: item.quantity,
          price: item.price,
          discount: item.discount || "0",
          currency_id: data.so_cus_currency?.id || data.so_cus_currency,
          order_description: item.order_description || item.product_id?.p_name || "",
          remarks: item.remarks || "",
          design: item.design || "",
          agen_trad_po: "PO",
          specification: (item.specification || []).map((spec: any) => ({
            name: spec.name,
            customerSpec: spec.customerSpec || spec.customer_spec,
            supplierSpec: spec.supplierSpec || spec.supplier_spec
          }))
        }))
      };

      return tradingOrderService.createOrder(payload);
    },
    onSuccess: () => {
      toast.success('Trading order duplicated successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingCustomerOrders'] });
      setDuplicateModalOpen(false);
      setOrderToDuplicate(null);
    },
    onError: (error) => {
      console.error('Error duplicating order:', error);
      toast.error('Failed to duplicate trading order');
    }
  });

  const confirmDuplicate = () => {
    if (orderToDuplicate) {
      duplicateMutation.mutate(orderToDuplicate);
    }
  };

  const handlePrint = () => window.print();

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await tradingOrderService.exportOrders(activeSearch);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trading_orders_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Trading orders exported successfully');
    } catch (error) {
      console.error('Failed to export:', error);
      toast.error('Failed to export trading orders');
    } finally {
      setIsExporting(false);
    }
  };


  const hasActiveFilter = Boolean(searchQuery || activeSearch || Object.keys(filters).length > 0 || (statusFilter && statusFilter !== 'all'));
  const hasDataOrFilter = Boolean(totalRecords > 0 || orders.length > 0 || hasActiveFilter);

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
              <BreadcrumbPage>Customer order</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Customer Order Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} ORDERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <CustomerOrderFilterPopover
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
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {isExporting ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={displayKpiCards} isLoading={isLoadingKpi} renderCardHeaderRight={renderKpiHeaderRight} className="mb-4" />

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border p-2 shadow-sm text-left bg-white dark:bg-slate-900 dark:border-slate-800 space-y-2">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 text-sm text-slate-500 mb-2 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-2">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <>
                {/* Live Search */}
                <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                  <Input
                    placeholder="Search by code or customer..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* Create Action */}
            <Button
              className="h-9 px-4 shrink-0 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center text-white"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/customer-order/create')}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Create order
            </Button>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={orders}
            actions={actions}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={isLoading}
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
        title="Delete Trading Order"
        description="Are you sure you want to delete this trading order? This action cannot be undone."
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Customer Order"
        code={orderToCancel?.code || orderToCancel?.orderCode || orderToCancel?.so_code || (orderToCancel?.id ? `#${orderToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!orderToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingOrderService.updateOrder(orderToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Order cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['tradingCustomerOrders'] });
            refetch();
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel order");
          } finally {
            setIsCancelling(false);
            setOrderToCancel(null);
          }
        }}
      />

      <OrderSummaryMailModal
        isOpen={mailModalOpen}
        onClose={() => setMailModalOpen(false)}
        order={orderForMail}
        primaryColor={primaryColor}
      />

      <AlertDialog open={duplicateModalOpen} onOpenChange={(open) => !open && setDuplicateModalOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Duplicate Trading Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to duplicate this order? This will create a new order with the same details.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDuplicateModalOpen(false)} disabled={duplicateMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDuplicate();
              }}
              disabled={duplicateMutation.isPending}
              className="bg-purple-600 text-white hover:bg-purple-700 focus:ring-purple-600"
            >
              {duplicateMutation.isPending ? "Duplicating..." : "Duplicate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
