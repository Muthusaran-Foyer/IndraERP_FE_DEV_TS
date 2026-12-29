import React, { useState, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  Edit3,
  MapPin,
  Printer,
  Download,
  Building,
  CreditCard,
  Truck,
  Percent,
  DollarSign,
  Package,
  Boxes,
  Mail,
  Phone,
  Receipt,
  FileCheck,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { toast } from 'sonner';
import { tradingOneOneInvoiceService } from '@/services/trading/tradingOneOneInvoiceService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';
import { format } from 'date-fns';

const safeFormatDate = (dateVal: any, formatPattern = 'dd/MM/yyyy') => {
  if (!dateVal) return '-';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return format(d, formatPattern);
  } catch {
    return String(dateVal);
  }
};

export default function TradingOneOneInvoiceOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'xml' | null>(null);

  // Fetch Invoice Details
  const { data: rawInvoiceData, isLoading: isLoadingInvoice } = useQuery({
    queryKey: ['tradingOneOneInvoice', id],
    queryFn: () => tradingOneOneInvoiceService.getInvoiceById(id!),
    enabled: !!id,
  });

  // Extract Invoice Object
  const invoice = useMemo(() => {
    if (!rawInvoiceData) return null;
    let data = rawInvoiceData.data !== undefined ? rawInvoiceData.data : rawInvoiceData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    if (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
      return data.data;
    }
    return data;
  }, [rawInvoiceData]);

  // Derived Values
  const invoiceId = invoice?.id || id || '';
  const invoiceCode = invoice?.otoi_code || (id ? `INV-${id}` : '-');
  const invoiceDateFormatted = safeFormatDate(invoice?.otoi_invoice_date);
  const invoiceStatus = resolveTradingApprovalStatus(invoice);

  const customerObj = invoice?.otoi_customer_id || invoice?.order_id?.so_cutomer_id || {};
  const customerName = customerObj.com_displayname || customerObj.com_name || '-';
  const customerCode = customerObj.com_code || '-';
  const customerAddress = [
    customerObj.com_street,
    customerObj.com_city,
    customerObj.com_state && customerObj.com_state !== '-' ? customerObj.com_state : null,
    customerObj.com_zip,
    typeof customerObj.com_country === 'object' && customerObj.com_country !== null
      ? (customerObj.com_country.name || customerObj.com_country.country_name || '')
      : (customerObj.com_country ? String(customerObj.com_country) : null)
  ].filter(Boolean).join(', ') || '-';
  const customerUstid = customerObj.com_ustid || customerObj.com_vat_id || '-';
  const customerEmail = customerObj.com_email || '-';
  const customerPhone = customerObj.com_phone || customerObj.com_mobile || '-';

  const supplierObj = invoice?.order_id?.so_supplier_id || {};
  const supplierName = supplierObj.com_displayname || supplierObj.com_name || '-';
  const supplierCode = supplierObj.com_code || '-';
  const supplierAddress = [
    supplierObj.com_street,
    supplierObj.com_city,
    supplierObj.com_state && supplierObj.com_state !== '-' ? supplierObj.com_state : null,
    supplierObj.com_zip,
    typeof supplierObj.com_country === 'object' && supplierObj.com_country !== null
      ? (supplierObj.com_country.name || supplierObj.com_country.country_name || '')
      : (supplierObj.com_country ? String(supplierObj.com_country) : null)
  ].filter(Boolean).join(', ') || '-';
  const supplierEmail = supplierObj.com_email || '-';
  const supplierPhone = supplierObj.com_phone || supplierObj.com_mobile || '-';

  const salesPersonName = invoice?.otoi_sales_person?.username || invoice?.order_id?.so_sales_person_id?.username || '-';

  const shipmentObj = invoice?.otoi_shipment_id || {};
  const shipmentId = shipmentObj?.id || shipmentObj?.pk || (typeof invoice?.otoi_shipment_id === 'number' || typeof invoice?.otoi_shipment_id === 'string' ? invoice.otoi_shipment_id : null);
  const shipmentCode = shipmentObj.s_code || '-';
  const shipmentInvNo = shipmentObj.s_inv_no || '-';

  const { data: rawShipmentData } = useQuery({
    queryKey: ['tradingShipmentForInvoiceOverview', shipmentId],
    queryFn: () => tradingShipmentService.getShipmentById(shipmentId!),
    enabled: !!shipmentId,
  });

  const fullShipmentObj = useMemo(() => {
    if (!rawShipmentData) return null;
    const d = (rawShipmentData as any).data !== undefined ? (rawShipmentData as any).data : rawShipmentData;
    if (d?.results && Array.isArray(d.results) && d.results.length > 0) return d.results[0];
    if (Array.isArray(d) && d.length > 0) return d[0];
    return d;
  }, [rawShipmentData]);

  const orderObj = invoice?.order_id || {};
  const orderCode = orderObj.so_code || '-';
  const customerPoNo = orderObj.so_cus_pono || '-';
  const customerPoDateFormatted = safeFormatDate(orderObj.so_cus_po_date);
  const paymentTerms = orderObj.so_cus_payment_term_id?.pt_name || orderObj.so_cus_payment_term_id?.pt_details || '-';
  const deliveryTerms = orderObj.so_cus_delivery_terms || '-';

  const currencyCode = orderObj.so_cus_currency?.currency_code || 'USD';

  const shipmentAmount = parseFloat(invoice?.otoi_shipment_amount || 0);
  const taxPer = parseFloat(invoice?.otoi_tax_per || 0);
  const taxAmount = parseFloat(invoice?.otoi_tax_amount || 0);
  const clearanceAmount = parseFloat(invoice?.otoi_clearance_charges || 0);
  const clearanceIsPct = Boolean(invoice?.otoi_clearance_is_percentage);
  const clearancePct = parseFloat(invoice?.otoi_clearance_percentage || 0);
  const customsAmount = parseFloat(invoice?.otoi_customs || 0);
  const customsIsPct = Boolean(invoice?.otoi_customs_is_percentage);
  const customsPct = parseFloat(invoice?.otoi_customs_percentage || 0);
  const invoiceAmount = parseFloat(invoice?.otoi_invoice_amount ?? invoice?.otoi_shipment_amount ?? 0);

  // Parse Items
  const items = useMemo(() => {
    const orderDetailsList: any[] = orderObj.agen_trad_po_idFROMTblMasterOrderTrading || [];
    const rawDetails =
      invoice?.otoi_details ||
      invoice?.details ||
      invoice?.items ||
      invoice?.invoice_details ||
      fullShipmentObj?.TblShipmentDetailsTrading ||
      fullShipmentObj?.SD_SIDinTblShipmentDetailsTrading ||
      fullShipmentObj?.shipment_details ||
      orderDetailsList ||
      [];

    if (!Array.isArray(rawDetails)) return [];

    const shippedRows = rawDetails.filter((it: any) => {
      const q = parseFloat(it.quantity ?? it.otoid_quantity ?? it.sd_quantity ?? 0) || 0;
      return q > 0;
    });
    const rowsToUse = shippedRows.length > 0 ? shippedRows : rawDetails;

    return rowsToUse.map((item: any, idx: number) => {
      const odId = item.sd_order_detail_id?.id || item.sd_order_detail_id || item.order_detail_id;
      const prodId = item.sd_product_id?.id || item.sd_product_id || item.product_id?.id || item.product_id;
      const matchedOD =
        (odId ? orderDetailsList.find((od: any) => String(od.id) === String(odId)) : null) ||
        (prodId ? orderDetailsList.find((od: any) => String(od.product_id?.id || od.product_id) === String(prodId)) : null) ||
        orderDetailsList[idx] ||
        null;

      const qty = parseFloat(item.quantity ?? item.otoid_quantity ?? item.sd_quantity ?? 0) || 0;
      const price = parseFloat(
        item.price ??
        item.otoid_price ??
        item.sd_rate ??
        item.rate ??
        matchedOD?.price ??
        matchedOD?.selling_price ??
        0
      ) || 0;
      const calculatedTotal = qty * price;
      const total =
        item.total !== undefined && item.total !== null && !isNaN(parseFloat(item.total)) && parseFloat(item.total) > 0
          ? parseFloat(item.total)
          : calculatedTotal;

      const prodDetails = item.sd_product_id_details || item.product_id || matchedOD?.product_id || {};
      const cleanStr = (v: any) => {
        const s = v !== undefined && v !== null ? String(v).trim() : '';
        return !s || s === '0' || s === '-' ? '' : s;
      };
      const desc =
        cleanStr(prodDetails?.p_description) ||
        cleanStr(matchedOD?.design_detail) ||
        cleanStr(item.order_description) ||
        cleanStr(prodDetails?.p_name) ||
        '-';
      const rawUom = prodDetails?.p_uom?.uom_name || matchedOD?.uom || item.uom || 'Mtrs';
      const uom = /^\d+$/.test(String(rawUom).trim()) ? (prodDetails?.p_uom?.uom_name || 'Mtrs') : String(rawUom);

      return {
        id: item.id || String(idx + 1),
        sNo: idx + 1,
        articleNo:
          prodDetails?.p_code ||
          matchedOD?.product_id?.p_code ||
          prodDetails?.p_article_no ||
          matchedOD?.product_id?.p_article_no ||
          `ITEM-${idx + 1}`,
        productName: prodDetails?.p_name || desc,
        description: desc,
        quantity: qty,
        uom,
        packing: item.packing || matchedOD?.packing || prodDetails?.p_packing_quantity_uom || '-',
        pricePerUnit: price,
        total: total,
        currency: item.currency_id?.currency_code || currencyCode
      };
    });
  }, [orderObj, invoice, fullShipmentObj, currencyCode]);

  const totalItemQuantity = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  }, [items]);

  const itemsSubtotal = useMemo(() => {
    return items.reduce((sum, item) => sum + (item.total || 0), 0);
  }, [items]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(invoice, [invoice?.otoi_code, invoice?.invoice_code, invoice?.code], id),
    [invoice, id]
  );

  // Workflow query for TRANSACTION tab
  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingInvoiceWorkflow', autogenCode],
    queryFn: () => apiClient.get<any>(`/api/tradingapp/transaction-workflow/${autogenCode}/`, {
      params: { type: 'invoice' }
    }),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'invoice', invoice);

  const handleDownloadEInvoice = async (format: 'pdf' | 'xml' = 'pdf') => {
    if (!id) return;
    try {
      setDownloadingFormat(format);
      const blob = await tradingOneOneInvoiceService.downloadEInvoice(id, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `E-Invoice_${invoiceCode}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download e-invoice:', err);
      toast.error('Failed to generate E-Invoice document');
    } finally {
      setDownloadingFormat(null);
    }
  };

  if (isLoadingInvoice && !invoice) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Invoice Details...</span>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">One-to-One Invoice not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/trading/invoice-one-one')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Invoices
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-6 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top back/breadcrumb row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
          <div className="space-y-1 text-left">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/invoice-one-one">One-One Invoices</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Invoice</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> One-One Invoice Details
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEmailModalOpen(true)}
              className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 shadow-sm transition-colors"
            >
              <Mail className="h-4 w-4 mr-1.5" /> Send Email
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/trading/invoice-one-one/edit/${invoiceId}`)}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <Edit3 className="h-4 w-4 mr-1.5 text-blue-600" /> Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownloadEInvoice('pdf')}
              disabled={downloadingFormat !== null}
              className="bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 shadow-sm transition-colors disabled:opacity-50"
            >
              <Download className="h-4 w-4 mr-1.5" /> {downloadingFormat === 'pdf' ? 'Generating...' : 'E-Invoice (PDF)'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/trading/invoice-one-one')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to list
            </Button>
          </div>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-4 md:p-6 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-4">
              <div className="text-left">
                <div className="flex items-center gap-3 mb-2">
                  <span
                    className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md"
                    style={{ color: primaryColor }}
                  >
                    One-One Invoice
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">
                    Date: {invoiceDateFormatted}
                  </span>
                  {customerPoNo !== '-' && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">
                      PO: {customerPoNo}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {invoiceCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-200">{customerName}</span> {customerCode !== '-' && <span className="text-xs text-slate-400">({customerCode})</span>}</p>
                  <p>Supplier: <span className="font-semibold text-slate-700 dark:text-slate-200">{supplierName}</span> {supplierCode !== '-' && <span className="text-xs text-slate-400">({supplierCode})</span>}</p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-4 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(invoiceStatus)
                  )}>
                    {invoiceStatus}
                  </div>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex gap-6 mt-4 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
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

          <div className="p-6 md:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'OVERVIEW' && (
                  <div className="space-y-6">

                    {/* Summary KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                            <DollarSign className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Invoice Amount</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                              {currencyCode} {invoiceAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                          <span>Final billed amount</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">Total</span>
                        </div>
                      </div>

                      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
                            <Truck className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Shipment Amount</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                              {currencyCode} {shipmentAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                          <span>Shipment: {shipmentCode}</span>
                          <span className="font-semibold text-slate-600 dark:text-slate-400">Net</span>
                        </div>
                      </div>

                      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                            <Percent className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tax Amount</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                              {currencyCode} {taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                          <span>Tax Rate</span>
                          <span className="font-semibold text-amber-600 dark:text-amber-400">{taxPer.toFixed(2)}%</span>
                        </div>
                      </div>

                      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                            <Package className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Items / Quantity</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
                              {items.length} <span className="text-xs font-semibold text-slate-500">items</span>
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                          <span>Total Units</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{totalItemQuantity.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                      {/* Left Column: Metadata Cards */}
                      <div className="lg:col-span-1 space-y-6">

                        {/* Customer & Supplier Card */}
                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-4 text-left">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                            <Building className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Parties Involved
                          </h3>

                          <div className="space-y-3.5">
                            <div className="flex items-start gap-3">
                              <User className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Customer</p>
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{customerName}</p>
                                {customerCode !== '-' && (
                                  <p className="text-xs text-slate-500">Code: {customerCode}</p>
                                )}
                                {customerAddress !== '-' && (
                                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{customerAddress}</p>
                                )}
                                {customerUstid !== '-' && (
                                  <p className="text-xs text-slate-400 mt-0.5">Tax/UST-ID: {customerUstid}</p>
                                )}
                                {customerEmail !== '-' && (
                                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                    <Mail className="h-3 w-3 shrink-0" /> {customerEmail}
                                  </p>
                                )}
                                {customerPhone !== '-' && (
                                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                    <Phone className="h-3 w-3 shrink-0" /> {customerPhone}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="border-t border-slate-200/60 dark:border-slate-800/60 pt-3 flex items-start gap-3">
                              <Building className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Supplier</p>
                                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{supplierName}</p>
                                {supplierCode !== '-' && (
                                  <p className="text-xs text-slate-500">Code: {supplierCode}</p>
                                )}
                                {supplierAddress !== '-' && (
                                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{supplierAddress}</p>
                                )}
                              </div>
                            </div>

                            {salesPersonName !== '-' && (
                              <div className="border-t border-slate-200/60 dark:border-slate-800/60 pt-3 flex items-center gap-3">
                                <User className="h-4 w-4 text-slate-400 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs text-slate-400">Sales Person</p>
                                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{salesPersonName}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Order & Shipment Card */}
                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-4 text-left">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                            <FileCheck className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Order & Shipment Info
                          </h3>

                          <div className="space-y-3">
                            <div className="flex items-center gap-3">
                              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Invoice Date</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{invoiceDateFormatted}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Order Code / Customer PO</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                  {orderCode} {customerPoNo !== '-' && <span className="text-xs text-slate-500 font-normal">({customerPoNo})</span>}
                                </p>
                                {customerPoDateFormatted !== '-' && (
                                  <p className="text-[11px] text-slate-400">PO Date: {customerPoDateFormatted}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Shipment Code</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                  {shipmentCode} {shipmentInvNo !== '-' && <span className="text-xs text-slate-400 font-normal">(Inv: {shipmentInvNo})</span>}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Payment Terms</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{paymentTerms}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Delivery Terms</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{deliveryTerms}</p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {String(invoice?.comments || '').trim() && (
                          <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-2 text-left">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Comments</h3>
                            <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                              {String(invoice.comments).trim()}
                            </p>
                          </div>
                        )}

                        {(clearanceAmount > 0 || customsAmount > 0) && (
                          <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-2.5 text-left text-xs">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Additional Charges</h3>
                            {clearanceAmount > 0 && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">
                                  Clearance Charges{clearanceIsPct && clearancePct > 0 ? ` (${clearancePct}%)` : ''}
                                </span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                  {currencyCode} {clearanceAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                            {customsAmount > 0 && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500">
                                  Customs{customsIsPct && customsPct > 0 ? ` (${customsPct}%)` : ''}
                                </span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                  {currencyCode} {customsAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                      </div>

                      {/* Right Column: Invoice Items Table */}
                      <div className="lg:col-span-2 space-y-6 text-left">
                        <div className="border border-slate-200 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                              <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} />
                              Invoice Items ({items.length})
                            </h4>
                            <span className="text-xs font-semibold text-slate-500">
                              Total Invoice: <span className="text-primary text-sm font-black" style={{ color: primaryColor }}>{currencyCode} {invoiceAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </span>
                          </div>

                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader className="bg-slate-50/50 dark:bg-slate-900/40">
                                <TableRow className="dark:border-slate-800">
                                  <TableHead className="w-12 text-center text-xs font-semibold dark:text-slate-300">#</TableHead>
                                  <TableHead className="min-w-[120px] text-xs font-semibold dark:text-slate-300">Article / Code</TableHead>
                                  <TableHead className="min-w-[220px] text-xs font-semibold dark:text-slate-300">Description</TableHead>
                                  <TableHead className="text-right text-xs font-semibold dark:text-slate-300">Quantity</TableHead>
                                  <TableHead className="text-center text-xs font-semibold dark:text-slate-300">Packing</TableHead>
                                  <TableHead className="text-right text-xs font-semibold dark:text-slate-300">Price/Unit</TableHead>
                                  <TableHead className="text-right text-xs font-semibold dark:text-slate-300">Total ({currencyCode})</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {items.length === 0 ? (
                                  <TableRow>
                                    <TableCell colSpan={7} className="text-center py-8 text-sm text-slate-400">
                                      No invoice item details found.
                                    </TableCell>
                                  </TableRow>
                                ) : (
                                  items.map((item) => (
                                    <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                      <TableCell className="text-center font-medium text-slate-400 text-xs">
                                        {item.sNo}
                                      </TableCell>
                                      <TableCell className="font-semibold text-slate-900 dark:text-white text-xs">
                                        {item.articleNo}
                                      </TableCell>
                                      <TableCell className="text-slate-700 dark:text-slate-300 text-xs">
                                        {item.description}
                                      </TableCell>
                                      <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
                                        {item.quantity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {item.uom}
                                      </TableCell>
                                      <TableCell className="text-center text-slate-600 dark:text-slate-400 text-xs">
                                        {item.packing}
                                      </TableCell>
                                      <TableCell className="text-right text-slate-700 dark:text-slate-300 text-xs whitespace-nowrap">
                                        {item.pricePerUnit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                                      </TableCell>
                                      <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                                        {item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </TableCell>
                                    </TableRow>
                                  ))
                                )}
                              </TableBody>
                            </Table>
                          </div>

                          {/* Table Summary Footer */}
                          <div className="bg-slate-50/70 dark:bg-slate-900/60 p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col items-end gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <div className="flex justify-between w-full sm:w-72">
                              <span className="text-slate-500">Items Subtotal:</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {currencyCode} {itemsSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            {shipmentAmount > 0 && (
                              <div className="flex justify-between w-full sm:w-72">
                                <span className="text-slate-500">Shipment Amount:</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {currencyCode} {shipmentAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                            {taxAmount > 0 && (
                              <div className="flex justify-between w-full sm:w-72">
                                <span className="text-slate-500">Tax ({taxPer.toFixed(2)}%):</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {currencyCode} {taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between w-full sm:w-72 pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                              <span>Grand Total:</span>
                              <span className="text-primary font-black" style={{ color: primaryColor }}>
                                {currencyCode} {invoiceAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <EntityAttachments
                        entityType="trading_invoice"
                        entityId={id}
                        readOnly
                        title="Invoice Attachments"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isLoadingInvoice} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblonetooneinvoicetrading"
                      objectId={String(invoiceId)}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="invoice"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingOneOneInvoice', id], ['tradingOneOneInvoices']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
      <DocumentEmailModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        docType="Invoice"
        moduleLabel="Trading"
        docCode={invoiceCode}
        partyLabel="Customer"
        partyName={customerObj?.com_name || customerObj?.com_displayname || ''}
        companyId={customerObj?.id || null}
        defaultToEmails={customerEmail && customerEmail !== '-' ? [customerEmail] : []}
        summaryRows={[
          { label: 'Invoice No', value: invoiceCode },
          { label: 'Invoice Date', value: invoiceDateFormatted },
          { label: 'Shipment Code', value: shipmentCode },
          { label: 'Net Amount', value: `${currencyCode} ${shipmentAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: 'Tax Amount', value: `${currencyCode} ${taxAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: 'Invoice Amount', value: `${currencyCode} ${invoiceAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
        ]}
        primaryColor={primaryColor}
      />
    </div>
  );
}
