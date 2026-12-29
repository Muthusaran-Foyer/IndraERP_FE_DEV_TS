import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, 
  FileText, 
  User, 
  Calendar, 
  MapPin, 
  Tag, 
  X, 
  Edit3, 
  ChevronRight,
  ShieldCheck,
  Building2,
  Package,
  Printer,
  Scale,
  Ruler,
  Truck,
  DollarSign,
  Calculator,
  Percent,
  MessageSquareText,
  Download,
  Container,
  Mail
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { useQuery } from '@tanstack/react-query';
import { storeInvoiceService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { apiClient } from '@/lib/api-client';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';
import { getCurrencySymbol } from '@/utils/currencyUtils';

export default function OneManyInvoiceOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const { data: rawInvoiceData } = useQuery({
    queryKey: ['storeInvoice', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeInvoiceService.getById(id);
      const data = res?.data !== undefined ? res.data : res;
      const item = Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);

      if (item) {
        const hasDetails =
          item.despatch_details?.length ||
          item.TblMasterProductinTblDespatchdetailsStore?.length ||
          item.otmi_despatch_i_ds?.TblMasterProductinTblDespatchdetailsStore?.length ||
          item.TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore?.length ||
          item.TblOnetomanyinvoicedetailsStore?.length ||
          item.tblonetomanyinvoicedetailsstore?.length ||
          item.details?.length ||
          item.items?.length;

        if (!hasDetails) {
          try {
            const detRes = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicedetailsstore/`, {
              params: { otmid_invoice_id: id }
            });
            const detList = detRes?.results || detRes?.data?.results || detRes?.data || detRes;
            if (Array.isArray(detList) && detList.length > 0) {
              item.tblonetomanyinvoicedetailsstore = detList;
            }
          } catch (e) {
            try {
              const detRes2 = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicedetailsstore/`, {
                params: { invoice_id: id }
              });
              const detList2 = detRes2?.results || detRes2?.data?.results || detRes2?.data || detRes2;
              if (Array.isArray(detList2) && detList2.length > 0) {
                item.tblonetomanyinvoicedetailsstore = detList2;
              }
            } catch (err) {
              console.error("Failed to fetch invoice details:", err);
            }
          }
        }
      }
      return item;
    },
    enabled: !!id,
  });

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'xml' | null>(null);

  const handleDownloadEInvoice = async (format: 'pdf' | 'xml' = 'pdf') => {
    if (!id) return;
    try {
      setDownloadingFormat(format);
      const blob = await storeInvoiceService.downloadEInvoice(id, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `Store_E-Invoice_${id}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`Store E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download store e-invoice:', err);
      toast.error('Failed to generate Store E-Invoice document');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const productsList = React.useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  const invoice: any = React.useMemo(() => {
    const defaultInvoice = {
      id: id || '',
      code: '-',
      date: '-',
      deliveryDate: null,
      customerName: '-',
      customerCode: '',
      salesPerson: '-',
      shipmentCode: '-',
      currency: null,
      currencySymbol: '€',
      invoiceAmount: 0,
      netAmount: 0,
      discountAmount: 0,
      taxPercent: 0,
      taxAmount: 0,
      freightCost: 0,
      transportCost: 0,
      clearanceCharges: 0,
      clearanceIsPercentage: false,
      clearancePercentage: 0,
      customsDuty: 0,
      customsIsPercentage: false,
      customsPercentage: 0,
      totalMeters: 0,
      totalPcs: 0,
      totalWeight: 0,
      paymentTerms: '1',
      comments: '',
      status: 'Active',
      items: []
    };

    const data = rawInvoiceData?.data || rawInvoiceData;
    if (!data) return defaultInvoice;
    const item = Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);
    if (!item) return defaultInvoice;

    const rawDetails =
      item.despatch_details ||
      item.TblMasterProductinTblDespatchdetailsStore ||
      item.otmi_despatch_i_ds?.TblMasterProductinTblDespatchdetailsStore ||
      item.TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore ||
      item.TblOnetomanyinvoicedetailsStore ||
      item.tblonetomanyinvoicedetailsstore ||
      item.order_id?.agen_trad_po_idFROMTblMasterOrderStore ||
      item.order_id?.agen_trad_po_idFROMTblMasterInvoiceStore ||
      item.order_id?.details ||
      item.order_id?.items ||
      item.agen_trad_po_idFROMTblMasterOrderStore ||
      item.agen_trad_po_idFROMTblMasterInvoiceStore ||
      item.TblMasterinvoiceinTblMasterinvoicedetailsStore ||
      item.details ||
      item.items ||
      item.invoice_details ||
      [];

    const custObj = item.otmi_customer_id || item.ip_customer_id || item.customer_id;
    const customerName =
      (typeof custObj === 'object' && custObj !== null
        ? custObj.com_name || custObj.com_displayname || custObj.name
        : null) ||
      (typeof custObj === 'string' ? custObj : null) ||
      '-';
    const customerCode = typeof custObj === 'object' && custObj !== null ? (custObj.com_code || '') : '';

    const spObj = item.otmi_sales_person || item.ip_sales_person || item.sales_person;
    const salesPerson =
      (typeof spObj === 'object' && spObj !== null
        ? spObj.display_name || spObj.username || spObj.name || `${spObj.first_name || ''} ${spObj.last_name || ''}`.trim()
        : null) ||
      (typeof spObj === 'string' || typeof spObj === 'number' ? String(spObj) : null) ||
      '-';

    const rawShipment = item.otmi_despatch_i_ds || item.ip_reference_no || item.shipment_code || item.reference_no;
    let shipmentCode = '-';
    if (rawShipment) {
      if (typeof rawShipment === 'object' && rawShipment !== null) {
        shipmentCode = rawShipment.s_code || rawShipment.s_inv_no || rawShipment.d_code || rawShipment.code || rawShipment.name || String(rawShipment.id || '-');
      } else {
        shipmentCode = String(rawShipment);
      }
    }

    const rawCode = item.otmi_code || item.ip_code || item.code;
    const code = rawCode ? String(rawCode) : (item.id ? `RGL-${String(item.id).padStart(5, '0')}` : 'RGL0010067');

    const status = resolveApprovalStatus(item);

    const rawCurrency = item.otmi_currency || item.currency || item.otoi_currency || null;
    const currencySymbol = getCurrencySymbol(rawCurrency, productsList);

    const mappedItems = Array.isArray(rawDetails)
      ? rawDetails.map((det: any, idx: number) => {
          const pId = det.product_id?.id || det.product_id || det.otmid_product_id?.id || det.otmid_product_id || det.invd_product_id;
          const matchedProd = productsList.find((p: any) => String(p.id) === String(pId || '') || String(p.p_id) === String(pId || '') || p.p_code === det.product_code);

          const qty = Number(det.quantity ?? det.otmid_quantity ?? det.invd_quantity ?? 1);
          const price = Number(det.price ?? det.unit_price ?? det.otmid_price ?? det.invd_unit_price ?? 0);
          const total = det.total !== undefined ? Number(det.total) : (det.otmid_total !== undefined ? Number(det.otmid_total) : (qty * price));
          const uomStr = det.uom || det.otmid_uom || det.invd_uom || matchedProd?.p_uom?.uom_name || matchedProd?.p_uom?.name || 'PCS';
          const nameStr = det.product_name || det.description || det.otmid_description || det.invd_description || matchedProd?.p_name || matchedProd?.p_description || (pId ? `Product #${pId}` : `Item ${idx + 1}`);
          const rawCode = det.product_code || det.otmid_article_no || det.article_no || matchedProd?.p_code || matchedProd?.p_article_no || matchedProd?.code || '';
          const codeStr = rawCode.includes(' - ') ? rawCode.split(' - ')[0].trim() : (rawCode || (pId ? `PROD-${pId}` : `ITEM-${idx + 1}`));

          return {
            id: det.id || det.otmid_id || idx + 1,
            productId: pId,
            code: codeStr,
            name: nameStr,
            uom: uomStr,
            quantity: qty,
            price,
            total
          };
        })
      : [];

    const containerNo = item.otmi_container_no || item.container_no || item.containerNo || (typeof rawShipment === 'object' && rawShipment !== null ? (rawShipment.container_no || rawShipment.s_container_no || rawShipment.containerNo || rawShipment.d_vechile_no) : '') || '';

    return {
      id: item.otmi_id || item.id || item.ip_id || id,
      code,
      date: item.otmi_invoice_date || item.ip_payment_date || item.invoice_date || item.created_date || '',
      deliveryDate: item.otmi_delivery_date || item.delivery_date || null,
      customerName,
      customerCode,
      salesPerson,
      shipmentCode,
      containerNo,
      currency: rawCurrency,
      currencySymbol,
      invoiceAmount: Number(item.otmi_invoice_amount ?? item.invoice_amount ?? item.ip_amount ?? 0),
      netAmount: Number(item.otmi_order_amount ?? item.net_amount ?? 0),
      discountAmount: Number(item.otmi_discount_amt ?? item.discount_amount ?? 0),
      taxPercent: Number(item.otmi_tax_per ?? item.tax_per ?? item.tax_percent ?? 0),
      taxAmount: Number(item.otmi_tax_amount ?? item.tax_amount ?? 0),
      freightCost: Number(item.otmi_freight_cost ?? item.freight_cost ?? 0),
      transportCost: Number(item.otmi_transport_cost ?? item.transport_cost ?? 0),
      clearanceCharges: Number(item.otmi_clearance_charges ?? item.clearance_charges ?? 0),
      clearanceIsPercentage: Boolean(item.otmi_clearance_is_percentage),
      clearancePercentage: Number(item.otmi_clearance_percentage ?? 0),
      customsDuty: Number(item.otmi_customs ?? item.customs ?? item.customs_duty ?? 0),
      customsIsPercentage: Boolean(item.otmi_customs_is_percentage),
      customsPercentage: Number(item.otmi_customs_percentage ?? 0),
      totalMeters: Number(item.otmi_total_meters ?? item.total_meters ?? 0),
      totalPcs: Number(item.otmi_total_pcs ?? item.total_pcs ?? 0),
      totalWeight: Number(item.otmi_total_weight ?? item.total_weight ?? 0),
      paymentTerms: item.otmi_payment_terms || item.payment_terms || '1',
      comments: item.otmi_comments || item.comments || item.otmi_remarks || item.remarks || '',
      status,
      items: mappedItems,
    };
  }, [rawInvoiceData, id, productsList]);

  const autogenCode =
    resolveDocumentTransactionCode(rawInvoiceData, [rawInvoiceData?.otmi_code, invoice?.code], id) ||
    ((invoice?.code && invoice.code !== '-') ? invoice.code : id);

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeInvoiceTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeInvoiceService.getTransactionWorkflow(autogenCode, 'invoice');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'invoice', rawInvoiceData);

  const items = invoice.items || [];

  const getStampStyle = (statusStr: string) => getApprovalStampStyle(statusStr);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 text-left">
      {/* Top Breadcrumb Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/invoice')}>Invoices</span>
          <ChevronRight className="h-3 w-3" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">{invoice.code}</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/store/invoice')} 
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      {/* Main Glassmorphic Container Card */}
      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        {/* Header Block */}
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/40 via-transparent to-slate-50/10 dark:from-slate-900/40">
          <button 
            onClick={() => navigate('/store/invoice')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2.5 py-0.5 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 rounded-md">
                  Store Invoice Overview
                </span>
                <span className="text-xs text-slate-400 font-medium">Invoice Date: {invoice.date}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {invoice.code}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Customer: <span className="font-bold text-slate-700 dark:text-slate-300">{invoice.customerName}</span> {invoice.customerCode ? `(${invoice.customerCode})` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEmailModalOpen(true)}
                className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
              >
                <Mail className="h-4 w-4" /> Send Email
              </Button>
              <StatusStamp status={invoice.status} size="md" />
            </div>
          </div>

          {/* Navigation Tabs Header */}
          <div className="flex gap-8 mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6">
            {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "pb-2 text-sm font-extrabold tracking-wider relative transition-colors duration-200 cursor-pointer uppercase flex items-center gap-2",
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

        {/* Tab Content Body */}
        <div className="p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'OVERVIEW' && (
              <motion.div
                key="OVERVIEW"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left"
              >
                {/* Left Column: Metadata */}
                <div className="lg:col-span-1 space-y-6">
                  <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Invoice Information</h3>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-400 font-semibold">Invoice Code</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{invoice.code}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-400 font-semibold">Customer Name</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{invoice.customerName}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <User className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-400 font-semibold">Sales Person</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{invoice.salesPerson}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-400 font-semibold">Invoice Date</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{invoice.date}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-400 font-semibold">Despatch / Shipment Code</p>
                          <p className="text-sm font-bold text-blue-600 dark:text-blue-400 font-mono">{invoice.shipmentCode}</p>
                        </div>
                      </div>

                      {invoice.containerNo && (
                        <div className="flex items-center gap-3">
                          <Container className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Container No / Vehicle No</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{invoice.containerNo}</p>
                          </div>
                        </div>
                      )}

                    </div>
                  </div>

                  {invoice.comments && (
                    <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-2">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                        <MessageSquareText className="h-4 w-4 text-slate-400" /> Comments & Remarks
                      </h3>
                      <p className="text-xs text-slate-650 dark:text-slate-350 leading-relaxed italic whitespace-pre-wrap">{invoice.comments}</p>
                    </div>
                  )}

                  {(invoice.clearanceCharges > 0 || invoice.customsDuty > 0) && (
                    <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-2.5 text-xs">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Additional Charges</h3>
                      {invoice.clearanceCharges > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">
                            Clearance Charges{invoice.clearanceIsPercentage && invoice.clearancePercentage > 0 ? ` (${invoice.clearancePercentage}%)` : ''}
                          </span>
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {invoice.currencySymbol} {invoice.clearanceCharges.toFixed(2)}
                          </span>
                        </div>
                      )}
                      {invoice.customsDuty > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">
                            Customs{invoice.customsIsPercentage && invoice.customsPercentage > 0 ? ` (${invoice.customsPercentage}%)` : ''}
                          </span>
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                            {invoice.currencySymbol} {invoice.customsDuty.toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Line Items Table & Financial Breakdown */}
                <div className="lg:col-span-2 space-y-6">
                  {/* Line Items Card */}
                  <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                    <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                        <Package className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Invoice Line Items ({items.length})
                      </h4>
                    </div>
                    <Table>
                      <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                        <TableRow className="dark:border-slate-800">
                          <TableHead className="w-12 text-center dark:text-slate-350 font-bold">#</TableHead>
                          <TableHead className="dark:text-slate-350 font-bold">Item Code</TableHead>
                          <TableHead className="dark:text-slate-350 font-bold">Product / Article</TableHead>
                          <TableHead className="w-20 text-center dark:text-slate-350 font-bold">UOM</TableHead>
                          <TableHead className="text-right dark:text-slate-350 font-bold">Qty</TableHead>
                          <TableHead className="text-right dark:text-slate-350 font-bold">Price</TableHead>
                          <TableHead className="text-right dark:text-slate-350 font-bold">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center py-6 text-slate-400 text-xs font-medium">
                              No line items found.
                            </TableCell>
                          </TableRow>
                        ) : (
                          items.map((item: any, idx: number) => (
                            <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800 text-xs">
                              <TableCell className="text-center font-bold text-slate-400">{idx + 1}</TableCell>
                              <TableCell className="font-bold text-blue-600 dark:text-blue-400 font-mono">{item.code}</TableCell>
                              <TableCell className="font-bold text-slate-800 dark:text-slate-200">{item.name}</TableCell>
                              <TableCell className="text-center text-slate-500">{item.uom}</TableCell>
                              <TableCell className="text-right font-mono font-bold text-slate-700 dark:text-slate-300">{item.quantity}</TableCell>
                              <TableCell className="text-right font-mono text-slate-700 dark:text-slate-300">{invoice.currencySymbol} {(item.price || 0).toFixed(2)}</TableCell>
                              <TableCell className="text-right font-bold font-mono text-slate-900 dark:text-white">{invoice.currencySymbol} {(item.total || 0).toFixed(2)}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>

                  <EntityAttachments
                    entityType="store_invoice"
                    entityId={id}
                    readOnly
                    title="Invoice Attachments"
                  />
                </div>
              </motion.div>
            )}

            {activeTab === 'TRANSACTION' && (
              <motion.div
                key="TRANSACTION"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="py-8 max-w-4xl mx-auto text-left"
              >
                <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Store Workflow Lifecycle</h3>
                <StoreTransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
              </motion.div>
            )}

            {activeTab === 'HISTORY' && (
              <motion.div
                key="HISTORY"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="py-2 w-full space-y-6"
              >
                <AuditLogViewer
                  moduleName="storeapp"
                  modelName="Tblonetomanyinvoicestore"
                  objectId={invoice?.id ? String(invoice.id) : String(id)}
                />
              </motion.div>
            )}

            {activeTab === 'APPROVAL_STATUS' && (
              <motion.div
                key="APPROVAL_STATUS"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="py-2 w-full"
              >
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="invoice"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeInvoice', id], ['storeInvoices']]}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Card>
      <DocumentEmailModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        docType="Invoice"
        moduleLabel="Store"
        docCode={invoice.code}
        partyLabel="Customer"
        partyName={invoice.customerName !== '-' ? invoice.customerName : ''}
        companyId={(() => {
          const raw = (rawInvoiceData as any)?.data || rawInvoiceData;
          const c = Array.isArray(raw) ? raw[0]?.otmi_customer_id : raw?.otmi_customer_id;
          return typeof c === 'object' ? c?.id : c;
        })()}
        defaultToEmails={(() => {
          const raw = (rawInvoiceData as any)?.data || rawInvoiceData;
          const c = Array.isArray(raw) ? raw[0]?.otmi_customer_id : raw?.otmi_customer_id;
          return typeof c === 'object' && c?.com_email ? [c.com_email] : [];
        })()}
        summaryRows={[
          { label: 'Invoice No', value: invoice.code || '-' },
          { label: 'Invoice Date', value: invoice.date || '-' },
          { label: 'Shipment Code', value: invoice.shipmentCode || '-' },
          { label: 'Net Amount', value: `${invoice.currencySymbol} ${(invoice.netAmount || 0).toFixed(2)}` },
          { label: 'Tax Amount', value: `${invoice.currencySymbol} ${(invoice.taxAmount || 0).toFixed(2)}` },
          { label: 'Invoice Amount', value: `${invoice.currencySymbol} ${(invoice.invoiceAmount || 0).toFixed(2)}` },
        ]}
        primaryColor={primaryColor}
      />
    </div>
  );
}
