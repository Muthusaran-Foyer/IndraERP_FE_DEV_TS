import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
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
  Clock,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  Truck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { tradingCustomerOfferService } from '@/services/trading/tradingCustomerOfferService';
import { dropdownService } from '@/services/dropdownService';
import { format } from 'date-fns';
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

export default function TradingCustomerOfferOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Load offer details
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingCustomerOffer', id],
    queryFn: () => tradingCustomerOfferService.getOfferById(id!),
    enabled: !!id,
  });

  const offer = useMemo(() => {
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
    () => resolveDocumentTransactionCode(offer, [offer?.q_code, offer?.quotation_code, offer?.code], id),
    [offer, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingCustomerOfferWorkflow', autogenCode],
    queryFn: () => tradingCustomerOfferService.getTransactionWorkflow(autogenCode!),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'customer_offer', offer);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCompanies()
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

  const customerName = useMemo(() => {
    if (!offer) return 'N/A';
    const targetId = offer.q_customer_id;
    if (targetId && typeof targetId === 'object') {
      return targetId.com_name || targetId.com_displayname || targetId.name || String(targetId.id);
    }
    if (targetId) {
      const match = companiesList.find((c: any) => String(c.id) === String(targetId));
      if (match) return match.name || match.com_name || match.company_name;
    }
    return `Company #${targetId || 'N/A'}`;
  }, [offer, companiesList]);

  const paymentTermsName = useMemo(() => {
    if (!offer) return 'N/A';
    const ptId = offer.q_payment_terms;
    if (ptId && typeof ptId === 'object') {
      return ptId.name || ptId.pt_name || String(ptId.id);
    }
    if (ptId) {
      const match = paymentTermsList.find((p: any) => String(p.id) === String(ptId));
      if (match) return match.name || match.pt_name || String(match.id);
    }
    return 'N/A';
  }, [offer, paymentTermsList]);

  const resolvedItems = useMemo(() => {
    if (!offer) return [];
    const itemsRaw =
      offer.TblQuotationheaderinQuotationdetailsTrading ||
      offer.tblquotationheaderinquotationdetailstrading ||
      offer.TblQuotationdetailsTrading ||
      offer.tblquotationdetailstrading ||
      offer.details ||
      offer.items ||
      offer.quotation_details ||
      [];
    return itemsRaw.map((item: any) => {
      const productId = item.qd_product_id;
      const isObj = typeof productId === 'object' && productId !== null;
      const pId = isObj ? productId.id : productId;
      const resolvedProduct = productsList.find((p: any) => p.id === pId || String(p.id) === String(pId));

      const productCode = isObj ? productId.p_code : (resolvedProduct?.p_code || resolvedProduct?.code || `PROD-${pId}`);
      const productName = isObj ? productId.p_name : (resolvedProduct?.p_name || resolvedProduct?.name || 'N/A');
      const productUom = item.qd_uom || (isObj ? productId.p_uom?.uom_name || productId.p_uom?.name : resolvedProduct?.p_uom?.uom_name || resolvedProduct?.p_uom?.name || 'PCS');

      const q = parseFloat(item.qd_quantity) || 0;
      const p = parseFloat(item.qd_unit_price) || 0;

      return {
        ...item,
        id: item.id || String(pId),
        articleNo: productCode,
        description: item.qd_description || productName || 'N/A',
        quantity: q,
        pricePerUnit: p,
        total: parseFloat(item.qd_amount) || (q * p),
        uom: productUom
      };
    });
  }, [offer, productsList]);

  const offerDateFormatted = useMemo(() => {
    if (!offer?.q_date) return '';
    return format(new Date(offer.q_date), 'dd/MM/yyyy');
  }, [offer]);

  const validUntilFormatted = useMemo(() => {
    if (offer?.q_date && offer?.q_validity_days) {
      const d = new Date(offer.q_date);
      d.setDate(d.getDate() + parseInt(offer.q_validity_days));
      return format(d, 'dd/MM/yyyy');
    }
    return '';
  }, [offer]);

  const totalValue = useMemo(() => {
    if (!resolvedItems.length) return 0;
    return resolvedItems.reduce((sum, item) => sum + item.total, 0);
  }, [resolvedItems]);

  const quotationCode = offer ? (offer.q_code || `QT-${offer.id}`) : undefined;

  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Offer Overview...</span>
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Offer not found</p>
        <Button onClick={() => navigate('/trading/customer-offer')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
      </div>
    );
  }

  const approvalStatus = resolveTradingApprovalStatus(offer);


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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/customer-offer">Customer Offers</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Offer</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Customer Offer Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/customer-offer')}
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
                    Customer Offer
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Created on {offerDateFormatted}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {quotationCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{customerName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(approvalStatus)
                  )}>
                    {approvalStatus}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/customer-offer/edit/${offer.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit Offer
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex gap-6 mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
                      isActive ? "text-primary border-b-2 border-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                    style={isActive ? { color: primaryColor, borderColor: primaryColor } : {}}
                  >
                    {tab === 'APPROVAL_STATUS' ? 'APPROVAL STATUS' : tab}
                    {tab === 'APPROVAL_STATUS' && approvalData?.current_status === 'PENDING' && (
                      <span className={cn("h-2 w-2 rounded-full", approvalData?.can_approve ? "bg-blue-500 animate-pulse" : "bg-amber-500")} />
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
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Offer Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Sales Person ID</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                {typeof offer.q_sales_person === 'object' && offer.q_sales_person !== null
                                  ? offer.q_sales_person.username || 'N/A'
                                  : offer.q_sales_person || 'N/A'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Offer Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{offerDateFormatted}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Valid Until</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{validUntilFormatted}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Payment Terms</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{paymentTermsName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Delivery Terms</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{offer.q_delivery_terms || 'N/A'}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      {(approvalStatus === 'APPROVED' || approvalStatus === 'Auto Approved' || approvalStatus === 'Auto Approval') && (
                        <div className="flex gap-3 p-4 rounded-xl border border-emerald-200/50 bg-emerald-50/30 dark:bg-emerald-950/10 text-emerald-800 dark:text-emerald-300">
                          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                          <div>
                            <p className="text-sm font-semibold">{(approvalStatus === 'Auto Approved' || approvalStatus === 'Auto Approval') ? 'Offer Auto Approved' : 'Offer Approved by Customer'}</p>
                            <p className="text-xs opacity-90 mt-0.5">This offer has been officially signed off and is eligible to be converted into a customer order.</p>
                          </div>
                        </div>
                      )}

                      {approvalStatus === 'PENDING' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                          <div>
                            <p className="text-sm font-semibold">Offer Under Review</p>
                            <p className="text-xs opacity-90 mt-0.5">This proposal is currently in the review queue. Please coordinate with client for final response.</p>
                          </div>
                        </div>
                      )}

                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Offer Line Items
                          </h4>
                          <span className="text-xs font-bold text-slate-500">
                            Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{getCurrencySymbol(offer.q_currency_code)} {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                          </span>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Description</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Price/Unit</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Total</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {resolvedItems.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-4 text-slate-500">
                                  No items found in this offer
                                </TableCell>
                              </TableRow>
                            ) : (
                              resolvedItems.map((item: any) => (
                                <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs font-mono">{item.articleNo}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()} {item.uom}</TableCell>
                                  <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs">{getCurrencySymbol(offer.q_currency_code)} {item.pricePerUnit.toFixed(2)}</TableCell>
                                  <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs">{getCurrencySymbol(offer.q_currency_code)} {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Quote Descriptions & Notes</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                          {offer.q_quotedescription || 'No notes available for this offer.'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isLoading} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblquotationheadertrading"
                      objectId={String(offer?.id || id || '')}
                      objectRepr={String(offer?.q_code || offer?.offerNo || offer?.quotationCode || '')}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="customer_offer"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingCustomerOffer', id], ['tradingCustomerOffers']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </div>
  );
}
