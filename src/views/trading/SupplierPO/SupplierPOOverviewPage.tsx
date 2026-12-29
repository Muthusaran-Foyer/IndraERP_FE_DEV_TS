import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useState, useMemo } from 'react';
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
  X,
  Edit3,
  MapPin,
  Tag,
  CreditCard,
  ChevronRight,
  History,
  Eye,
  Building,
  Mail,
  Phone,
  Clock,
  AlertTriangle,
  Percent,
  Coins,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { supplierPOService } from '@/services/trading/supplierPOService';
import { dropdownService } from '@/services/dropdownService';
import { format } from 'date-fns';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { apiClient } from '@/lib/api-client';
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

export default function TradingSupplierPOOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'AMENDMENT' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedAmendment, setSelectedAmendment] = useState<any | null>(null);

  // Load PO details
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingSupplierPO', id],
    queryFn: () => supplierPOService.getPOById(id!),
    enabled: !!id,
  });

  const po = useMemo(() => {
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
    () => resolveDocumentTransactionCode(po, [po?.po_code, po?.po_number, po?.code], id),
    [po, id]
  );

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'supplier_order', po);

  const { data: amendHistoryRes, isLoading: isAmendLoading } = useQuery({
    queryKey: ['tradingSupplierPOAmendHistory', id],
    queryFn: async () => {
      if (!id) return null;
      return await supplierPOService.getAmendHistory(id);
    },
    enabled: !!id && activeTab === 'AMENDMENT',
  });

  const amendHistoryList = useMemo(() => {
    if (!amendHistoryRes) return [];
    const raw = amendHistoryRes?.data || amendHistoryRes?.results || (Array.isArray(amendHistoryRes) ? amendHistoryRes : []);
    return Array.isArray(raw) ? raw : [];
  }, [amendHistoryRes]);

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingSupplierPOWorkflow', autogenCode],
    queryFn: () => apiClient.get<any>(`/api/tradingapp/transaction-workflow/${autogenCode}/`, {
      params: { type: 'supplier_order' }
    }),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const poCode = po ? (po.po_code || `T-PO-${po.id}`) : undefined;

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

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

  // Fetch currencies for lookup
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || [];
  }, [curData]);

  // Fetch UOMs for lookup
  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const uomsList = useMemo(() => {
    return Array.isArray(uomData) ? uomData : uomData?.data || [];
  }, [uomData]);

  const supplierName = useMemo(() => {
    if (!po) return 'N/A';
    const targetId = po.po_supplierkey;
    if (targetId && typeof targetId === 'object') {
      return targetId.com_displayname || targetId.com_name || String(targetId.id);
    }
    if (targetId) {
      const match = companiesList.find((c: any) => String(c.id) === String(targetId));
      if (match) return match.com_displayname || match.name || match.com_name;
    }
    return `Supplier #${targetId || 'N/A'}`;
  }, [po, companiesList]);

  const paymentTermsName = useMemo(() => {
    if (!po) return 'N/A';
    const ptId = po.po_payment_terms;
    if (ptId && typeof ptId === 'object') {
      return ptId.name || ptId.pt_name || String(ptId.id);
    }
    if (ptId) {
      const match = paymentTermsList.find((p: any) => String(p.id) === String(ptId));
      if (match) return match.name || match.pt_name || String(match.id);
    }
    return 'N/A';
  }, [po, paymentTermsList]);

  const currencySymbol = useMemo(() => {
    if (!po) return '$';
    const curObj = po.po_currency_key || po.po_currency || po.currency || po.po_order_reference?.so_cus_currency;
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
        return sym.trim();
      }
      if (code.includes('EUR') || code.includes('EURO')) return '€';
      if (code.includes('INR') || code.includes('RUPEE') || code.includes('RUPEES')) return '₹';
      if (code.includes('GBP') || code.includes('POUND')) return '£';
      if (code.includes('USD') || code.includes('DOLLAR')) return '$';
      return code;
    }

    if (curObj) {
      const cStr = String(curObj);
      if (cStr === '2' || cStr.toUpperCase().includes('EUR')) return '€';
      if (cStr === '3' || cStr.toUpperCase().includes('INR') || cStr.toUpperCase().includes('RUP')) return '₹';
      if (cStr === '4' || cStr.toUpperCase().includes('GBP')) return '£';
    }

    return '$';
  }, [po, currenciesList]);

  const currencyCode = currencySymbol;

  const resolvedItems = useMemo(() => {
    if (!po) return [];
    const itemsRaw = po.PD_PIDinTblPurchaseorderdetailsTrading || [];
    return itemsRaw.map((item: any) => {
      const productId = item.pd_product_id;
      const isObj = typeof productId === 'object' && productId !== null;
      const pId = isObj ? productId.id : productId;
      const resolvedProduct = productsList.find((p: any) => p.id === pId || String(p.id) === String(pId));

      const productCode = (isObj ? productId.p_article_no : resolvedProduct?.p_article_no) || item.pd_article_no || (isObj ? productId.p_code : (resolvedProduct?.p_code || resolvedProduct?.code)) || `PROD-${pId}`;
      const productName = (isObj ? productId.p_name : (resolvedProduct?.p_name || resolvedProduct?.name)) || item.supplier_des || 'N/A';
      let productUom = 'PCS';
      if (item.pd_uom && typeof item.pd_uom === 'object') {
        productUom = item.pd_uom.uom_name || item.pd_uom.name || item.pd_uom.uom_code || 'PCS';
      } else if (item.pd_uom) {
        const matchedUom = uomsList.find((u: any) => String(u.id) === String(item.pd_uom) || String(u.value) === String(item.pd_uom));
        if (matchedUom) {
          productUom = matchedUom.uom_name || matchedUom.name || matchedUom.uom_code || matchedUom.label || String(item.pd_uom);
        } else if (isNaN(Number(item.pd_uom))) {
          productUom = String(item.pd_uom);
        } else {
          productUom = isObj ? (productId.p_uom?.uom_name || productId.p_uom?.name || 'PCS') : (resolvedProduct?.p_uom?.uom_name || resolvedProduct?.p_uom?.name || 'PCS');
        }
      } else {
        productUom = isObj ? (productId.p_uom?.uom_name || productId.p_uom?.name || 'PCS') : (resolvedProduct?.p_uom?.uom_name || resolvedProduct?.p_uom?.name || 'PCS');
      }

      const q = parseFloat(item.pd_quantity) || 0;
      const p = parseFloat(item.pd_unit_price) || 0;

      return {
        ...item,
        id: item.id || String(pId),
        articleNo: productCode,
        description: productName,
        quantity: q,
        pricePerUnit: p,
        total: q * p,
        uom: productUom
      };
    });
  }, [po, productsList, uomsList]);

  const poDateFormatted = useMemo(() => {
    if (!po?.po_date) return '';
    return format(new Date(po.po_date), 'dd/MM/yyyy');
  }, [po]);

  const scDateFormatted = useMemo(() => {
    if (!po?.po_sc_date) return '';
    return format(new Date(po.po_sc_date), 'dd/MM/yyyy');
  }, [po]);

  const deliveryDateFormatted = useMemo(() => {
    if (!po?.po_delivery_date) return '';
    return format(new Date(po.po_delivery_date), 'dd/MM/yyyy');
  }, [po]);

  const totalValue = useMemo(() => {
    if (!resolvedItems.length) return 0;
    return resolvedItems.reduce((sum, item) => sum + item.total, 0);
  }, [resolvedItems]);

  const orderRefCode = useMemo(() => {
    if (!po) return '';
    if (po.po_order_reference && typeof po.po_order_reference === 'object') {
      return po.po_order_reference.so_code || String(po.po_order_reference.id);
    }
    if (po.po_order_reference) {
      return `ORD-${po.po_order_reference}`;
    }
    return '';
  }, [po]);

  const poStatus = resolveTradingApprovalStatus(po);


  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading PO Overview...</span>
      </div>
    );
  }

  if (!po) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Purchase Order not found</p>
        <Button onClick={() => navigate('/trading/supplier-po')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-8 w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top back/breadcrumb row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
          <div className="space-y-1 text-left">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/supplier-po">Supplier POs</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Purchase Order</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Purchase Order Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/supplier-po')}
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
                    Supplier PO
                  </span>
                  {poDateFormatted && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Created on {poDateFormatted}</span>
                  )}
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {poCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Supplier: <span className="font-semibold text-slate-700 dark:text-slate-300">{supplierName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(poStatus)
                  )}>
                    {poStatus}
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
                  {Boolean(po?.is_fully_shipped) && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                      Fully Shipped &bull; Locked
                    </span>
                  )}
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={Boolean(po?.is_fully_shipped)}
                    title={po?.is_fully_shipped ? 'All items are fully shipped. Further modifications are restricted.' : 'Edit PO'}
                    onClick={() => navigate(`/trading/supplier-po/edit/${po.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Edit3 className="h-4 w-4" /> Edit PO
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
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">PO Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Supplier Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{supplierName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">PO Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{poDateFormatted || 'N/A'}</p>
                            </div>
                          </div>

                          {po.po_sc_no && (
                            <div className="flex items-center gap-3">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">SC Reference</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 ">
                                  {po.po_sc_no} {scDateFormatted && <span className="text-slate-400 text-xs">({scDateFormatted})</span>}
                                </p>
                              </div>
                            </div>
                          )}

                          {orderRefCode && (
                            <div className="flex items-center gap-3">
                              <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Sales Order Reference</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 ">{orderRefCode}</p>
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
                              <p className="text-xs text-slate-400">Supplier Address</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{po.po_supplier_address || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Shipping Port / Destination</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{po.po_shipping_address || 'N/A'}</p>
                            </div>
                          </div>

                          {deliveryDateFormatted && (
                            <div className="flex items-center gap-3">
                              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Delivery Date</p>
                                <p className="text-sm font-semibold text-amber-700 dark:text-amber-500 ">{deliveryDateFormatted}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Line Items
                          </h4>
                          <span className="text-xs font-bold text-slate-500">
                            Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{currencyCode} {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                          </span>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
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
                                <TableCell colSpan={6} className="text-center py-4 text-slate-500">
                                  No items found in this purchase order
                                </TableCell>
                              </TableRow>
                            ) : (
                              resolvedItems.map((item: any) => (
                                <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{item.articleNo}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                  <TableCell className="text-center text-slate-500 dark:text-slate-400 text-xs">{item.uom}</TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()}</TableCell>
                                  <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs">{currencyCode} {item.pricePerUnit.toFixed(4)}</TableCell>
                                  <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs">{currencyCode} {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      {po.po_special_instruction && (
                        <Card className="p-5 border-slate-200 dark:border-slate-800 bg-white dark:bg-card shadow-sm">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Special Instructions</h4>
                          <p className="text-xs text-slate-650 dark:text-slate-300 leading-relaxed">{po.po_special_instruction}</p>
                        </Card>
                      )}

                      {po.po_termsand_conditions && (
                        <Card className="p-5 border-slate-200 dark:border-slate-800 bg-white dark:bg-card shadow-sm">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Terms & Conditions</h4>
                          <p className="text-xs text-slate-650 dark:text-slate-300 leading-relaxed">{po.po_termsand_conditions}</p>
                        </Card>
                      )}

                      <EntityAttachments
                        entityType="trading_supplier_po"
                        entityId={po?.id || id}
                        readOnly
                        title="Supplier PO Attachments"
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
                            Complete audit record of changes, quantities, pricing, and reasons between supplier purchase order edits.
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
                          No previous amendments or revisions have been recorded for this supplier purchase order yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {amendHistoryList.map((item: any, idx: number) => {
                          const lines = item.lines || item.PD_PIDinTblPurchaseorderdetailsTrading || [];
                          const suppName = item.po_supplierkey?.com_displayname || item.po_supplierkey?.com_name || supplierName;
                          const formattedDate = item.archived_date ? new Date(item.archived_date).toLocaleString() : (item.created_date ? new Date(item.created_date).toLocaleString() : '');

                          const totalQty = lines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity || l.pd_quantity) || 0), 0);
                          const totalVal = lines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity || l.pd_quantity) || 0) * (parseFloat(l.price || l.pd_unit_price) || 0)), 0);

                          return (
                            <div
                              key={item.id || idx}
                              className="bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200"
                            >
                              <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50/80 via-amber-50/30 to-transparent dark:from-slate-900/80 dark:via-amber-950/20 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="px-3 py-1 rounded-lg bg-amber-500 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5">
                                    <History className="h-3.5 w-3.5" />
                                    Amendment #{item.amendment_no ?? idx + 1}
                                  </span>
                                  
                                  {item.amendment_reason && (
                                    <span className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold text-xs border border-amber-200/80 dark:border-amber-900/50 flex items-center gap-1.5">
                                      <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                      Reason: <span className="font-bold">{item.amendment_reason}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-3">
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
                              </div>

                              <div className="p-4 sm:p-5 grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50/40 dark:bg-slate-950/30 text-xs border-b border-slate-100 dark:border-slate-800/60">
                                <div>
                                  <span className="text-slate-400 block font-medium">PO Code</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_code || poCode || ''}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Supplier</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{suppName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Payment Terms</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_payment_terms?.pt_name || item.po_payment_terms?.name || paymentTermsName}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block font-medium">Delivery Terms / Date</span>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_delivery_terms || 'FOB'} {item.po_delivery_date ? `| ${item.po_delivery_date}` : ''}</span>
                                </div>
                              </div>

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
                                        const pObj = (typeof line.product_id === 'object' && line.product_id) || (typeof line.pd_product_id === 'object' && line.pd_product_id) || {};
                                        const pCode = pObj.p_article_no || line.pd_article_no || line.pd_product_code || pObj.p_code || line.articleNo || '-';
                                        const pName = line.pd_product_name || pObj.p_name || line.supplier_des || line.description || line.design_detail || '-';
                                        const qtyNum = parseFloat(line.quantity || line.pd_quantity) || 0;
                                        const priceNum = parseFloat(line.price || line.pd_unit_price) || 0;
                                        const total = qtyNum * priceNum;

                                        return (
                                          <TableRow key={line.id || lIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 dark:border-slate-800">
                                            <TableCell className="text-xs font-semibold text-slate-800 dark:text-slate-200">{pCode}</TableCell>
                                            <TableCell className="text-xs text-slate-700 dark:text-slate-300 max-w-[280px] truncate">{pName}</TableCell>
                                            <TableCell className="text-xs font-medium text-slate-800 dark:text-slate-200 text-right">
                                              {qtyNum.toLocaleString()}
                                            </TableCell>
                                            <TableCell className="text-xs text-slate-800 dark:text-slate-200 text-right">
                                              {priceNum.toFixed(4)}
                                            </TableCell>
                                            <TableCell className="text-xs font-bold text-slate-900 dark:text-white text-right">
                                              {currencyCode} {total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </TableCell>
                                          </TableRow>
                                        );
                                      })}
                                    </TableBody>
                                  </Table>

                                  <div className="p-3 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300">
                                    <span>Total Items: {lines.length} | Total Qty: {totalQty.toLocaleString()}</span>
                                    <span className="text-primary font-black text-sm">
                                      Snapshot Total: {currencyCode} {totalVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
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
                      modelName="Tblpurchaseorderheadertrading"
                      objectId={String(po?.id || id)}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="supplier_order"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingSupplierPO', id], ['tradingSupplierPOs']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>

      {/* Amendment Detailed Preview Modal Popup */}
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
                        {selectedAmendment.po_code || poCode || ''}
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
              <div className="p-6 overflow-y-auto space-y-6 text-slate-700 dark:text-slate-300 text-left">
                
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
                    <span className="text-slate-400 block font-medium">PO Code</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAmendment.po_code || poCode || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">PO Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAmendment.po_date || poDateFormatted || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Tag className="h-3.5 w-3.5 text-primary" /> Delivery Terms
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.po_delivery_terms || 'FOB'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <CreditCard className="h-3.5 w-3.5 text-primary" /> Payment Terms
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.po_payment_terms?.pt_name || selectedAmendment.po_payment_terms?.name || paymentTermsName || 'N/A'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Calendar className="h-3.5 w-3.5 text-primary" /> Delivery Date
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.po_delivery_date || deliveryDateFormatted || 'N/A'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Coins className="h-3.5 w-3.5 text-primary" /> Currency
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {currencyCode}
                    </p>
                  </div>
                </div>

                {/* Supplier Details Card */}
                <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                    <Building className="h-4 w-4 text-emerald-500" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Supplier Details</h4>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white text-sm">
                        {selectedAmendment.po_supplierkey?.com_displayname || selectedAmendment.po_supplierkey?.com_name || supplierName}
                      </p>
                      {selectedAmendment.po_supplierkey?.com_code && (
                        <p className="text-slate-400 font-mono text-[11px]">Code: {selectedAmendment.po_supplierkey.com_code}</p>
                      )}
                    </div>

                    <div className="pt-1 text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{selectedAmendment.po_supplier_address || po?.po_supplier_address || 'No address provided'}</span>
                    </div>
                  </div>
                </div>

                {/* Special Instructions & Terms */}
                {(selectedAmendment.po_special_instruction || selectedAmendment.po_termsand_conditions) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {selectedAmendment.po_special_instruction && (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-slate-400 font-medium block">Special Instructions</span>
                        <p className="font-medium text-slate-700 dark:text-slate-300 mt-1 italic">
                          {selectedAmendment.po_special_instruction}
                        </p>
                      </div>
                    )}
                    {selectedAmendment.po_termsand_conditions && (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800">
                        <span className="text-slate-400 font-medium block">Terms & Conditions</span>
                        <p className="font-medium text-slate-700 dark:text-slate-300 mt-1 italic">
                          {selectedAmendment.po_termsand_conditions}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Line Items Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-amber-500" />
                    Amendment Line Items ({((selectedAmendment.lines || selectedAmendment.PD_PIDinTblPurchaseorderdetailsTrading || [])).length})
                  </h4>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                    <Table>
                      <TableHeader className="bg-slate-100/80 dark:bg-slate-900">
                        <TableRow className="dark:border-slate-800">
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">#</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Article No</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Product Description</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-center">UOM</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Quantity</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Price / Unit</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(selectedAmendment.lines || selectedAmendment.PD_PIDinTblPurchaseorderdetailsTrading || []).map((line: any, idx: number) => {
                          const pObj = (typeof line.product_id === 'object' && line.product_id) || (typeof line.pd_product_id === 'object' && line.pd_product_id) || {};
                          const pArticle = pObj.p_article_no || line.pd_article_no || line.pd_product_code || pObj.p_code || line.articleNo || '-';
                          const pName = line.pd_product_name || pObj.p_name || line.supplier_des || line.description || line.design_detail || '-';
                          const pUom = line.pd_uom_name || (typeof line.pd_uom === 'object' ? line.pd_uom?.uom_name : null) || line.uom || 'PCS';
                          const qtyNum = parseFloat(line.quantity || line.pd_quantity) || 0;
                          const priceNum = parseFloat(line.price || line.pd_unit_price) || 0;
                          const lineTotal = qtyNum * priceNum;

                          return (
                            <TableRow key={line.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 dark:border-slate-800">
                              <TableCell className="text-xs font-mono text-slate-400">{idx + 1}</TableCell>
                              <TableCell className="text-xs font-bold text-slate-800 dark:text-slate-200">{pArticle}</TableCell>
                              <TableCell className="text-xs text-slate-700 dark:text-slate-300 font-medium max-w-[260px] truncate" title={pName}>{pName}</TableCell>
                              <TableCell className="text-xs text-slate-500 dark:text-slate-400 text-center">{pUom}</TableCell>
                              <TableCell className="text-xs font-semibold text-slate-800 dark:text-slate-200 text-right">{qtyNum.toLocaleString()}</TableCell>
                              <TableCell className="text-xs text-slate-800 dark:text-slate-200 text-right">{priceNum.toFixed(4)}</TableCell>
                              <TableCell className="text-xs font-black text-slate-900 dark:text-white text-right">
                                {currencyCode} {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>

                    {/* Summary Footer */}
                    {(() => {
                      const sLines = selectedAmendment.lines || selectedAmendment.PD_PIDinTblPurchaseorderdetailsTrading || [];
                      const totalQtySum = sLines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity || l.pd_quantity) || 0), 0);
                      const totalValSum = sLines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity || l.pd_quantity) || 0) * (parseFloat(l.price || l.pd_unit_price) || 0)), 0);
                      return (
                        <div className="p-4 bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs font-bold">
                          <span className="text-slate-600 dark:text-slate-300">
                            Total Items: <strong className="text-slate-900 dark:text-white">{sLines.length}</strong> | Total Quantity: <strong className="text-slate-900 dark:text-white">{totalQtySum.toLocaleString()}</strong>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">Amendment Total:</span>
                            <span className="text-primary font-black text-base">
                              {currencyCode} {totalValSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

              </div>

              {/* Modal Footer Bar */}
              <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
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
        docType="Supplier PO"
        moduleLabel="Trading"
        docCode={po?.po_code || `PPO-${po?.id || id}`}
        partyLabel="Supplier"
        partyName={typeof po?.po_sup_id === 'object' ? (po.po_sup_id?.com_name || po.po_sup_id?.com_displayname || '') : (typeof po?.supplier_id === 'object' ? po.supplier_id?.com_name || '' : '')}
        companyId={typeof po?.po_sup_id === 'object' ? po.po_sup_id?.id : (po?.po_sup_id || (typeof po?.supplier_id === 'object' ? po.supplier_id?.id : po?.supplier_id))}
        defaultToEmails={(() => {
          const s = typeof po?.po_sup_id === 'object' ? po.po_sup_id : (typeof po?.supplier_id === 'object' ? po.supplier_id : null);
          return s?.com_email ? [s.com_email] : [];
        })()}
        summaryRows={[
          { label: 'PO No', value: po?.po_code || '-' },
          { label: 'Supplier SC No', value: po?.po_sup_scno || po?.po_sc_no || '-' },
          { label: 'PO Date', value: po?.po_date ? String(po.po_date).slice(0, 10) : '-' },
          { label: 'Status', value: poStatus || '-' },
        ]}
        primaryColor={primaryColor}
      />
    </div>
  );
}
