import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  Tag,
  X,
  Edit3,
  AlertTriangle,
  CheckCircle2,
  Percent,
  CreditCard,
  MapPin,
  ChevronRight,
  History,
  Clock,
  Eye,
  Building,
  Mail,
  Phone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { dropdownService } from '@/services/dropdownService';
import { format } from 'date-fns';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


const resolveRecordPath = (stageCode: string, record: any) => {
  const code = stageCode.toLowerCase();
  const id = record.id || record.record_id || record.record_pk || record.pk;
  if (!id) return null;

  if (code.includes('enquiry')) {
    return `/trading/enquiry/overview/${id}`;
  } else if (code.includes('customer_offer') || code.includes('customeroffer') || code.includes('quotation') || code.includes('offer')) {
    if (code.includes('supplier')) {
      return `/trading/supplier-offer/overview/${id}`;
    }
    return `/trading/customer-offer/overview/${id}`;
  } else if (code.includes('supplier_offer') || code.includes('supplieroffer')) {
    return `/trading/supplier-offer/overview/${id}`;
  } else if (code.includes('customer_order') || code.includes('customerorder') || code.includes('order')) {
    return `/trading/customer-order/overview/${id}`;
  } else if (code.includes('supplier_po') || code.includes('supplierpo') || code.includes('purchase_order') || code.includes('po')) {
    return `/trading/supplier-po/overview/${id}`;
  } else if (code.includes('price_list') || code.includes('pricelist')) {
    return `/trading/price-list/overview/${id}`;
  } else if (code.includes('packing_list') || code.includes('packinglist')) {
    return `/trading/packing-list/overview/${id}`;
  } else if (code.includes('schedule')) {
    return `/trading/schedule/overview/${id}`;
  } else if (code.includes('shipment') || code.includes('despatch') || code.includes('delivery')) {
    return `/trading/shipment-details/overview/${id}`;
  } else if (code.includes('invoice') || code.includes('proforma')) {
    return `/trading/invoice-one-one/overview/${id}`;
  }
  return null;
};

const getRecordName = (record: any) => {
  if (!record) return 'Document';
  return (
    record.enquiry_number ||
    record.offer_number ||
    record.po_number ||
    record.invoice_number ||
    record.order_number ||
    record.packing_list_number ||
    record.shipment_number ||
    record.code ||
    record.number ||
    record.e_code ||
    record.po_code ||
    record.invoice_code ||
    record.order_code ||
    record.name ||
    record.title ||
    `ID: ${record.id || record.record_id || record.pk || 'N/A'}`
  );
};

const getStatusStyles = (status: string, recordExists: boolean) => {
  const s = status?.toLowerCase() || '';
  if (recordExists || s === 'completed' || s === 'approved' || s === 'ordered' || s === 'dispatched') {
    return {
      dot: 'bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950/30',
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/30 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/20',
      badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
    };
  }
  if (s === 'active' || s === 'pending' || s === 'current' || s === 'in progress') {
    return {
      dot: 'bg-blue-500 ring-4 ring-blue-100 dark:ring-blue-950/30',
      text: 'text-blue-700 dark:text-blue-400',
      bg: 'bg-blue-50/50 dark:bg-blue-950/10 border-blue-100 dark:border-blue-900/30 hover:bg-blue-100/50 dark:hover:bg-blue-900/20',
      badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
    };
  }
  return {
    dot: 'bg-slate-300 ring-4 ring-slate-100 dark:ring-slate-800/40',
    text: 'text-slate-500 dark:text-slate-400',
    bg: 'bg-slate-50/30 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800/50 hover:bg-slate-100/30 dark:hover:bg-slate-800/30',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-400'
  };
};

export default function TradingCustomerOrderOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'AMENDMENT' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedAmendment, setSelectedAmendment] = useState<any | null>(null);

  // Load order details
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingCustomerOrder', id],
    queryFn: () => tradingOrderService.getOrderById(id!),
    enabled: !!id,
  });

  const order = useMemo(() => {
    if (!rawData) return null;
    const data = rawData.data !== undefined ? rawData.data : rawData;
    if (data && typeof data === 'object' && Array.isArray(data.results)) {
      return data.results[0] || null;
    }
    if (Array.isArray(data)) {
      return data[0] || null;
    }
    return data;
  }, [rawData]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(order, [order?.so_code, order?.order_code, order?.code], id),
    [order, id]
  );

  const realOrderId = useMemo(() => {
    return order?.id || id;
  }, [order, id]);

  const { data: amendHistoryRes, isLoading: isAmendLoading } = useQuery({
    queryKey: ['tradingCustomerOrderAmendHistory', realOrderId],
    queryFn: async () => {
      if (!realOrderId) return null;
      return await tradingOrderService.getAmendHistory(realOrderId);
    },
    enabled: !!realOrderId && activeTab === 'AMENDMENT',
  });

  const amendHistoryList = useMemo(() => {
    if (!amendHistoryRes) return [];
    const raw = amendHistoryRes?.data || amendHistoryRes?.results || (Array.isArray(amendHistoryRes) ? amendHistoryRes : []);
    return Array.isArray(raw) ? raw : [];
  }, [amendHistoryRes]);

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingCustomerOrderWorkflow', autogenCode],
    queryFn: () => tradingOrderService.getTransactionWorkflow(autogenCode!),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'order', order);

  const orderCode = order ? (order.so_code || `ORD-${order.id}`) : undefined;

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCustomers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const { data: supData } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const suppliersList = useMemo(() => {
    return Array.isArray(supData) ? supData : supData?.data || [];
  }, [supData]);

  // Fetch products for lookup
  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const productsList = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  // Fetch payment terms for lookup
  const { data: ptData } = useQuery({
    queryKey: ['paymentTerms'],
    queryFn: () => dropdownService.getPaymentTerms()
  });

  const paymentTermsList = useMemo(() => {
    return Array.isArray(ptData) ? ptData : ptData?.data || [];
  }, [ptData]);

  // Fetch sales persons for lookup
  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const salesPersonsList = useMemo(() => {
    return Array.isArray(spData) ? spData : spData?.data || [];
  }, [spData]);

  // Fetch UOMs for lookup
  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const uomsList = useMemo(() => {
    return Array.isArray(uomData) ? uomData : (Array.isArray(uomData?.data) ? uomData.data : (uomData?.results || []));
  }, [uomData]);

  const customerName = useMemo(() => {
    if (!order) return 'N/A';
    const targetId = order.so_cutomer_id;
    if (targetId && typeof targetId === 'object') {
      return targetId.com_displayname || targetId.com_name || String(targetId.id);
    }
    if (targetId) {
      const match = companiesList.find((c: any) => String(c.id) === String(targetId));
      if (match) return match.com_displayname || match.name || match.com_name;
    }
    return `Customer #${targetId || 'N/A'}`;
  }, [order, companiesList]);

  const supplierName = useMemo(() => {
    if (!order) return 'N/A';
    const targetId = order.so_supplier_id;
    if (targetId && typeof targetId === 'object') {
      return targetId.com_displayname || targetId.com_name || String(targetId.id);
    }
    if (targetId) {
      const match = suppliersList.find((c: any) => String(c.id) === String(targetId));
      if (match) return match.com_displayname || match.name || match.com_name;
    }
    return `Supplier #${targetId || 'N/A'}`;
  }, [order, suppliersList]);

  const paymentTermsName = useMemo(() => {
    if (!order) return 'N/A';
    const ptId = order.so_cus_payment_term_id;
    if (ptId && typeof ptId === 'object') {
      return ptId.name || ptId.pt_name || String(ptId.id);
    }
    if (ptId) {
      const match = paymentTermsList.find((p: any) => String(p.id) === String(ptId));
      if (match) return match.name || match.pt_name || String(match.id);
    }
    return 'N/A';
  }, [order, paymentTermsList]);

  const salesPersonName = useMemo(() => {
    if (!order) return 'N/A';
    const spId = order.so_sales_person_id;
    if (spId && typeof spId === 'object') {
      return spId.display_name || spId.username || spId.salesperson || String(spId.id);
    }
    if (spId) {
      const match = salesPersonsList.find((u: any) => String(u.id) === String(spId));
      if (match) return match.display_name || match.username || match.name || match.first_name;
    }
    return `Person #${spId || 'N/A'}`;
  }, [order, salesPersonsList]);

  const currencySymbol = useMemo(() => {
    if (!order) return '$';
    return getCurrencySymbol(order.so_cus_currency);
  }, [order]);

  const resolveUomName = (rawUom: any, productObj: any): string => {
    // 1. If rawUom is an object with uom_name / name / uom_code
    if (rawUom && typeof rawUom === 'object') {
      const name = rawUom.uom_name || rawUom.name || rawUom.label || rawUom.uom_code;
      if (name) return String(name);
    }

    // 2. If rawUom is a number or numeric string (like "1"), find match in uomsList
    if (rawUom !== undefined && rawUom !== null && rawUom !== '') {
      const strVal = String(rawUom).trim();
      const matched = uomsList.find((u: any) => String(u.id) === strVal || String(u.value) === strVal);
      if (matched) {
        return matched.uom_name || matched.name || matched.label || matched.uom_code || strVal;
      }
      // If it's a string name (not numeric, and not 'PCS'/'N/A'), return it
      if (isNaN(Number(strVal)) && strVal.toUpperCase() !== 'PCS' && strVal.toUpperCase() !== 'N/A') {
        return strVal;
      }
    }

    // 3. Check productObj (can be productId object or resolvedProduct)
    if (productObj) {
      if (productObj.p_uom && typeof productObj.p_uom === 'object') {
        const pUomName = productObj.p_uom.uom_name || productObj.p_uom.name || productObj.p_uom.label || productObj.p_uom.uom_code;
        if (pUomName) return String(pUomName);
      }
      if (productObj.p_uom !== undefined && productObj.p_uom !== null && productObj.p_uom !== '') {
        const pUomStr = String(productObj.p_uom).trim();
        const matched = uomsList.find((u: any) => String(u.id) === pUomStr || String(u.value) === pUomStr);
        if (matched) {
          return matched.uom_name || matched.name || matched.label || matched.uom_code || pUomStr;
        }
        if (isNaN(Number(pUomStr))) return pUomStr;
      }

      if (productObj.uom_name) return String(productObj.uom_name);
      if (productObj.uom && typeof productObj.uom === 'object') {
        const uName = productObj.uom.uom_name || productObj.uom.name || productObj.uom.label;
        if (uName) return String(uName);
      }
      if (productObj.uom && isNaN(Number(productObj.uom))) {
        return String(productObj.uom);
      }
      if (productObj.p_packing_quantity_uom) {
        return String(productObj.p_packing_quantity_uom);
      }
    }

    // 4. Fallback to rawUom string if provided, or 'PCS'
    if (rawUom !== undefined && rawUom !== null && rawUom !== '') {
      return String(rawUom).trim();
    }
    return 'PCS';
  };

  const resolvedItems = useMemo(() => {
    if (!order) return [];
    const itemsRaw = order.agen_trad_po_idFROMTblMasterOrderTrading || order.items || order.details || order.order_details || [];
    return itemsRaw.map((item: any) => {
      const productId = item.product_id || item.od_product_id || item.otoid_product_id;
      const isObj = typeof productId === 'object' && productId !== null;
      const pId = isObj ? productId.id : productId;
      const resolvedProduct = productsList.find((p: any) => p.id === pId || String(p.id) === String(pId));

      const productCode = (isObj ? productId.p_code : null) || resolvedProduct?.p_code || resolvedProduct?.code || item.article_no || item.otoid_article_no || `PROD-${pId || 'N/A'}`;
      const productName = (isObj ? (productId.p_name || productId.name || productId.product_name) : null) || resolvedProduct?.p_name || resolvedProduct?.name || item.product_name || item.otoid_product_name || 'N/A';

      const itemRawUom = item.uom_name || item.uom || item.otoid_uom || item.pd_uom || item.uom_id || item.otoid_uom_id || item.pd_uom_id || item.packing_uom;
      const productObj = isObj ? productId : resolvedProduct;

      let productUom = resolveUomName(itemRawUom, productObj);
      if ((!productUom || productUom === 'PCS') && resolvedProduct && resolvedProduct !== productObj) {
        productUom = resolveUomName(itemRawUom, resolvedProduct);
      }

      const q = parseFloat(item.quantity ?? item.otoid_quantity ?? item.pd_quantity ?? 0) || 0;
      const p = parseFloat(item.price ?? item.otoid_price ?? item.pd_unit_price ?? 0) || 0;

      return {
        ...item,
        id: item.id || String(pId || Math.random()),
        articleNo: productCode,
        productName: productName,
        description: item.order_description || item.description || '-',
        quantity: q,
        pricePerUnit: p,
        total: q * p,
        uom: productUom
      };
    });
  }, [order, productsList, uomsList]);

  const orderDateFormatted = useMemo(() => {
    if (!order?.so_order_date) return '';
    return format(new Date(order.so_order_date), 'dd/MM/yyyy');
  }, [order]);

  const poDateFormatted = useMemo(() => {
    if (!order?.so_cus_po_date) return '';
    return format(new Date(order.so_cus_po_date), 'dd/MM/yyyy');
  }, [order]);

  const scDateFormatted = useMemo(() => {
    if (!order?.so_sup_sc_date) return '';
    return format(new Date(order.so_sup_sc_date), 'dd/MM/yyyy');
  }, [order]);

  const totalValue = useMemo(() => {
    if (!resolvedItems.length) return 0;
    return resolvedItems.reduce((sum, item) => sum + item.total, 0);
  }, [resolvedItems]);

  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Order Overview...</span>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Order not found</p>
        <Button onClick={() => navigate('/trading/customer-order')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
      </div>
    );
  }

  const orderStatus = resolveTradingApprovalStatus(order);



  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top back/breadcrumb row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
          <div className="space-y-1 text-left">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/customer-order">Customer Orders</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Order</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Customer Order Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/customer-order')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
            </Button>
          </div>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-3 md:p-4 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
              <div className="text-left">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md" style={{ color: primaryColor }}>
                    Trading Customer Order
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Date: {orderDateFormatted}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {orderCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{customerName}</span></p>
                  <p>Supplier: <span className="font-semibold text-slate-700 dark:text-slate-300">{supplierName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(orderStatus)
                  )}>
                    {orderStatus}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setEmailModalOpen(true)}
                    className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
                  >
                    <Mail className="h-4 w-4" /> Send Email
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/customer-order/edit/${order.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit Order
                  </Button>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'TRANSACTION', 'AMENDMENT', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
                      isActive ? "text-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    {tab === 'APPROVAL_STATUS' ? 'APPROVAL STATUS' : tab}
                    {tab === 'APPROVAL_STATUS' && approvalData?.current_status === 'PENDING' && (
                      <span className={cn("h-2 w-2 rounded-full", approvalData?.can_approve ? "bg-blue-500 animate-pulse" : "bg-amber-500")} />
                    )}
                    {isActive && (
                      <motion.div
                        layoutId="activeTabIndicator"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'OVERVIEW' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4 text-left">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Order Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Supplier Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{supplierName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Sales Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{salesPersonName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Order Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{orderDateFormatted}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer PO No</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                {order.so_cus_pono} <span className="text-slate-400 text-xs">({poDateFormatted})</span>
                              </p>
                            </div>
                          </div>

                          {order.so_sup_scno && (
                            <div className="flex items-center gap-3">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Supplier SC No</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                  {order.so_sup_scno} <span className="text-slate-400 text-xs">({scDateFormatted})</span>
                                </p>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-3">
                            <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Payment Terms</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{paymentTermsName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Delivery Terms</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{order.so_cus_delivery_terms || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Percent className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Order Discount</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{order.so_discount || 0}%</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      {(orderStatus === 'APPROVED' || orderStatus === 'Auto Approved' || orderStatus === 'Auto Approval') && (
                        <div className="flex gap-3 p-4 rounded-xl border border-emerald-200/50 bg-emerald-50/30 dark:bg-emerald-950/10 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                          <div>
                            <p className="text-sm font-semibold">{(orderStatus === 'Auto Approved' || orderStatus === 'Auto Approval') ? 'Order Auto Approved' : 'Order Approved'}</p>
                            <p className="text-xs opacity-90 mt-0.5">This customer order has been confirmed by all parties. Shipping planning and schedule dispatching is underway.</p>
                          </div>
                        </div>
                      )}

                      {orderStatus === 'PENDING' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                          <div>
                            <p className="text-sm font-semibold">Awaiting Validation</p>
                            <p className="text-xs opacity-90 mt-0.5">This sales contract details are still pending confirmation from the admin review team.</p>
                          </div>
                        </div>
                      )}

                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Confirmed Line Items
                          </h4>
                          <span className="text-xs font-bold text-slate-500">
                            Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{getCurrencySymbol(order.so_cus_currency)} {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                          </span>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Product Name</TableHead>
                              <TableHead className="dark:text-slate-350">Description</TableHead>
                              <TableHead className="text-center dark:text-slate-350">UOM</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Price/Unit</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Total</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {resolvedItems.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={7} className="text-center py-4 text-slate-500">
                                  No items found in this order
                                </TableCell>
                              </TableRow>
                            ) : (
                              resolvedItems.map((item: any) => (
                                <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs">{item.articleNo}</TableCell>
                                  <TableCell className="text-slate-800 dark:text-slate-200 text-xs font-medium">{item.productName}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                  <TableCell className="text-center text-slate-500 dark:text-slate-400 text-xs">{item.uom}</TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()}</TableCell>
                                  <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs">{currencySymbol} {item.pricePerUnit.toFixed(4)} / {item.uom}</TableCell>
                                  <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs">{currencySymbol} {item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      {order.so_remarks && (
                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Remarks / Special Instructions</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                            {order.so_remarks}
                          </p>
                        </div>
                      )}

                      <EntityAttachments
                        entityType="trading_customer_order"
                        entityId={realOrderId || id}
                        readOnly
                        title="Order Attachments"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isLoading} />
                  </div>
                )}

                {activeTab === 'AMENDMENT' && (
                  <div className="py-4 w-full space-y-6 text-left">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent p-5 rounded-2xl border border-amber-500/20 backdrop-blur-sm">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          <History className="h-6 w-6" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                            Amendment History Log
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                              {amendHistoryList.length} {amendHistoryList.length === 1 ? 'Revision' : 'Revisions'}
                            </span>
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Complete audit record of changes, quantities, pricing, and reasons between customer order edits.
                          </p>
                        </div>
                      </div>
                    </div>

                    {isAmendLoading ? (
                      <div className="flex flex-col items-center justify-center py-16 space-y-3">
                        <div className="h-8 w-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading amendment history...</p>
                      </div>
                    ) : amendHistoryList.length === 0 ? (
                      <div className="bg-white/60 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
                        <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 flex items-center justify-center mx-auto border border-amber-100 dark:border-amber-900/30">
                          <FileText className="h-6 w-6" />
                        </div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Amendment History Found</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                          No previous amendments or revisions have been recorded for this customer order yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {amendHistoryList.map((item: any, idx: number) => {
                          const lines = item.lines || [];
                          const customerName = item.so_cutomer_id?.com_displayname || item.so_cutomer_id?.com_name || '';
                          const supplierName = item.so_supplier_id?.com_displayname || item.so_supplier_id?.com_name || '';
                          const paymentTerm = item.so_cus_payment_term_id?.pt_name || item.so_cus_payment_term_id?.pt_code || '';
                          const formattedDate = item.archived_date ? new Date(item.archived_date).toLocaleString() : '';

                          const totalQty = lines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity) || 0), 0);
                          const totalVal = lines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity) || 0) * (parseFloat(l.price) || 0)), 0);

                          return (
                            <div
                              key={item.id || idx}
                              className="bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200"
                            >
                              {/* Header section of each Amendment card */}
                              <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50/80 via-amber-50/30 to-transparent dark:from-slate-900/80 dark:via-amber-950/20 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="px-3 py-1 rounded-lg bg-amber-500 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5">
                                    <History className="h-3.5 w-3.5" />
                                    Amendment #{item.amendment_no ?? 0}
                                  </span>
                                  
                                  {item.amendment_reason && (
                                    <span className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold text-xs border border-amber-200/80 dark:border-amber-900/50 flex items-center gap-1.5">
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                      Reason: <span className="font-bold">{item.amendment_reason}</span>
                                    </span>
                                  )}
                                </div>

                                {formattedDate && (
                                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                    <span>Archived: <strong className="text-slate-700 dark:text-slate-300">{formattedDate}</strong></span>
                                  </div>
                                )}

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedAmendment(item)}
                                  className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/40 dark:hover:text-amber-300 gap-1.5 shadow-sm rounded-lg text-xs font-semibold"
                                >
                                  <Eye className="h-3.5 w-3.5 text-amber-500" />
                                  Preview
                                </Button>
                              </div>

                              {/* Sub-Header Metadata bar */}
                              <div className="p-4 sm:p-5 grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50/40 dark:bg-slate-950/30 text-xs border-b border-slate-100 dark:border-slate-800/60">
                                <div>
                                  <span className="text-slate-400 block font-medium">Order / PO Code</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.so_code || ''} {item.so_cus_pono ? `(PO: ${item.so_cus_pono})` : ''}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Customer</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{customerName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Supplier</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{supplierName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Payment & Terms</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">{paymentTerm} {item.so_cus_delivery_terms ? `| ${item.so_cus_delivery_terms}` : ''}</span>
                                </div>
                              </div>

                              {/* Line Items Table */}
                              <div className="p-4 sm:p-5 space-y-3">
                                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                  <FileText className="h-3.5 w-3.5 text-indigo-500" /> Snapshot Line Items ({lines.length})
                                </h5>

                                <div className="rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                                  <Table>
                                    <TableHeader className="bg-slate-50 dark:bg-slate-900/60">
                                      <TableRow className="dark:border-slate-800">
                                        <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Article No / Code</TableHead>
                                        <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Product Name</TableHead>
                                        <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Quantity</TableHead>
                                        <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Price / Unit</TableHead>
                                        <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Total</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {lines.map((line: any, lIdx: number) => {
                                        const pObj = line.product_id || {};
                                        const pCode = pObj.p_article_no || pObj.p_code || '';
                                        const pName = pObj.p_name || '';
                                        const qtyNum = parseFloat(line.quantity) || 0;
                                        const priceNum = parseFloat(line.price) || 0;
                                        const total = qtyNum * priceNum;

                                        return (
                                          <TableRow key={line.id || lIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 dark:border-slate-800">
                                            <TableCell className="text-xs font-semibold text-slate-800 dark:text-slate-200">{pCode}</TableCell>
                                            <TableCell className="text-xs text-slate-700 dark:text-slate-300 max-w-[280px] truncate">{pName}</TableCell>
                                            <TableCell className="text-xs font-bold text-slate-800 dark:text-slate-200 text-right">{qtyNum.toLocaleString()} {line.uom || ''}</TableCell>
                                            <TableCell className="text-xs text-slate-700 dark:text-slate-300 text-right">{currencySymbol}{priceNum.toFixed(2)}</TableCell>
                                            <TableCell className="text-xs font-extrabold text-slate-900 dark:text-white text-right">{currencySymbol}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                                          </TableRow>
                                        );
                                      })}
                                    </TableBody>
                                  </Table>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblmasterordertrading"
                      objectId={String(order?.id || id || '')}
                      objectRepr={String(order?.so_code || order?.soCode || '')}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="order"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingCustomerOrder', id], ['tradingCustomerOrders']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>

        {/* Detailed Amendment Record Modal */}
        <AnimatePresence>
          {selectedAmendment && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ duration: 0.2 }}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden my-auto"
              >
                {/* Modal Header */}
                <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-10">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/20">
                      <History className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                          Amendment #{selectedAmendment.amendment_no ?? 0}
                        </span>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {selectedAmendment.so_code || ''}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                        Detailed Amendment Record
                      </h2>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedAmendment(null)}
                    className="rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-6 text-slate-700 dark:text-slate-300">
                  {/* Top Metadata Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-slate-400 block font-medium">Archived Date</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedAmendment.archived_date ? new Date(selectedAmendment.archived_date).toLocaleString() : 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Amendment Reason</span>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {selectedAmendment.amendment_reason || 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Customer PO No / Date</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedAmendment.so_cus_pono || 'N/A'}
                        {selectedAmendment.so_cus_po_date ? ` (${new Date(selectedAmendment.so_cus_po_date).toLocaleDateString()})` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-medium">Order Date</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {selectedAmendment.so_order_date || 'N/A'}
                      </span>
                    </div>
                  </div>

                  {/* Financial & Delivery Parameters */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                      <span className="text-slate-400 flex items-center gap-1 font-medium">
                        <Tag className="h-3.5 w-3.5 text-primary" /> Delivery Terms
                      </span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {selectedAmendment.so_cus_delivery_terms || 'N/A'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                      <span className="text-slate-400 flex items-center gap-1 font-medium">
                        <CreditCard className="h-3.5 w-3.5 text-emerald-500" /> Payment Terms
                      </span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {selectedAmendment.so_cus_payment_term_id?.pt_name || selectedAmendment.so_cus_payment_term_id?.pt_code || 'N/A'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                      <span className="text-slate-400 flex items-center gap-1 font-medium">
                        <Percent className="h-3.5 w-3.5 text-blue-500" /> Discount %
                      </span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {selectedAmendment.so_discount ?? 0}%
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                      <span className="text-slate-400 flex items-center gap-1 font-medium">
                        <User className="h-3.5 w-3.5 text-purple-500" /> Sales Person
                      </span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {selectedAmendment.so_sales_person_id?.username || selectedAmendment.so_sales_person_id?.first_name || 'N/A'}
                      </p>
                    </div>
                  </div>

                  {/* Customer and Supplier Parties Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
                      <div className="flex items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                        <Building className="h-4 w-4 text-blue-500" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Customer Details</h4>
                      </div>
                      {selectedAmendment.so_cutomer_id ? (
                        <div className="space-y-2 text-xs">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-sm">
                              {selectedAmendment.so_cutomer_id.com_displayname || selectedAmendment.so_cutomer_id.com_name}
                            </p>
                            <p className="text-slate-400 font-mono text-[11px]">Code: {selectedAmendment.so_cutomer_id.com_code}</p>
                          </div>
                          {(selectedAmendment.so_cutomer_id.com_email || selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone) && (
                            <div className="space-y-1 pt-1 text-slate-600 dark:text-slate-400">
                              {selectedAmendment.so_cutomer_id.com_email && (
                                <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_cutomer_id.com_email}</p>
                              )}
                              {(selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone) && (
                                <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone}</p>
                              )}
                            </div>
                          )}
                          <div className="pt-1 text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span>
                              {[
                                selectedAmendment.so_cutomer_id.com_street,
                                selectedAmendment.so_cutomer_id.com_city,
                                selectedAmendment.so_cutomer_id.com_state,
                                selectedAmendment.so_cutomer_id.com_zip,
                              ].filter(Boolean).join(', ') || 'No address provided'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Customer details not available</p>
                      )}
                    </div>

                    <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
                      <div className="flex items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                        <Building className="h-4 w-4 text-emerald-500" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Supplier Details</h4>
                      </div>
                      {selectedAmendment.so_supplier_id ? (
                        <div className="space-y-2 text-xs">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-sm">
                              {selectedAmendment.so_supplier_id.com_displayname || selectedAmendment.so_supplier_id.com_name}
                            </p>
                            <p className="text-slate-400 font-mono text-[11px]">Code: {selectedAmendment.so_supplier_id.com_code}</p>
                          </div>
                          {(selectedAmendment.so_supplier_id.com_email || selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone) && (
                            <div className="space-y-1 pt-1 text-slate-600 dark:text-slate-400">
                              {selectedAmendment.so_supplier_id.com_email && (
                                <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_supplier_id.com_email}</p>
                              )}
                              {(selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone) && (
                                <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone}</p>
                              )}
                            </div>
                          )}
                          <div className="pt-1 text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span>
                              {[
                                selectedAmendment.so_supplier_id.com_street,
                                selectedAmendment.so_supplier_id.com_city,
                                selectedAmendment.so_supplier_id.com_state,
                                selectedAmendment.so_supplier_id.com_zip,
                              ].filter(Boolean).join(', ') || 'No address provided'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Supplier details not available</p>
                      )}
                    </div>
                  </div>

                  {/* Snapshot Line Items Table */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      Snapshot Line Items ({(selectedAmendment.lines || []).length})
                    </h4>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                      <Table>
                        <TableHeader className="bg-slate-100/80 dark:bg-slate-800/80">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 w-12">#</TableHead>
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Article No</TableHead>
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Product Name</TableHead>
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Quantity</TableHead>
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Price</TableHead>
                            <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Line Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(selectedAmendment.lines || []).map((line: any, idx: number) => {
                            const pObj = line.product_id || {};
                            const pCode = pObj.p_article_no || pObj.p_code || '';
                            const pName = pObj.p_name || '';
                            const qty = parseFloat(line.quantity) || 0;
                            const prc = parseFloat(line.price) || 0;
                            const total = qty * prc;

                            return (
                              <TableRow key={line.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 dark:border-slate-800">
                                <TableCell className="text-xs font-mono text-slate-400">{idx + 1}</TableCell>
                                <TableCell className="text-xs font-bold text-slate-900 dark:text-white font-mono">{pCode}</TableCell>
                                <TableCell className="text-xs text-slate-700 dark:text-slate-300 max-w-[280px] truncate">{pName}</TableCell>
                                <TableCell className="text-xs font-bold text-slate-800 dark:text-slate-200 text-right">{qty.toLocaleString()} {line.uom || ''}</TableCell>
                                <TableCell className="text-xs text-slate-700 dark:text-slate-300 text-right">{currencySymbol}{prc.toFixed(2)}</TableCell>
                                <TableCell className="text-xs font-extrabold text-slate-900 dark:text-white text-right">{currencySymbol}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>

                      {(() => {
                        const sLines = selectedAmendment.lines || [];
                        const totalQtySum = sLines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity) || 0), 0);
                        const totalValSum = sLines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity) || 0) * (parseFloat(l.price) || 0)), 0);
                        return (
                          <div className="p-4 bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs font-bold">
                            <span className="text-slate-600 dark:text-slate-300">
                              Total Items: <strong className="text-slate-900 dark:text-white">{sLines.length}</strong> | Total Quantity: <strong className="text-slate-900 dark:text-white">{totalQtySum.toLocaleString()}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">Amendment Total:</span>
                              <span className="text-primary font-black text-base">
                                {currencySymbol}{totalValSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedAmendment(null)}
                    className="px-6 rounded-full font-semibold border-slate-200 dark:border-slate-700"
                  >
                    Close Preview
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        <DocumentEmailModal
          isOpen={emailModalOpen}
          onClose={() => setEmailModalOpen(false)}
          docType="Customer Order"
          moduleLabel="Trading"
          docCode={order?.so_code || `ORD-${order?.id || id}`}
          partyLabel="Customer"
          partyName={typeof order?.so_cutomer_id === 'object' ? (order.so_cutomer_id?.com_name || order.so_cutomer_id?.com_displayname || '') : ''}
          companyId={typeof order?.so_cutomer_id === 'object' ? order.so_cutomer_id?.id : order?.so_cutomer_id}
          defaultToEmails={typeof order?.so_cutomer_id === 'object' && order.so_cutomer_id?.com_email ? [order.so_cutomer_id.com_email] : []}
          summaryRows={[
            { label: 'Order No', value: order?.so_code || '-' },
            { label: 'Customer PO No', value: order?.so_cus_pono || '-' },
            { label: 'Order Date', value: order?.so_date ? String(order.so_date).slice(0, 10) : '-' },
            { label: 'Status', value: orderStatus || '-' },
          ]}
          primaryColor={primaryColor}
        />
      </div>
    </div>
  );
}
