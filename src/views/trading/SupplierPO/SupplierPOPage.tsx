import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  Edit,
  Trash2,
  Eye,
  Calendar,
  MoreHorizontal,
  Copy,
  FileText,
  DollarSign,
  Clock,
  Users,
  TrendingUp,
  Printer,
  Mail
} from 'lucide-react';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { format } from 'date-fns';
import { SupplierPOFilterPopover, SupplierPOFilters } from './SupplierPOFilterPopover';
import { AdvancedFilterPopover } from '@/components/agency/AdvancedFilterPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { getDynamicKpiCurrencyOptions } from '@/utils/kpiCurrencyUtils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
import { supplierPOService } from '@/services/trading/supplierPOService';
import { dropdownService } from '@/services/dropdownService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles, handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { Ban } from 'lucide-react';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];


export default function TradingSupplierPOPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date }>({});
  const [filters, setFilters] = useState<SupplierPOFilters>({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [poToDelete, setPoToDelete] = useState<string | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [emailPo, setEmailPo] = useState<any | null>(null);
  const [poToCancel, setPoToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [poToDuplicate, setPoToDuplicate] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  // Fetch currencies for lookup
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || [];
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

  // Fetch customer orders for lookup
  const { data: ordsData } = useQuery({
    queryKey: ['tradingCustomerOrdersLookup'],
    queryFn: () => tradingOrderService.getOrders(1, { page_size: 500 })
  });

  const ordersList = useMemo(() => {
    return ordsData?.results || ordsData?.data?.results || (Array.isArray(ordsData) ? ordsData : []);
  }, [ordsData]);

  const { data: kpiData } = useQuery({
    queryKey: ['supplierPOKPI'],
    queryFn: () => supplierPOService.getSupplierPOKPI(),
  });

  const dynamicKpiCurrencyOptions = useMemo(() => {
    const metrics = kpiData?.data || kpiData;
    return getDynamicKpiCurrencyOptions(metrics?.cards || [], metrics);
  }, [kpiData]);

  const poCurrencyBreakdown: any[] = useMemo(() => {
    const metrics = kpiData?.data || kpiData;
    return Array.isArray(metrics?.currency_breakdown) ? metrics.currency_breakdown : [];
  }, [kpiData]);

  const filteredPoBreakdown = useMemo(() => {
    if (!kpiCurrency || kpiCurrency === 'ALL') return poCurrencyBreakdown;
    return poCurrencyBreakdown.filter(
      (cb) => String(cb.currency || '').toUpperCase() === kpiCurrency.toUpperCase()
    );
  }, [poCurrencyBreakdown, kpiCurrency]);

  // Main React Query for Supplier POs
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['tradingSupplierPOs', currentPage, activeSearch, statusFilter, dateFilters, filters, companiesList, currenciesList, ordersList],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await supplierPOService.searchPOs(currentPage, activeSearch);
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromVal = filters.from || filters.startDate;
        if (fromVal && String(fromVal).trim()) {
          const trimmed = String(fromVal).trim();
          payload.from = trimmed.includes(':') ? trimmed : `${trimmed} 00:00:00`;
        }

        const toVal = filters.to || filters.endDate;
        if (toVal && String(toVal).trim()) {
          const trimmed = String(toVal).trim();
          payload.to = trimmed.includes(':') ? trimmed : `${trimmed} 23:59:59`;
        }

        const supplierVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
        if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
          const num = Array.isArray(supplierVal) ? Number(supplierVal[0]) : Number(supplierVal);
          if (!isNaN(num) && num > 0) {
            payload.supplier = num;
          }
        }

        const customerVal = filters.customer !== undefined ? filters.customer : filters.customerId;
        if (customerVal !== undefined && customerVal !== null && customerVal !== '') {
          const num = Array.isArray(customerVal) ? Number(customerVal[0]) : Number(customerVal);
          if (!isNaN(num) && num > 0) {
            payload.customer = num;
          }
        }

        const orderVal = filters.order !== undefined ? filters.order : filters.orderReference;
        if (orderVal !== undefined && orderVal !== null && orderVal !== '') {
          const num = Array.isArray(orderVal) ? Number(orderVal[0]) : Number(orderVal);
          if (!isNaN(num) && num > 0) {
            payload.order = num;
          }
        }

        const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined) || (statusFilter !== 'all' ? statusFilter : undefined);
        if (approvalStatusVal && String(approvalStatusVal).trim()) {
          payload.approvalstatus = String(approvalStatusVal).trim();
        }

        const codeVal = filters.code || filters.poCode;
        if (codeVal && String(codeVal).trim()) {
          payload.code = String(codeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          res = await supplierPOService.filterPOs(payload);
        } else {
          res = await supplierPOService.getPOs(currentPage);
        }
      }

      const rawData = res?.results || res?.data?.results || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

      const mappedPOs = rawData.map((item: any) => {
        // Resolve Supplier Name
        let supplierName = '';
        const supObj = item.po_supplierkey;
        if (supObj && typeof supObj === 'object') {
          supplierName = supObj.com_displayname || supObj.com_name || String(supObj.id);
        } else if (supObj) {
          const match = companiesList.find((c: any) => String(c.id) === String(supObj));
          if (match) supplierName = match.com_displayname || match.name || match.com_name;
        }
        if (!supplierName) {
          supplierName = `Supplier #${supObj || 'N/A'}`;
        }

        // Resolve status
        const approvalStatus = resolveTradingApprovalStatus(item);

        // Resolve order ref and customer PO from ordersList lookup
        const orderId = typeof item.po_order_reference === 'object' ? item.po_order_reference?.id : item.po_order_reference;
        const matchedOrder = ordersList.find((o: any) => String(o.id) === String(orderId) || String(o.so_code) === String(orderId));

        let orderRef = '';
        if (item.po_order_reference && typeof item.po_order_reference === 'object') {
          orderRef = item.po_order_reference.so_code || String(item.po_order_reference.id);
        } else if (matchedOrder?.so_code) {
          orderRef = matchedOrder.so_code;
        } else if (item.po_order_reference) {
          orderRef = String(item.po_order_reference);
        }

        // Resolve customer PO
        let customerPO = '';
        if (item.so_cus_pono) {
          customerPO = String(item.so_cus_pono);
        } else if (item.po_order_reference && typeof item.po_order_reference === 'object') {
          customerPO = String(
            item.po_order_reference.so_cus_pono ||
            item.po_order_reference.so_cus_po_no ||
            item.po_order_reference.customer_po ||
            item.po_order_reference.customer_po_no ||
            ''
          );
        }
        if (!customerPO && matchedOrder) {
          customerPO = String(
            matchedOrder.so_cus_pono ||
            matchedOrder.so_cus_po_no ||
            matchedOrder.customer_po ||
            matchedOrder.customer_po_no ||
            ''
          );
        }
        if (!customerPO) {
          customerPO = String(
            item.po_cus_pono ||
            item.customer_po ||
            item.po_customer_po ||
            item.so_cus_po_no ||
            item.customer_po_no ||
            ''
          );
        }

        // Resolve currency symbol
        let currencySymbol = '$';
        const curObj = item.po_currency_key || item.po_currency || item.currency || item.po_order_reference?.so_cus_currency;
        let matchedCur: any = null;

        if (curObj && typeof curObj === 'object') {
          matchedCur = curObj;
        } else if (curObj) {
          const curIdStr = String(curObj);
          matchedCur = currenciesList.find((c: any) => String(c.id || c.value) === curIdStr);
        }

        if (matchedCur) {
          const code = (matchedCur.currency_code || matchedCur.code || matchedCur.currency_name || matchedCur.name || matchedCur.label || '').toUpperCase();
          const sym = matchedCur.currency_symbol || matchedCur.symbol;
          if (sym) {
            currencySymbol = sym.trim();
          } else if (code.includes('EUR') || code.includes('EURO')) {
            currencySymbol = '€';
          } else if (code.includes('INR') || code.includes('RUPEE') || code.includes('RUPEES')) {
            currencySymbol = '₹';
          } else if (code.includes('GBP') || code.includes('POUND')) {
            currencySymbol = '£';
          } else if (code.includes('USD') || code.includes('DOLLAR')) {
            currencySymbol = '$';
          } else {
            currencySymbol = code;
          }
        } else if (curObj) {
          const cStr = String(curObj);
          if (cStr === '2' || cStr.toUpperCase().includes('EUR')) currencySymbol = '€';
          else if (cStr === '3' || cStr.toUpperCase().includes('INR') || cStr.toUpperCase().includes('RUP')) currencySymbol = '₹';
          else if (cStr === '4' || cStr.toUpperCase().includes('GBP')) currencySymbol = '£';
        }

        // Calculate computed amount if total is not present
        const detailsList = item.PD_PIDinTblPurchaseorderdetailsTrading || [];
        const calculatedTotal = detailsList.reduce((sum: number, det: any) => {
          const q = parseFloat(det.pd_quantity) || 0;
          const p = parseFloat(det.pd_unit_price) || 0;
          return sum + (q * p);
        }, 0);

        return {
          id: String(item.id),
          poDate: item.po_date ? new Date(item.po_date) : new Date(),
          code: item.po_code || `T-PO-${item.id}`,
          type: item.po_type === 1 || String(item.po_type) === '1' ? 'Trading' : 'Service',
          scNo: item.po_sc_no || '',
          scDate: item.po_sc_date ? new Date(item.po_sc_date) : null,
          orderReference: orderRef,
          customerPO: customerPO,
          supplierName: supplierName,
          supplierAddress: item.po_supplier_address || '',
          shippingAddress: item.po_shipping_address || '',
          deliveryDate: item.po_delivery_date ? new Date(item.po_delivery_date) : null,
          totalAmount: parseFloat(item.po_total_amount) || calculatedTotal,
          currencySymbol: currencySymbol,
          status: approvalStatus,
          _rawItem: item
        };
      });

      const totalCount = res?.count || res?.total || mappedPOs.length;
      return { pos: mappedPOs, totalRecords: totalCount };
    }
  });

  const pos = data?.pos || [];
  const totalRecords = data?.totalRecords || 0;
  const totalPages = Math.ceil(totalRecords / pageSize);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => supplierPOService.deletePO(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Supplier purchase order deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOs'] });
      setDeleteModalOpen(false);
      setPoToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting purchase order:', error);
      toast.error('Failed to delete purchase order');
    }
  });

  const confirmDelete = () => {
    if (poToDelete) {
      deleteMutation.mutate(poToDelete);
    }
  };

  const duplicateMutation = useMutation({
    mutationFn: async (poId: string) => {
      const fullPoRes = await supplierPOService.getPOById(poId);
      const data = Array.isArray(fullPoRes?.data || fullPoRes) ? (fullPoRes?.data || fullPoRes)[0] : (fullPoRes?.data || fullPoRes);

      if (!data) throw new Error("PO not found");

      const payload = {
        po_date: data.po_date,
        po_type: data.po_type,
        po_order_reference: data.po_order_reference?.id || data.po_order_reference,
        po_currency_key: data.po_currency_key?.id || data.po_currency_key,
        po_supplierkey: data.po_supplierkey?.id || data.po_supplierkey,
        po_delivery_shedule: data.po_delivery_shedule,
        po_payment_terms: data.po_payment_terms?.id || data.po_payment_terms,
        po_delivery_date: data.po_delivery_date,
        po_total_amount: data.po_total_amount,
        po_shipping_address: data.po_shipping_address || "",
        po_approval_status: 0,
        po_supplier_address: data.po_supplier_address || "",
        po_special_instruction: data.po_special_instruction || "",
        po_termsand_conditions: data.po_termsand_conditions || "",
        po_sc_no: data.po_sc_no || null,
        po_sc_date: data.po_sc_date || null,
        so_sc_no: data.po_sc_no || null,
        so_sc_date: data.po_sc_date || null,
        po_approver: 1,
        com_key: 1,
        po_status: true,
        q_catalog_id: data.q_catalog_id?.id || data.q_catalog_id,
        PD_PIDinTblPurchaseorderdetailsTrading: (data.PD_PIDinTblPurchaseorderdetailsTrading || []).map((item: any) => ({
          pd_product_id: item.pd_product_id?.id || item.pd_product_id,
          pd_article_no: item.pd_article_no || "ART",
          pd_uom: item.pd_uom?.id || item.pd_uom,
          pd_quantity: item.pd_quantity,
          pd_unit_price: item.pd_unit_price,
          pd_total_amount: item.pd_total_amount,
          pd_delivery_date: item.pd_delivery_date || data.po_delivery_date,
          supplier_des: item.supplier_des || "",
          design_detail: item.design_detail || ""
        }))
      };

      return supplierPOService.createPO(payload);
    },
    onSuccess: () => {
      toast.success('Supplier purchase order duplicated successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOs'] });
      setDuplicateModalOpen(false);
      setPoToDuplicate(null);
    },
    onError: (error) => {
      console.error('Error duplicating purchase order:', error);
      toast.error('Failed to duplicate purchase order');
    }
  });

  const confirmDuplicate = () => {
    if (poToDuplicate) {
      duplicateMutation.mutate(poToDuplicate);
    }
  };

  const handlePrint = () => window.print();

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await supplierPOService.exportPOs(activeSearch);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `supplier_purchase_orders_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Purchase orders exported successfully');
    } catch (error) {
      console.error('Failed to export:', error);
      toast.error('Failed to export purchase orders');
    } finally {
      setIsExporting(false);
    }
  };

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'date',
      header: 'Date',
      width: 120,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-900 dark:text-white ">
          {po.poDate ? format(po.poDate, 'dd-MM-yyyy') : ''}
        </span>
      )
    },
    {
      key: 'code',
      header: 'Code',
      width: 150,
      render: (po: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/supplier-po/overview/${po.id}`)}
        >
          {po.code}
        </span>
      )
    },
    {
      key: 'type',
      header: 'Type',
      width: 100,
      render: (po: any) => (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-none uppercase">
          {po.type}
        </Badge>
      )
    },
    {
      key: 'scNo',
      header: 'PO SCNo',
      width: 150,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 ">
          {po.scNo}
        </span>
      )
    },
    {
      key: 'scDate',
      header: 'PO SC Date',
      width: 120,
      render: (po: any) => (
        <span className="text-xs text-slate-650 dark:text-slate-300 ">
          {po.scDate ? format(po.scDate, 'dd-MM-yyyy') : ''}
        </span>
      )
    },
    {
      key: 'orderReference',
      header: 'Order Reference',
      width: 150,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 ">
          {po.orderReference}
        </span>
      )
    },
    {
      key: 'customerPO',
      header: 'Customer PO',
      width: 150,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 ">
          {po.customerPO}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier Name',
      width: 180,
      render: (po: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px] uppercase tracking-tight block">
          {po.supplierName}
        </span>
      )
    },
    {
      key: 'supplierAddress',
      header: 'Supplier Address',
      width: 150,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-400 truncate max-w-[120px] block">
          {po.supplierAddress}
        </span>
      )
    },
    {
      key: 'shippingAddress',
      header: 'Shipping Address',
      width: 180,
      render: (po: any) => (
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-[150px] truncate block">
          {po.shippingAddress}
        </span>
      )
    },
    {
      key: 'deliveryDate',
      header: 'Delivery Date',
      width: 120,
      render: (po: any) => (
        po.deliveryDate ? (
          <div className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-500 ">
              {format(po.deliveryDate, 'dd-MM-yyyy')}
            </span>
          </div>
        ) : <span className="text-xs">N/A</span>
      )
    },
    {
      key: 'totalAmount',
      header: 'Total Amount',
      width: 150,
      className: 'text-right',
      render: (po: any) => (
        <span className="text-right font-bold text-slate-900 dark:text-white bg-slate-50/10 dark:bg-transparent text-xs block w-full">
          {po.currencySymbol || '$'} {po.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Approval Status',
      width: 130,
      className: 'text-center',
      render: (po: any) => {
        const status = resolveTradingApprovalStatus(po._rawItem || po);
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

  const actions = (po: any) => {
    const rawPo = po._rawItem || po;
    const isFullyShipped = Boolean(rawPo?.is_fully_shipped);
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(rawPo);
    const canEdit = isEditAllowed && !isFullyShipped;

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
              <DropdownMenuLabel>PO actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/supplier-po/overview/${po.id}`)}>
                <Eye className="h-4 w-4 text-blue-500" /> View details
              </DropdownMenuItem>

              <DropdownMenuItem
                disabled={!canEdit}
                className={cn(
                  "gap-2 font-medium",
                  !canEdit
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none"
                    : "cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                )}
                onClick={(e) => {
                  if (!canEdit) {
                    e.preventDefault();
                    if (isFullyShipped) {
                      toast.error("All items in this Purchase Order are fully shipped. Further modifications are restricted.");
                    } else if (isPending) {
                      toast.error("Editing is restricted while PO is pending approval. Please cancel the PO to make edits.");
                    } else if (isApproved) {
                      toast.error("PO is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/supplier-po/edit/${po.id}`);
                }}
                title={
                  !canEdit
                    ? isFullyShipped
                      ? "All items are fully shipped. Modifications are restricted."
                      : isPending
                        ? "PO is pending approval. Cancel the PO to make edits."
                        : "PO is approved. Editing is disabled."
                    : "Edit details"
                }
              >
                <Edit className={cn("h-4 w-4", !canEdit ? "text-slate-400" : "text-emerald-600")} /> Edit details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setPoToCancel(po._rawItem || po);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel PO
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => {
                      if (isPending) {
                        toast.error("Duplicating PO is restricted while PO is pending approval.");
                        return;
                      }
                      setPoToDuplicate(po.id);
                      setDuplicateModalOpen(true);
                    }}
                  >
                    <Copy className="h-4 w-4 text-purple-500" /> Duplicate record
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => navigate(`/trading/supplier-po/print/${po.id}`)}
                  >
                    <Printer className="h-4 w-4 text-amber-600" /> Print PO
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                    onClick={() => setEmailPo(po)}
                  >
                    <Mail className="h-4 w-4 text-blue-600" /> Send Email
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => {
                  setPoToDelete(po.id);
                  setDeleteModalOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete PO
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

  const dateFromStr = dateFilters.dateFrom ? format(dateFilters.dateFrom, 'yyyy-MM-dd') : '';
  const dateToStr = dateFilters.dateTo ? format(dateFilters.dateTo, 'yyyy-MM-dd') : '';

  const hasActiveFilter = Boolean(searchQuery || activeSearch || Object.keys(filters).length > 0 || (statusFilter && statusFilter !== 'all'));
  const hasDataOrFilter = Boolean(totalRecords > 0 || pos.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-full space-y-6"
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
              <BreadcrumbPage>Trading Purchase Order</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm mb-4">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Purchase Order Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} PURCHASE ORDERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <SupplierPOFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> {isExporting ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchase Orders</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.total_purchase_orders ?? kpiData?.data?.total_pos ?? totalRecords}</div>
            <p className="text-xs text-slate-400 mt-1 font-medium">Issued PO count</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Total PO Value</span>
            <div className="flex items-center gap-2">
              <Select value={kpiCurrency} onValueChange={(val) => setKpiCurrency(val || 'ALL')}>
                <SelectTrigger className="h-6 text-[10px] px-2 py-0 font-bold border rounded-md bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:ring-0 focus:ring-offset-0 min-w-[70px] max-w-[100px] shadow-none cursor-pointer">
                  <SelectValue placeholder="ALL" />
                </SelectTrigger>
                <SelectContent className="text-xs min-w-[120px]">
                  {dynamicKpiCurrencyOptions.map((c) => (
                    <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
          </div>
          <div className="mt-4">
            {filteredPoBreakdown.length > 1 ? (
              <div className="flex flex-col gap-1">
                {filteredPoBreakdown.map((cb: any) => (
                  <div key={cb.currency} className="flex items-baseline justify-between gap-2">
                    <span className="text-lg font-black text-slate-900 dark:text-white tracking-tight font-mono">
                      {cb.formatted_value}
                    </span>
                    {cb.order_count !== undefined && (
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                        {cb.currency} ({cb.order_count})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : filteredPoBreakdown.length === 1 ? (
              <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {filteredPoBreakdown[0].formatted_value}
              </div>
            ) : (
              <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {kpiData?.data?.total_po_value ?? kpiData?.data?.procurement_value ?? "$0"}
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1 font-medium">
              {filteredPoBreakdown.length === 1 && filteredPoBreakdown[0].order_count !== undefined
                ? `${filteredPoBreakdown[0].currency} (${filteredPoBreakdown[0].order_count})`
                : filteredPoBreakdown.length > 1
                  ? filteredPoBreakdown.map((cb: any) => cb.currency).join(', ')
                  : 'Committed spend'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Approvals</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.pending_approvals ?? kpiData?.data?.pending_delivery ?? 0}</div>
            <p className="text-xs text-slate-400 mt-1 font-medium">Awaiting approval</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Suppliers</span>
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.active_suppliers ?? 0}</div>
            <p className="text-xs text-slate-400 mt-1 font-medium">Active vendor network</p>
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col mb-6">
        {/* Upper table toolbar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-4 justify-between">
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
                    placeholder="Search by PO code, supplier..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (typeof setCurrentPage !== 'undefined') setCurrentPage(1);
                    }}
                  />
                </div>
              </>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/supplier-po/create')}
            >
              <Plus className="h-4 w-4" /> Create PO
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={pos}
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
        title="Delete Purchase Order"
        description="Are you sure you want to delete this purchase order? This action cannot be undone."
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Purchase Order"
        code={poToCancel?.poNumber || poToCancel?.po_number || poToCancel?.code || (poToCancel?.id ? `#${poToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!poToCancel?.id) return;
          try {
            setIsCancelling(true);
            await supplierPOService.updatePO(poToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Purchase order cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOs'] });
            refetch();
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel purchase order");
          } finally {
            setIsCancelling(false);
            setPoToCancel(null);
          }
        }}
      />

      <AlertDialog open={duplicateModalOpen} onOpenChange={(open) => !open && setDuplicateModalOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Duplicate Purchase Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to duplicate this purchase order? This will create a new PO with the same details.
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

      <DocumentEmailModal
        isOpen={!!emailPo}
        onClose={() => setEmailPo(null)}
        docType="Supplier PO"
        moduleLabel="Trading"
        docCode={emailPo?.po_code || emailPo?.poCode || (emailPo?.id ? `PPO-${emailPo.id}` : '')}
        partyLabel="Supplier"
        partyName={(() => {
          const s = emailPo?.po_sup_id || emailPo?.po_supplierkey || emailPo?.supplier;
          return typeof s === 'object' ? (s?.com_name || s?.com_displayname || '') : (emailPo?.supplierName || '');
        })()}
        companyId={(() => {
          const s = emailPo?.po_sup_id || emailPo?.po_supplierkey || emailPo?.supplier;
          return typeof s === 'object' ? s?.id : s;
        })()}
        defaultToEmails={(() => {
          const s = emailPo?.po_sup_id || emailPo?.po_supplierkey || emailPo?.supplier;
          return typeof s === 'object' && s?.com_email ? [s.com_email] : [];
        })()}
        summaryRows={emailPo ? [
          { label: 'PO No', value: emailPo.po_code || emailPo.poCode || '-' },
          { label: 'Supplier SC No', value: emailPo.po_sup_scno || emailPo.po_sc_no || '-' },
          { label: 'PO Date', value: emailPo.po_date ? String(emailPo.po_date).slice(0, 10) : '-' },
        ] : []}
        primaryColor={primaryColor}
      />
    </motion.div>
  );
}
