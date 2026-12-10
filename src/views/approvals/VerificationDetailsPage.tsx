import { useMemo } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  FileText,
  X,
  ArrowLeft,
  Building2,
  User,
  Phone,
  Mail,
  Calendar,
  Layers,
  ShieldCheck,
  Package,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  AlertCircle,
  ArrowRight,
  MapPin,
  Store,
  Scale,
  TrendingUp,
  TrendingDown,
  Boxes,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { approvalService, ApiApprovalRequest } from '@/services/approvals/approvalService';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/store/useStore';

export default function VerificationDetailsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  // Fetch real approval request and document details
  const {
    data: approvalData,
    isLoading,
    isError,
  } = useQuery<ApiApprovalRequest>({
    queryKey: ['approvalRequestDetail', id],
    queryFn: () => approvalService.getApprovalRequestById(id || '1'),
    enabled: !!id,
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Extract auto-generated code as the unique identifier across entire application
  const autoCode =
    approvalData?.target_object_details?.auto_code ||
    approvalData?.target_object_details?.document_code ||
    approvalData?.target_object_details?.gi_code ||
    approvalData?.target_object_details?.d_code ||
    approvalData?.target_object_details?.sh_code ||
    approvalData?.target_object_details?.otmi_code ||
    approvalData?.target_object_details?.po_code ||
    approvalData?.target_object_details?.q_code ||
    approvalData?.target_object_details?.e_code ||
    approvalData?.target_object_details?.yep_code ||
    approvalData?.target_object_details?.it_code ||
    approvalData?.target_object_details?.so_code ||
    approvalData?.target_object_details?.offer_code ||
    approvalData?.target_object_details?.otoi_code ||
    approvalData?.target_object_details?.dn_code ||
    approvalData?.target_object_details?.reconciliation_no ||
    approvalData?.target_object_details?.adjustment_no ||
    approvalData?.target_object_details?.document_no;

  // Secondary fetch for complete underlying document data by Auto Generated Code
  const { data: targetDocData } = useQuery<any>({
    queryKey: ['approvalTargetDocument', autoCode, id],
    queryFn: async () => {
      if (!id && !autoCode) return null;
      try {
        const doc = await approvalService.getDocumentDetailsByCode(autoCode, id);
        return doc;
      } catch (err) {
        console.warn('Could not fetch target document details in VerificationDetailsPage', err);
        return null;
      }
    },
    enabled: Boolean(id || autoCode),
    staleTime: 1000 * 60 * 5,
  });

  const docDetails: any = useMemo(() => {
    const rawDetails = approvalData?.target_object_details || {};
    if (!targetDocData) return rawDetails;
    return {
      ...rawDetails,
      ...targetDocData,
      customer: targetDocData.customer || rawDetails.customer || targetDocData.supplier || rawDetails.supplier || targetDocData.q_customer_id,
      supplier: targetDocData.supplier || rawDetails.supplier,
      store: targetDocData.store || rawDetails.store,
      contact: targetDocData.contact || rawDetails.contact || targetDocData.q_contact_person,
      sales_person: targetDocData.sales_person || rawDetails.sales_person || targetDocData.q_sales_person,
      items: (targetDocData.items && targetDocData.items.length > 0) ? targetDocData.items : (rawDetails.items || []),
    };
  }, [approvalData?.target_object_details, targetDocData]);

  const candidateCode =
    docDetails.auto_code ||
    docDetails.document_code ||
    docDetails.gi_code ||
    docDetails.d_code ||
    docDetails.sh_code ||
    docDetails.otmi_code ||
    docDetails.po_code ||
    docDetails.q_code ||
    docDetails.e_code ||
    docDetails.yep_code ||
    docDetails.it_code ||
    docDetails.so_code ||
    docDetails.offer_code ||
    docDetails.otoi_code ||
    docDetails.dn_code ||
    docDetails.reconciliation_no ||
    docDetails.adjustment_no ||
    docDetails.document_no ||
    docDetails.reference_no ||
    docDetails.code ||
    '';

  const isInternalString = typeof candidateCode === 'string' && (
    candidateCode.toLowerCase().includes('object (') ||
    (candidateCode.includes('#') && (
      candidateCode.toLowerCase().includes('header') ||
      candidateCode.toLowerCase().includes('store') ||
      candidateCode.toLowerCase().includes('trading') ||
      candidateCode.toLowerCase().includes('quotation') ||
      candidateCode.toLowerCase().includes('schedule')
    ))
  );

  const documentNo = (!isInternalString && candidateCode) ? String(candidateCode).trim() : `DOC-${id}`;

  const workflowName =
    approvalData?.workflow?.workflow_name ||
    approvalData?.workflow_name ||
    (approvalData?.document_type ? `${approvalData.document_type} Verification` : 'Document Verification');

  const overallStatus = String(approvalData?.status || docDetails.target_status || 'PENDING').toUpperCase();
  const customer = docDetails.customer;
  const contact = docDetails.contact;
  const salesPerson = docDetails.sales_person;

  // Extract and normalize line items with full support for Customer Offer pricing fields
  const items = useMemo(() => {
    const rawItems =
      (docDetails.items && Array.isArray(docDetails.items) && docDetails.items.length > 0)
        ? docDetails.items
        : (docDetails.TblQuotationheaderinQuotationdetailsStore ||
          docDetails.TblquotationheaderinQuotationdetailsStore ||
          docDetails.quotation_details ||
          docDetails.details ||
          targetDocData?.TblQuotationheaderinQuotationdetailsStore ||
          targetDocData?.TblquotationheaderinQuotationdetailsStore ||
          targetDocData?.items ||
          targetDocData?.quotation_details ||
          targetDocData?.details ||
          []);

    const secondaryItems =
      targetDocData?.TblQuotationheaderinQuotationdetailsStore ||
      targetDocData?.TblquotationheaderinQuotationdetailsStore ||
      targetDocData?.items ||
      targetDocData?.quotation_details ||
      [];

    return (Array.isArray(rawItems) ? rawItems : []).map((row: any, idx: number) => {
      // Find matching item in secondaryItems if fields are missing in target_object_details
      const matching = (Array.isArray(secondaryItems) && secondaryItems.length > 0)
        ? (secondaryItems.find((s: any) =>
          (s.id && row.id && String(s.id) === String(row.id)) ||
          (s.qd_product_id && row.product_id && String(s.qd_product_id?.id || s.qd_product_id) === String(row.product_id?.id || row.product_id)) ||
          (s.article_no && row.article_no && s.article_no === row.article_no)
        ) || secondaryItems[idx])
        : null;

      const productCode =
        row.product_code ||
        row.article_no ||
        row.articleNo ||
        matching?.article_no ||
        matching?.product_code ||
        (typeof row.qd_product_id === 'object' && row.qd_product_id !== null
          ? (row.qd_product_id.p_code || row.qd_product_id.p_article_no || row.qd_product_id.p_name || String(row.qd_product_id.id))
          : (row.qd_product_id ? String(row.qd_product_id) : '—'));

      const productName =
        row.product_name ||
        row.name ||
        row.p_name ||
        (typeof row.qd_product_id === 'object' && row.qd_product_id !== null ? row.qd_product_id.p_name : '') ||
        matching?.product_name ||
        matching?.name ||
        'Standard Item';

      const description =
        row.description ||
        row.qd_description ||
        matching?.description ||
        matching?.qd_description ||
        (typeof row.qd_product_id === 'object' && row.qd_product_id !== null ? row.qd_product_id.p_description : '') ||
        '';

      const rawQ = row.quantity ?? row.qd_quantity ?? matching?.quantity ?? matching?.qd_quantity ?? 0;
      const quantity = typeof rawQ === 'number' ? rawQ : (parseFloat(String(rawQ)) || 0);

      const uom =
        row.uom ||
        row.qd_uom ||
        matching?.uom ||
        matching?.qd_uom ||
        (typeof row.qd_product_id === 'object' && row.qd_product_id !== null ? (row.qd_product_id.p_uom?.uom_name || row.qd_product_id.p_uom?.name) : '') ||
        'Pcs';

      const rawP =
        row.unit_price ??
        row.unitPrice ??
        row.qd_unit_price ??
        row.qd_price ??
        row.price ??
        row.rate ??
        matching?.qd_unit_price ??
        matching?.unit_price ??
        matching?.price ??
        (typeof row.qd_product_id === 'object' && row.qd_product_id !== null ? (row.qd_product_id.p_sale_price || row.qd_product_id.p_mrp) : 0);
      const unitPrice = typeof rawP === 'number' ? rawP : (parseFloat(String(rawP)) || 0);

      const rawD =
        row.discountPercentage ??
        row.discount_percentage ??
        row.discount ??
        row.qd_catalog_price_type ??
        row.qd_discount ??
        row.ed_discount ??
        matching?.qd_catalog_price_type ??
        matching?.discountPercentage ??
        matching?.discount ??
        0;
      const discount = typeof rawD === 'number' ? rawD : (parseFloat(String(rawD)) || 0);

      const rawA =
        row.totalAmount ??
        row.total_amount ??
        row.qd_amount ??
        row.amount ??
        row.line_total ??
        matching?.qd_amount ??
        matching?.totalAmount ??
        matching?.amount;

      let totalAmount = 0;
      if (rawA !== undefined && rawA !== null && rawA !== '' && !isNaN(Number(rawA)) && Number(rawA) > 0) {
        totalAmount = Number(rawA);
      } else if (quantity > 0 && unitPrice > 0) {
        const lineTotal = quantity * unitPrice;
        totalAmount = Math.max(0, lineTotal - (lineTotal * (discount / 100)));
      }

      return {
        ...row,
        product_code: productCode,
        product_name: productName,
        description,
        quantity,
        uom,
        unit_price: unitPrice,
        discount,
        total_amount: totalAmount,
      };
    });
  }, [docDetails, targetDocData]);

  const calculatedTotalQuantity = useMemo(() => {
    if (items.length === 0) return docDetails.total_quantity || '0';
    return items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 0), 0);
  }, [items, docDetails.total_quantity]);

  const calculatedTotalAmount = useMemo(() => {
    const rawDocTotal = docDetails.total_amount || docDetails.total_value || docDetails.q_total_value || docDetails.grand_total || targetDocData?.q_total_value;
    if (rawDocTotal !== undefined && rawDocTotal !== null && Number(rawDocTotal) > 0) {
      return Number(rawDocTotal);
    }
    return items.reduce((sum: number, it: any) => sum + (Number(it.total_amount) || 0), 0);
  }, [items, docDetails, targetDocData]);

  const currencyCode = docDetails.currency || docDetails.q_currency_code || docDetails.currency_code || targetDocData?.q_currency_code || 'INR';
  const currencySymbol =
    docDetails.currency_symbol ||
    docDetails.currencySymbol ||
    docDetails.q_currency_symbol ||
    targetDocData?.q_currency_symbol ||
    (currencyCode === 'INR' || currencyCode === '₹' ? '₹' : currencyCode === 'EUR' || currencyCode === '€' ? '€' : currencyCode === 'USD' || currencyCode === '$' ? '$' : currencyCode);

  const totalItems = docDetails.total_items || items.length;
  const totalQuantity = docDetails.total_quantity ?? calculatedTotalQuantity;

  // Determine document category
  const isReconciliation = Boolean(
    docDetails.is_reconciliation ||
    approvalData?.document_type?.toLowerCase().includes('reconciliation') ||
    workflowName.toLowerCase().includes('reconciliation') ||
    docDetails.reconciliation_type ||
    docDetails.reconciliation_no
  );

  const isStockAdjustment = Boolean(
    docDetails.is_stock_adjustment ||
    approvalData?.document_type?.toLowerCase().includes('adjustment') ||
    workflowName.toLowerCase().includes('adjustment') ||
    docDetails.adjustment_type ||
    docDetails.adjustment_no
  );

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const handleBackToForm = () => {
    navigate(`/approvals/document/${id || '1'}`);
  };

  if (isLoading) {
    return (
      <div className="max-w-[1500px] mx-auto py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading document overview...</p>
      </div>
    );
  }

  if (isError || !approvalData) {
    return (
      <div className="max-w-[1500px] mx-auto py-20 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Document Not Found</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          The requested document could not be loaded or is not accessible.
        </p>
        <Button onClick={() => navigate('/approvals')} variant="outline" className="rounded-xl">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Approvals
        </Button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-16 text-left"
    >
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/approvals" className="dark:text-slate-400">Approvals</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to={`/approvals/document/${id || '1'}`} className="dark:text-slate-400">{documentNo}</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-200">
              {isReconciliation
                ? 'Store Reconciliation Details'
                : isStockAdjustment
                  ? 'Stock Adjustment Details'
                  : 'Document Overview'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Main Full Page Card Wrapper */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 md:p-8 shadow-xs space-y-8 relative">
        {/* Top Header Row with Icon and Close Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${isReconciliation
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                  : isStockAdjustment
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                }`}
            >
              {isReconciliation ? (
                <Scale className="w-6 h-6" />
              ) : isStockAdjustment ? (
                <Boxes className="w-6 h-6" />
              ) : (
                <FileText className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {isReconciliation
                    ? 'Store Reconciliation Overview'
                    : isStockAdjustment
                      ? 'Stock Adjustment Overview'
                      : 'Document Overview'}
                </h1>
                <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                  {documentNo}
                </span>
                {overallStatus === 'APPROVED' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" /> APPROVED
                  </span>
                ) : overallStatus === 'REJECTED' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800">
                    <XCircle className="w-3.5 h-3.5" /> REJECTED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                    <Clock className="w-3.5 h-3.5 animate-pulse" /> PENDING REVIEW
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                {isReconciliation
                  ? `Physical vs. system inventory audit, count variances, and financial adjustments for document ${documentNo}.`
                  : isStockAdjustment
                    ? `Stock quantity corrections, unit cost evaluations, and inventory adjustments for document ${documentNo}.`
                    : `Detailed view of items, quantities, customer specifications, and approval status for document ${documentNo}.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBackToForm}
              className="rounded-full px-4 text-xs font-bold gap-2 dark:border-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Approval
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleBackToForm}
              className="h-9 w-9 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Close Overview"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Info Cards / Metadata Grid */}
        {isReconciliation ? (
          /* ==================== STORE RECONCILIATION CARDS ==================== */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Reconciliation Type & Initiator */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-500" />
                AUDIT TYPE & INITIATOR
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {docDetails.reconciliation_type || 'Monthly Cycle Count'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Initiated By:</strong>{' '}
                  {docDetails.created_by || 'Admin'}
                </p>
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Audit Date:</strong>{' '}
                  {formatDate(docDetails.date || approvalData.created_at)}
                </p>
              </div>
            </div>

            {/* Card 2: Store Master & Location */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-500" />
                TARGET STORE
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                {docDetails.store?.name || 'Main Warehouse / Store'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                {docDetails.store?.code && (
                  <p>
                    <strong className="text-slate-700 dark:text-slate-300 font-semibold">Code:</strong>{' '}
                    {docDetails.store.code}
                  </p>
                )}
                {docDetails.store?.location && (
                  <p className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" /> {docDetails.store.location}
                  </p>
                )}
                {docDetails.period_start_date && docDetails.period_end_date && (
                  <p className="text-[11px] text-slate-500">
                    Period: {formatDate(docDetails.period_start_date)} - {formatDate(docDetails.period_end_date)}
                  </p>
                )}
              </div>
            </div>

            {/* Card 3: Discrepancy Breakdown */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-amber-500" />
                ACCURACY & DISCREPANCIES
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {docDetails.variance_items || 0} Variances / {docDetails.total_items || items.length} Total
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Matched Items:</strong>{' '}
                  <span className="text-emerald-600 font-bold">{docDetails.matched_items || 0}</span>
                </p>
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Discrepancy Rate:</strong>{' '}
                  <span className="font-bold text-amber-600">{docDetails.variance_percentage || 0}%</span>
                </p>
              </div>
            </div>

            {/* Card 4: Financial & Qty Impact */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                TOTAL VARIANCE IMPACT
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                ₹{' '}
                {Number(docDetails.total_variance_value || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Net Discrepancy Qty:</strong>{' '}
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {docDetails.total_variance_qty ?? totalQuantity} units
                  </span>
                </p>
                {docDetails.reference_document && (
                  <p className="truncate">
                    <strong className="text-slate-700 dark:text-slate-300 font-semibold">Ref:</strong>{' '}
                    {docDetails.reference_document}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : isStockAdjustment ? (
          /* ==================== STOCK ADJUSTMENT CARDS ==================== */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Adjustment Type & Initiator */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Boxes className="w-3.5 h-3.5 text-purple-500" />
                ADJUSTMENT TYPE & DEPT
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {docDetails.adjustment_type || 'Stock Correction'}{' '}
                <span className="text-xs font-semibold text-slate-400">({docDetails.department || 'Stores'})</span>
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Initiated By:</strong>{' '}
                  {docDetails.created_by || 'Admin'}
                </p>
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Date:</strong>{' '}
                  {formatDate(docDetails.date || approvalData.created_at)}
                </p>
              </div>
            </div>

            {/* Card 2: Store Master */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-500" />
                TARGET STORE
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                {docDetails.store?.name || 'Main Warehouse / Store'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                {docDetails.store?.code && (
                  <p>
                    <strong className="text-slate-700 dark:text-slate-300 font-semibold">Store Code:</strong>{' '}
                    {docDetails.store.code}
                  </p>
                )}
                {(docDetails.reference_no || docDetails.reference_document) && (
                  <p className="truncate">
                    <strong className="text-slate-700 dark:text-slate-300 font-semibold">Reference:</strong>{' '}
                    {docDetails.reference_no || docDetails.reference_document}
                  </p>
                )}
              </div>
            </div>

            {/* Card 3: Adjustment Reason */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                PURPOSE & REASON
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                {docDetails.reason_for_adjustment || docDetails.remarks || 'Stock correction & balance reconciliation'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-300 font-semibold">Total Lines:</strong>{' '}
                  {docDetails.total_items || items.length} line items
                </p>
              </div>
            </div>

            {/* Card 4: Financial & Total Impact */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-blue-500" />
                TOTAL ADJUSTMENT VALUE
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                ₹{' '}
                {Number(docDetails.total_adjustment_value || 0).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">
                    +{Number(docDetails.total_increase_qty || 0)} inc
                  </span>
                  <span className="text-rose-600 font-bold">
                    -{Number(docDetails.total_decrease_qty || 0)} dec
                  </span>
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* ==================== DEFAULT SALES / CRM CARDS ==================== */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Document & Workflow Info */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-500" />
                WORKFLOW & TYPE
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {workflowName}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Initiated By:</strong> {docDetails.created_by || 'Admin'}</p>
                <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Date:</strong> {formatDate(docDetails.date || approvalData.created_at)}</p>
              </div>
            </div>

            {/* Card 2: Customer / Partner Info */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-500" />
                CUSTOMER / PARTNER
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                {customer?.name || docDetails.supplier?.name || docDetails.store?.name || 'N/A'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                {(customer?.code || docDetails.supplier?.code || docDetails.store?.code) && (
                  <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Code:</strong> {customer?.code || docDetails.supplier?.code || docDetails.store?.code}</p>
                )}
                {(customer?.city || customer?.country || docDetails.store?.location) && (
                  <p className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {[customer?.city, customer?.country].filter(Boolean).join(', ') || docDetails.store?.location}
                  </p>
                )}
                {(customer?.email || docDetails.supplier?.email) && (
                  <p className="truncate"><strong className="text-slate-700 dark:text-slate-300 font-semibold">Email:</strong> {customer?.email || docDetails.supplier?.email}</p>
                )}
              </div>
            </div>

            {/* Card 3: Contact Person / Store */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-purple-500" />
                CONTACT / LOCATION
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                {contact?.name || docDetails.store?.name || 'N/A'}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                {contact?.job_title && <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Title:</strong> {contact.job_title}</p>}
                {contact?.phone && <p className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" /> {contact.phone}</p>}
                {contact?.email && <p className="flex items-center gap-1 truncate"><Mail className="w-3 h-3 text-slate-400" /> {contact.email}</p>}
                {!contact?.name && docDetails.store?.location && (
                  <p className="flex items-center gap-1"><MapPin className="w-3 h-3 text-slate-400" /> {docDetails.store.location}</p>
                )}
              </div>
            </div>

            {/* Card 4: Sales Person & Quantities */}
            <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2">
              <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-amber-500" />
                SALES & LINE ITEMS
              </span>
              <p className="text-sm font-black text-slate-900 dark:text-white">
                {salesPerson?.name ? `Rep: ${salesPerson.name}` : `${totalItems} Line Items`}
              </p>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Total Items:</strong> {totalItems} items</p>
                <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Total Quantity:</strong> {totalQuantity} units</p>
                {calculatedTotalAmount > 0 && (
                  <p><strong className="text-slate-700 dark:text-slate-300 font-semibold">Total Value:</strong> {currencySymbol} {calculatedTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Section: Line Items Data Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
              {isReconciliation ? (
                <FileSpreadsheet className="w-4 h-4 text-amber-600" />
              ) : isStockAdjustment ? (
                <Boxes className="w-4 h-4 text-purple-600" />
              ) : (
                <Package className="w-4 h-4 text-blue-600" />
              )}
              {isReconciliation
                ? `RECONCILIATION AUDIT ITEMS (${items.length})`
                : isStockAdjustment
                  ? `STOCK ADJUSTMENT DETAIL LINES (${items.length})`
                  : `DOCUMENT LINE ITEMS (${items.length})`}
            </h3>
            <span className="text-xs font-bold text-slate-500">
              {isReconciliation ? (
                <>
                  Net Variance Qty:{' '}
                  <strong className="text-amber-600 dark:text-amber-400 font-black">
                    {docDetails.total_variance_qty ?? totalQuantity}
                  </strong>
                </>
              ) : isStockAdjustment ? (
                <>
                  Total Net Value:{' '}
                  <strong className="text-purple-600 dark:text-purple-400 font-black">
                    ₹{Number(docDetails.total_adjustment_value || 0).toLocaleString()}
                  </strong>
                </>
              ) : (
                <div className="flex items-center gap-4">
                  <span>
                    Total Quantity:{' '}
                    <strong className="text-blue-600 dark:text-blue-400 font-black">{totalQuantity}</strong>
                  </span>
                  {calculatedTotalAmount > 0 && (
                    <span>
                      Total Amount:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400 font-black">
                        {currencySymbol} {calculatedTotalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </strong>
                    </span>
                  )}
                </div>
              )}
            </span>
          </div>

          <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto shadow-2xs bg-white dark:bg-slate-900">
            {isReconciliation ? (
              /* ==================== STORE RECONCILIATION TABLE ==================== */
              <Table className="w-full min-w-[1000px]">
                <TableHeader className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3.5 w-12 text-center text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      #
                    </TableHead>
                    <TableHead className="py-3.5 w-40 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Code / Article
                    </TableHead>
                    <TableHead className="py-3.5 min-w-[200px] max-w-[280px] text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Name
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      System Stock
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Physical Count
                    </TableHead>
                    <TableHead className="py-3.5 w-32 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Variance Qty
                    </TableHead>
                    <TableHead className="py-3.5 w-24 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Variance %
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Unit Cost
                    </TableHead>
                    <TableHead className="py-3.5 w-32 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Variance Value
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Reason / Remarks
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 dark:divide-slate-850">
                  {items.length > 0 ? (
                    items.map((row: any, idx: number) => {
                      const varQty = Number(row.variance_qty ?? 0);
                      const isExcess = varQty > 0;
                      const isShort = varQty < 0;
                      const isMatched = varQty === 0;

                      return (
                        <TableRow
                          key={row.id || idx}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-850/50 transition-colors"
                        >
                          {/* S.No */}
                          <TableCell className="py-3.5 text-center text-xs font-bold text-slate-400 align-top">
                            {idx + 1}
                          </TableCell>

                          {/* Product Code */}
                          <TableCell className="py-3.5 align-top whitespace-nowrap">
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900/60 shadow-2xs">
                              {row.product_code || row.article_no || '—'}
                            </span>
                            {row.article_no && row.product_code && row.article_no !== row.product_code && (
                              <span className="block text-[10px] text-slate-400 font-mono mt-1 font-semibold">
                                Art: {row.article_no}
                              </span>
                            )}
                          </TableCell>

                          {/* Product Name */}
                          <TableCell className="py-3.5 align-top whitespace-normal break-words min-w-[200px] max-w-[280px]">
                            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug whitespace-normal break-words">
                              {row.product_name || 'Item'}
                            </p>
                            <span className="text-[10px] text-slate-400 font-medium">
                              UOM: {row.uom || 'Pcs'}
                            </span>
                          </TableCell>

                          {/* System Stock */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                            {Number(row.system_stock ?? 0).toLocaleString()}
                          </TableCell>

                          {/* Physical Count */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {Number(row.physical_count ?? 0).toLocaleString()}
                          </TableCell>

                          {/* Variance Qty */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-black shadow-2xs border ${isExcess
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800'
                                  : isShort
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                            >
                              {isExcess ? `+${varQty}` : varQty} {row.uom || ''}
                            </span>
                          </TableCell>

                          {/* Variance % */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-semibold text-slate-500">
                            {Number(row.variance_percent ?? 0).toFixed(1)}%
                          </TableCell>

                          {/* Unit Cost */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">
                            ₹{Number(row.unit_cost ?? 0).toFixed(2)}
                          </TableCell>

                          {/* Variance Value */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-black text-slate-900 dark:text-white">
                            ₹{Number(row.variance_value ?? 0).toFixed(2)}
                          </TableCell>

                          {/* Reason Code & Remarks */}
                          <TableCell className="py-3.5 align-top">
                            <div className="space-y-1">
                              {row.reason_code && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60">
                                  {row.reason_code}
                                </span>
                              )}
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                                {row.remarks || row.item_remarks || row.description || (isMatched ? 'Stock matched' : '—')}
                              </p>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-xs font-semibold text-slate-400">
                        No reconciliation items recorded for this document.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            ) : isStockAdjustment ? (
              /* ==================== STOCK ADJUSTMENT TABLE ==================== */
              <Table className="w-full min-w-[1000px]">
                <TableHeader className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3.5 w-12 text-center text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      #
                    </TableHead>
                    <TableHead className="py-3.5 w-40 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Code / Article
                    </TableHead>
                    <TableHead className="py-3.5 min-w-[200px] max-w-[280px] text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Name
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Current Stock
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Physical Stock
                    </TableHead>
                    <TableHead className="py-3.5 w-32 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Adjustment Qty
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Unit Cost
                    </TableHead>
                    <TableHead className="py-3.5 w-32 text-right text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Adjustment Value
                    </TableHead>
                    <TableHead className="py-3.5 w-36 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Batch / Specs
                    </TableHead>
                    <TableHead className="py-3.5 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Remarks
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 dark:divide-slate-850">
                  {items.length > 0 ? (
                    items.map((row: any, idx: number) => {
                      const diffQty = Number(row.difference_qty ?? row.quantity ?? 0);
                      const isIncrease = diffQty > 0;
                      const isDecrease = diffQty < 0;

                      return (
                        <TableRow
                          key={row.id || idx}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-850/50 transition-colors"
                        >
                          {/* S.No */}
                          <TableCell className="py-3.5 text-center text-xs font-bold text-slate-400 align-top">
                            {idx + 1}
                          </TableCell>

                          {/* Product Code */}
                          <TableCell className="py-3.5 align-top whitespace-nowrap">
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900/60 shadow-2xs">
                              {row.product_code || row.article_no || '—'}
                            </span>
                            {row.article_no && row.product_code && row.article_no !== row.product_code && (
                              <span className="block text-[10px] text-slate-400 font-mono mt-1 font-semibold">
                                Art: {row.article_no}
                              </span>
                            )}
                          </TableCell>

                          {/* Product Name */}
                          <TableCell className="py-3.5 align-top whitespace-normal break-words min-w-[200px] max-w-[280px]">
                            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug whitespace-normal break-words">
                              {row.product_name || 'Item'}
                            </p>
                            <span className="text-[10px] text-slate-400 font-medium">
                              UOM: {row.uom || 'Pcs'}
                            </span>
                          </TableCell>

                          {/* Current Stock */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                            {Number(row.current_stock ?? 0).toLocaleString()}
                          </TableCell>

                          {/* Physical Stock */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-bold text-slate-900 dark:text-white">
                            {Number(row.physical_stock ?? 0).toLocaleString()}
                          </TableCell>

                          {/* Adjustment Qty */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-black shadow-2xs border ${isIncrease
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800'
                                  : isDecrease
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                            >
                              {isIncrease ? `+${diffQty}` : diffQty} {row.uom || ''}
                            </span>
                          </TableCell>

                          {/* Unit Cost */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-300">
                            ₹{Number(row.unit_cost ?? 0).toFixed(2)}
                          </TableCell>

                          {/* Adjustment Value */}
                          <TableCell className="py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-black text-slate-900 dark:text-white">
                            ₹{Number(row.adjustment_value ?? 0).toFixed(2)}
                          </TableCell>

                          {/* Batch / Specs */}
                          <TableCell className="py-3.5 align-top">
                            <div className="space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                              {row.batch_lot_no && (
                                <p className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200">
                                  Lot: {row.batch_lot_no}
                                </p>
                              )}
                              {(row.color || row.size) && (
                                <p className="text-[10px] text-slate-400">
                                  {[row.color, row.size].filter(Boolean).join(' / ')}
                                </p>
                              )}
                              {!row.batch_lot_no && !row.color && !row.size && (
                                <span className="text-slate-400 text-xs">—</span>
                              )}
                            </div>
                          </TableCell>

                          {/* Remarks */}
                          <TableCell className="py-3.5 align-top">
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
                              {row.remarks || row.description || '—'}
                            </p>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-xs font-semibold text-slate-400">
                        No stock adjustment detail lines found for this document.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            ) : (
              /* ==================== DEFAULT SALES / CRM TABLE ==================== */
              <Table className="table-fixed w-full min-w-[1200px]">
                <TableHeader className="bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="py-3.5 w-12 text-center text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      #
                    </TableHead>
                    <TableHead className="py-3.5 w-36 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Code / Article
                    </TableHead>
                    <TableHead className="py-3.5 w-52 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Product Name
                    </TableHead>
                    <TableHead className="py-3.5 min-w-[220px] text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Description & Specifications
                    </TableHead>
                    <TableHead className="py-3.5 w-24 text-xs font-extrabold text-slate-700 dark:text-slate-300 text-right">
                      Quantity
                    </TableHead>
                    <TableHead className="py-3.5 w-20 text-xs font-extrabold text-slate-700 dark:text-slate-300 text-center">
                      UOM
                    </TableHead>
                    <TableHead className="py-3.5 w-28 text-xs font-extrabold text-slate-700 dark:text-slate-300 text-right">
                      Unit Price
                    </TableHead>
                    <TableHead className="py-3.5 w-24 text-xs font-extrabold text-slate-700 dark:text-slate-300 text-right">
                      Discount
                    </TableHead>
                    <TableHead className="py-3.5 w-32 text-xs font-extrabold text-slate-700 dark:text-slate-300 text-right">
                      Total Amount
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 dark:divide-slate-850">
                  {items.length > 0 ? (
                    items.map((row: any, idx: number) => (
                      <TableRow key={row.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/50 transition-colors">
                        {/* S.No */}
                        <TableCell className="py-4 text-center text-xs font-bold text-slate-400 align-top">
                          {idx + 1}
                        </TableCell>

                        {/* Product Code */}
                        <TableCell className="py-4 align-top whitespace-nowrap">
                          <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900/60 shadow-2xs">
                            {row.product_code || row.article_no || '—'}
                          </span>
                          {row.article_no && row.product_code && row.article_no !== row.product_code && (
                            <span className="block text-[10px] text-slate-400 font-mono mt-1 font-semibold">
                              Art: {row.article_no}
                            </span>
                          )}
                        </TableCell>

                        {/* Product Name */}
                        <TableCell className="py-4 align-top whitespace-normal break-words min-w-[240px] max-w-[320px]">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug whitespace-normal break-words">
                            {row.product_name || 'Standard Item'}
                          </p>
                        </TableCell>

                        {/* Description & Specifications */}
                        <TableCell className="py-4 align-top pr-4 whitespace-normal break-words min-w-[320px]">
                          {row.description ? (
                            <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800/80 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 font-medium break-words whitespace-normal shadow-2xs">
                              {row.description}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">—</span>
                          )}
                        </TableCell>

                        {/* Quantity */}
                        <TableCell className="py-4 text-right align-top whitespace-nowrap">
                          <span className="inline-block font-mono text-xs font-black text-slate-900 dark:text-white px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 shadow-2xs">
                            {Number(row.quantity || 0).toLocaleString()}
                          </span>
                        </TableCell>

                        {/* UOM */}
                        <TableCell className="py-4 text-center align-top whitespace-nowrap">
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs">
                            {row.uom || 'Pcs'}
                          </span>
                        </TableCell>

                        {/* Unit Price */}
                        <TableCell className="py-4 text-right align-top whitespace-nowrap font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {currencySymbol} {Number(row.unit_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>

                        {/* Discount */}
                        <TableCell className="py-4 text-right align-top whitespace-nowrap font-mono text-xs text-slate-600 dark:text-slate-400">
                          {Number(row.discount || 0) > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
                              {Number(row.discount)}%
                            </span>
                          ) : (
                            '0%'
                          )}
                        </TableCell>

                        {/* Total Amount */}
                        <TableCell className="py-4 text-right align-top whitespace-nowrap font-mono text-xs font-black text-slate-900 dark:text-white">
                          {currencySymbol} {Number(row.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={9} className="py-12 text-center text-xs font-semibold text-slate-400">
                        No line items recorded for this document.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
                {items.length > 0 && (
                  <TableFooter className="bg-slate-50/80 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 font-bold">
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={4} className="py-3.5 text-right text-xs uppercase tracking-wider font-extrabold text-slate-600 dark:text-slate-400">
                        Total
                      </TableCell>
                      <TableCell className="py-3.5 text-right font-mono text-xs font-black text-slate-900 dark:text-white">
                        {Number(calculatedTotalQuantity).toLocaleString()}
                      </TableCell>
                      <TableCell className="py-3.5 text-center text-xs text-slate-400">
                        —
                      </TableCell>
                      <TableCell className="py-3.5 text-right text-xs text-slate-400">
                        —
                      </TableCell>
                      <TableCell className="py-3.5 text-right text-xs text-slate-400">
                        —
                      </TableCell>
                      <TableCell className="py-3.5 text-right font-mono text-xs font-black text-emerald-600 dark:text-emerald-400">
                        {currencySymbol} {Number(calculatedTotalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <Button
            variant="outline"
            onClick={handleBackToForm}
            className="rounded-full px-5 text-xs font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Approval
          </Button>

          <Button
            onClick={handleBackToForm}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-full px-6 py-2.5 text-xs font-bold shadow-md cursor-pointer transition-all flex items-center gap-2"
          >
            Review & Action Document
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
