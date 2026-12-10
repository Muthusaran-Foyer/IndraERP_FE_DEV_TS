import React, { useState, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import {
  Download,
  Printer,
  ArrowLeft,
  Edit,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  FileText,
  User,
  Tag,
  ChevronRight,
  X,
  Package,
  Scale,
  DollarSign,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  FileSpreadsheet,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { downloadElementAsImage } from '@/utils/exportAsImage';
import { useQuery } from '@tanstack/react-query';
import { yepService } from '@/services/store/yepService';
import { cn } from '@/lib/utils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { StatusStamp, resolveApprovalStatus } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function YepOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'VALUATION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  const { data: yepData, isLoading, error } = useQuery({
    queryKey: ['yepDetailOverview', id],
    queryFn: async () => {
      if (!id) return null;
      return await yepService.getById(id);
    },
    enabled: !!id,
  });

  const rawYep = useMemo(() => {
    if (!yepData) return null;
    const d = yepData?.data !== undefined ? yepData.data : yepData;
    if (Array.isArray(d)) return d[0] || null;
    if (Array.isArray(d?.results)) return d.results[0] || null;
    return d;
  }, [yepData]);

  const formatDate = (dateVal: any) => {
    if (!dateVal) return '-';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? String(dateVal) : d.toLocaleDateString('en-GB').replace(/\//g, '-');
  };

  const parseNumber = (val: any): number => {
    if (val === null || val === undefined) return 0;
    const n = typeof val === 'number' ? val : parseFloat(val);
    return isNaN(n) ? 0 : n;
  };

  const formatCurrency = (val: any) => {
    return parseNumber(val).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatQty = (val: any) => {
    return parseNumber(val).toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  };

  const yepCode = rawYep?.yep_code || rawYep?.code || (id ? `YEP-${id}` : '-');
  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(rawYep, [rawYep?.yep_code, rawYep?.code], id) || id,
    [rawYep, id]
  );

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'yep', rawYep);
  const fiscalYear = rawYep?.fiscal_year || '-';
  const closingDate = formatDate(rawYep?.audit_closing_date);
  const storeLocation = rawYep?.store_name || (rawYep?.store_id ? `Store #${rawYep.store_id}` : '-');
  const preparedBy = rawYep?.prepared_by_auditor || rawYep?.auditor_username || rawYep?.created_by_username || '-';
  const approvedBy = rawYep?.approved_by_username || '-';
  const createdBy = rawYep?.created_by_username || '-';
  const auditStatus = rawYep?.audit_status || 'Closed';
  const approvalStatus = resolveApprovalStatus(rawYep);
  const remarks = rawYep?.closing_remarks || '';

  const itemsList: any[] = useMemo(() => {
    return rawYep?.yep_details || rawYep?.items || rawYep?.details || [];
  }, [rawYep]);

  // Financial & Metric Calculations
  const totalItemsCount = rawYep?.total_items ?? itemsList.length;
  const totalOpeningQty = parseNumber(rawYep?.total_opening_stock_qty ?? itemsList.reduce((s, i) => s + parseNumber(i.opening_stock_qty), 0));
  const totalOpeningVal = parseNumber(rawYep?.total_opening_stock_value ?? itemsList.reduce((s, i) => s + parseNumber(i.opening_stock_value), 0));
  const totalAdjQty = parseNumber(rawYep?.total_adjustment_qty ?? itemsList.reduce((s, i) => s + parseNumber(i.net_adjustment_qty), 0));
  const totalDebitNoteQty = parseNumber(rawYep?.total_debit_note_qty ?? itemsList.reduce((s, i) => s + parseNumber(i.debit_note_qty), 0));
  const totalDebitNoteVal = parseNumber(rawYep?.total_debit_note_value ?? itemsList.reduce((s, i) => s + parseNumber(i.debit_note_value), 0));
  const totalClosingQty = parseNumber(rawYep?.total_closing_stock_qty ?? itemsList.reduce((s, i) => s + parseNumber(i.physical_closing_stock ?? i.calculated_closing_stock), 0));
  const totalClosingVal = parseNumber(rawYep?.total_closing_stock_value ?? itemsList.reduce((s, i) => s + (parseNumber(i.physical_closing_stock) * parseNumber(i.unit_cost)), 0));
  const totalVarianceQty = parseNumber(rawYep?.total_variance_qty ?? itemsList.reduce((s, i) => s + parseNumber(i.variance_qty), 0));
  const totalVarianceVal = parseNumber(rawYep?.total_variance_value ?? itemsList.reduce((s, i) => s + parseNumber(i.variance_value), 0));

  const handleDownloadPng = async () => {
    toast.loading('Exporting YEP PNG Image...');
    const ok = await downloadElementAsImage('yep-overview-sheet', `${yepCode}_Overview`, 'png');
    toast.dismiss();
    if (ok) {
      toast.success('YEP PNG Image downloaded!');
    }
  };

  const handleDownloadJpg = async () => {
    toast.loading('Exporting YEP JPG Image...');
    const ok = await downloadElementAsImage('yep-overview-sheet', `${yepCode}_Overview`, 'jpeg');
    toast.dismiss();
    if (ok) {
      toast.success('YEP JPG Image downloaded!');
    }
  };

  if (isLoading && !rawYep) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading YEP record details...</p>
      </div>
    );
  }

  if (!rawYep && !isLoading) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">YEP Record #{id} not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/yep')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to YEP List
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Breadcrumb Navigation & Top Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store/yep" className="dark:text-slate-400">Year End Processing (YEP)</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-bold text-slate-900 dark:text-white font-mono">
                {yepCode}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex items-center gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/store/yep/edit/${id || rawYep?.id}`)}
            className="text-xs font-semibold gap-1.5 shadow-sm active:scale-95 text-slate-700 dark:text-slate-200"
          >
            <Edit className="w-4 h-4 text-blue-600" />
            <span>Edit YEP</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadPng}
            className="text-xs font-semibold gap-1.5 shadow-sm active:scale-95 text-emerald-700 dark:text-emerald-400"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs font-semibold gap-1.5 shadow-sm active:scale-95"
          >
            <Printer className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <span>Print</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/store/yep')}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to list
          </Button>
        </div>
      </div>

      {/* Main Container Card (Following Store Enquiry Overview Page pattern) */}
      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        {/* Hero Header Banner */}
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/50 via-transparent to-slate-50/20 dark:from-slate-900/40">
          <button
            onClick={() => navigate('/store/yep')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm print:hidden"
            title="Back to list"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-wider font-bold px-2.5 py-0.5 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 rounded border border-blue-200/60">
                  Fiscal Year: {fiscalYear}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Audit Closing Date: <b className="text-slate-700 dark:text-slate-200 font-mono">{closingDate}</b>
                </span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3 font-mono">
                <Building2 className="h-7 w-7 text-blue-600" />
                {yepCode}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>Warehouse: <b className="text-slate-800 dark:text-slate-200">{storeLocation}</b></span>
                <span>•</span>
                <span>Auditor: <b className="text-slate-800 dark:text-slate-200">{preparedBy}</b></span>
                {approvedBy !== '-' && (
                  <>
                    <span>•</span>
                    <span>Approved By: <b className="text-emerald-700 dark:text-emerald-400">{approvedBy}</b></span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Badge
                variant="outline"
                className={cn(
                  "px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-lg border",
                  auditStatus.toLowerCase() === 'closed'
                    ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300"
                    : auditStatus.toLowerCase() === 'verified'
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
                )}
              >
                Audit: {auditStatus}
              </Badge>

              <StatusStamp status={approvalStatus} size="sm" />
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex gap-6 mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6">
            {(['OVERVIEW', 'VALUATION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
              const labels: Record<string, string> = {
                OVERVIEW: 'Audit Overview & Items',
                VALUATION: 'Valuation & Reconciliation',
                HISTORY: 'Audit Log',
                APPROVAL_STATUS: 'APPROVAL STATUS',
              };
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "pb-2 text-sm font-bold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
                    isActive ? "text-primary border-b-2 border-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  )}
                  style={isActive ? { color: primaryColor, borderColor: primaryColor } : {}}
                >
                  {labels[tab]}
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
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'OVERVIEW' && (
                <div className="space-y-8">
                  {/* Top 4 Metric KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-left">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Opening Stock</span>
                        <Package className="h-4 w-4 text-blue-500" />
                      </div>
                      <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                        {formatQty(totalOpeningQty)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Valuation: <b className="text-slate-700 dark:text-slate-300">€{formatCurrency(totalOpeningVal)}</b>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-left">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Net Adjustments</span>
                        <Scale className="h-4 w-4 text-amber-500" />
                      </div>
                      <div className={cn("text-2xl font-black font-mono", totalAdjQty < 0 ? "text-rose-600" : "text-emerald-600")}>
                        {totalAdjQty > 0 ? `+${formatQty(totalAdjQty)}` : formatQty(totalAdjQty)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        DN Value: <b className="text-slate-700 dark:text-slate-300">€{formatCurrency(totalDebitNoteVal)}</b>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-left">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Closing Stock</span>
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      </div>
                      <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                        {formatQty(totalClosingQty)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Valuation: <b className="text-emerald-700 dark:text-emerald-400">€{formatCurrency(totalClosingVal)}</b>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-left">
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Net Variance</span>
                        <DollarSign className="h-4 w-4 text-purple-500" />
                      </div>
                      <div className={cn("text-2xl font-black font-mono", totalVarianceVal < 0 ? "text-rose-600" : totalVarianceVal > 0 ? "text-emerald-600" : "text-slate-700")}>
                        {totalVarianceVal > 0 ? `+€${formatCurrency(totalVarianceVal)}` : `€${formatCurrency(totalVarianceVal)}`}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Variance Qty: <b className="text-slate-700 dark:text-slate-300">{formatQty(totalVarianceQty)}</b>
                      </div>
                    </div>
                  </div>

                  {/* Main Grid: Left Metadata & Checklist + Right Items Table */}
                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* Left Column: Metadata & Checklist (1 col) */}
                    <div className="lg:col-span-1 space-y-6">
                      {/* Document Details Card */}
                      <div className="bg-slate-50/60 dark:bg-slate-900/40 rounded-xl p-5 border border-slate-200/70 dark:border-slate-800 text-left space-y-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/60 dark:border-slate-800 pb-2">
                          Document Metadata
                        </h3>

                        <div className="space-y-3 text-xs">
                          <div>
                            <p className="text-slate-400 font-semibold">Document No</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono text-sm">{yepCode}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Store / Warehouse</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{storeLocation}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Fiscal Period</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{fiscalYear}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Closing Date</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono">{closingDate}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Prepared By Auditor</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{preparedBy}</p>
                          </div>

                          {approvedBy !== '-' && (
                            <div>
                              <p className="text-slate-400 font-semibold">Approved By</p>
                              <p className="font-bold text-slate-800 dark:text-slate-200">{approvedBy}</p>
                            </div>
                          )}

                          {createdBy !== '-' && (
                            <div>
                              <p className="text-slate-400 font-semibold">Created By</p>
                              <p className="font-bold text-slate-800 dark:text-slate-200">{createdBy}</p>
                            </div>
                          )}

                          {remarks && (
                            <div>
                              <p className="text-slate-400 font-semibold">Auditor Statement</p>
                              <p className="text-slate-700 dark:text-slate-300 italic bg-white dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800 mt-1">
                                "{remarks}"
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Process Verification Checklist */}
                      <div className="bg-slate-50/60 dark:bg-slate-900/40 rounded-xl p-5 border border-slate-200/70 dark:border-slate-800 text-left space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/60 dark:border-slate-800 pb-2 flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          Audit Milestones
                        </h3>

                        <div className="space-y-2 text-xs">
                          {[
                            { label: 'Stock Reconciled', val: rawYep?.is_stock_reconciled },
                            { label: 'Debit Notes Processed', val: rawYep?.is_debit_note_processed },
                            { label: 'Opening Stock Updated', val: rawYep?.is_opening_stock_updated },
                            { label: 'Fiscal Year Closed', val: rawYep?.is_year_closed },
                            { label: 'Audit Verified', val: rawYep?.is_audit_verified },
                            { label: 'Management Approved', val: rawYep?.is_approved },
                          ].map((m, idx) => (
                            <div key={idx} className="flex items-center justify-between p-1.5 rounded hover:bg-slate-100/60 dark:hover:bg-slate-800/40">
                              <span className="font-medium text-slate-600 dark:text-slate-300">{m.label}</span>
                              {m.val ? (
                                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] gap-1 font-bold">
                                  <CheckCircle2 className="h-3 w-3" /> YES
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-300 text-[10px] gap-1">
                                  <XCircle className="h-3 w-3" /> NO
                                </Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Reconciled Inventory Items Table (3 cols) */}
                    <div className="lg:col-span-3 space-y-6 text-left">
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <FileSpreadsheet className="h-4 w-4" style={{ color: primaryColor }} />
                            Reconciled Inventory Items ({itemsList.length})
                          </h4>
                          <span className="text-xs text-slate-400 font-semibold font-mono">
                            Total Items: {totalItemsCount}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader className="bg-slate-50/50 dark:bg-slate-900/50">
                              <TableRow className="text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:border-slate-800">
                                <TableHead className="w-12 text-center">#</TableHead>
                                <TableHead>Product / Article</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead className="text-center">UOM</TableHead>
                                <TableHead className="text-right">Opening Qty</TableHead>
                                <TableHead className="text-right">Inward</TableHead>
                                <TableHead className="text-right">Net Adj</TableHead>
                                <TableHead className="text-right">Debit Note</TableHead>
                                <TableHead className="text-right">Calc Closing</TableHead>
                                <TableHead className="text-right font-black">Phys Closing</TableHead>
                                <TableHead className="text-right">Variance</TableHead>
                                <TableHead className="text-right">Unit Cost (€)</TableHead>
                                <TableHead className="text-right">Closing Value (€)</TableHead>
                                <TableHead>Remarks</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {itemsList.map((item: any, idx: number) => {
                                const prodCode = item.product_code || item.article_no || `PRD-${item.product_id || idx + 1}`;
                                const prodName = item.product_name || item.name || '-';
                                const uom = item.uom_name || item.uom || 'PCS';
                                const openingQty = parseNumber(item.opening_stock_qty);
                                const inwardQty = parseNumber(item.goods_inward_qty);
                                const netAdj = parseNumber(item.net_adjustment_qty);
                                const debitNoteQty = parseNumber(item.debit_note_qty);
                                const calcClosing = parseNumber(item.calculated_closing_stock);
                                const physClosing = parseNumber(item.physical_closing_stock);
                                const varianceQty = parseNumber(item.variance_qty);
                                const unitCost = parseNumber(item.unit_cost);
                                const lineClosingValue = physClosing * unitCost;
                                const itemRemarks = item.remarks || '-';

                                return (
                                  <TableRow key={item.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/30 text-xs dark:border-slate-800">
                                    <TableCell className="text-center font-bold text-slate-400 font-mono">{idx + 1}</TableCell>
                                    <TableCell className="font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap">
                                      {prodCode}
                                      {item.article_no && item.article_no !== prodCode && (
                                        <span className="block text-[10px] text-slate-400 font-normal">{item.article_no}</span>
                                      )}
                                    </TableCell>
                                    <TableCell className="font-medium text-slate-700 dark:text-slate-300 min-w-[140px]">{prodName}</TableCell>
                                    <TableCell className="text-center font-bold text-slate-500 font-mono text-[11px]">{uom}</TableCell>
                                    <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">{formatQty(openingQty)}</TableCell>
                                    <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">{formatQty(inwardQty)}</TableCell>
                                    <TableCell className={cn("text-right font-mono font-bold", netAdj < 0 ? "text-rose-600" : netAdj > 0 ? "text-emerald-600" : "text-slate-500")}>
                                      {netAdj > 0 ? `+${formatQty(netAdj)}` : formatQty(netAdj)}
                                    </TableCell>
                                    <TableCell className={cn("text-right font-mono font-bold", debitNoteQty < 0 ? "text-rose-600" : "text-slate-500")}>
                                      {formatQty(debitNoteQty)}
                                    </TableCell>
                                    <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">{formatQty(calcClosing)}</TableCell>
                                    <TableCell className="text-right font-mono font-black text-slate-900 dark:text-white bg-slate-50/50 dark:bg-slate-900/30">
                                      {formatQty(physClosing)}
                                    </TableCell>
                                    <TableCell className={cn("text-right font-mono font-bold", varianceQty < 0 ? "text-rose-600" : varianceQty > 0 ? "text-emerald-600" : "text-slate-500")}>
                                      {varianceQty > 0 ? `+${formatQty(varianceQty)}` : formatQty(varianceQty)}
                                    </TableCell>
                                    <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">€{formatCurrency(unitCost)}</TableCell>
                                    <TableCell className="text-right font-mono font-bold text-slate-800 dark:text-slate-200">€{formatCurrency(lineClosingValue)}</TableCell>
                                    <TableCell className="text-slate-500 text-[11px] max-w-[160px] truncate" title={itemRemarks}>
                                      {itemRemarks}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}

                              {itemsList.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={14} className="text-center text-xs text-slate-400 py-8 italic">
                                    No YEP audit details found for this record.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                            {itemsList.length > 0 && (
                              <tfoot>
                                <TableRow className="bg-slate-100/80 dark:bg-slate-900/80 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200">
                                  <TableCell colSpan={4} className="text-right uppercase tracking-wider font-extrabold">
                                    Total Summary:
                                  </TableCell>
                                  <TableCell className="text-right font-mono">{formatQty(totalOpeningQty)}</TableCell>
                                  <TableCell className="text-right font-mono">
                                    {formatQty(itemsList.reduce((s, i) => s + parseNumber(i.goods_inward_qty), 0))}
                                  </TableCell>
                                  <TableCell className={cn("text-right font-mono", totalAdjQty < 0 ? "text-rose-600" : "text-emerald-600")}>
                                    {totalAdjQty > 0 ? `+${formatQty(totalAdjQty)}` : formatQty(totalAdjQty)}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-rose-600">
                                    {formatQty(totalDebitNoteQty)}
                                  </TableCell>
                                  <TableCell className="text-right font-mono">
                                    {formatQty(itemsList.reduce((s, i) => s + parseNumber(i.calculated_closing_stock), 0))}
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-black text-slate-900 dark:text-white">
                                    {formatQty(totalClosingQty)}
                                  </TableCell>
                                  <TableCell className={cn("text-right font-mono", totalVarianceQty < 0 ? "text-rose-600" : totalVarianceQty > 0 ? "text-emerald-600" : "")}>
                                    {totalVarianceQty > 0 ? `+${formatQty(totalVarianceQty)}` : formatQty(totalVarianceQty)}
                                  </TableCell>
                                  <TableCell className="text-right"></TableCell>
                                  <TableCell className="text-right font-mono font-black text-emerald-700 dark:text-emerald-400">
                                    €{formatCurrency(totalClosingVal)}
                                  </TableCell>
                                  <TableCell></TableCell>
                                </TableRow>
                              </tfoot>
                            )}
                          </Table>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'VALUATION' && (
                <div className="py-4 space-y-6 max-w-5xl mx-auto text-left">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Scale className="h-5 w-5 text-blue-600" />
                    Annual Stock Valuation & Financial Impact Analysis
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="p-6 border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                      <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b pb-2">
                        Inventory Balance Reconciliation
                      </h4>
                      <div className="space-y-3 text-xs">
                        <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-slate-800">
                          <span className="text-slate-500 font-semibold">Total Opening Stock Value:</span>
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">€{formatCurrency(totalOpeningVal)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-slate-800">
                          <span className="text-slate-500 font-semibold">Total Debit Notes Processed:</span>
                          <span className="font-mono font-bold text-rose-600">€{formatCurrency(totalDebitNoteVal)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-slate-800">
                          <span className="text-slate-500 font-semibold">Physical Closing Inventory Valuation:</span>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">€{formatCurrency(totalClosingVal)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-slate-800">
                          <span className="text-slate-500 font-semibold">Net Variance Impact:</span>
                          <span className={cn("font-mono font-bold", totalVarianceVal < 0 ? "text-rose-600" : "text-emerald-600")}>
                            {totalVarianceVal > 0 ? `+€${formatCurrency(totalVarianceVal)}` : `€${formatCurrency(totalVarianceVal)}`}
                          </span>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-6 border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                      <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b pb-2">
                        Audit Governance Sign-Off
                      </h4>
                      <div className="space-y-3 text-xs">
                        <div>
                          <p className="text-slate-400 font-semibold">Prepared By Auditor:</p>
                          <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{preparedBy}</p>
                        </div>
                        <div>
                          <p className="text-slate-400 font-semibold">Approved By Manager:</p>
                          <p className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">{approvedBy}</p>
                        </div>
                        <div>
                          <p className="text-slate-400 font-semibold">Closing Remarks & Instructions:</p>
                          <p className="text-slate-600 dark:text-slate-300 italic bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 mt-1">
                            {remarks || 'Reconciled from Approved Stock Adjustment & Debit Notes.'}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6 text-left">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblyepstore"
                    objectId={yepCode || String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="yep"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['yepDetailOverview', id]]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      {/* Printable / Downloadable Certificate Sheet (Retained for PNG/JPG download & print dialog) */}
      <div
        id="yep-overview-sheet"
        className="bg-white text-slate-900 p-8 rounded-2xl border border-slate-300 shadow-md font-sans space-y-6 max-w-[1200px] mx-auto print:block hidden"
      >
        <div className="flex flex-col sm:flex-row items-start justify-between border-b border-slate-300 pb-6 gap-4 text-left">
          <div>
            <div className="flex items-center gap-2 text-blue-700 font-bold text-xl tracking-tight">
              <Building2 className="w-6 h-6" />
              <span>INDRA STORE CLOSING & RECONCILIATION</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-2">
              YEAR END PROCESSING (YEP) CERTIFICATE
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Annual Warehouse Closing, Inventory Variance & Valuation Summary
            </p>
          </div>

          <div className="text-right text-xs space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="font-bold text-slate-800 text-sm font-mono">{yepCode}</div>
            <div><b>Fiscal Year:</b> {fiscalYear}</div>
            <div><b>Closing Date:</b> {closingDate}</div>
            <div><b>Audit Status:</b> <span className="font-bold text-emerald-700 uppercase">{auditStatus}</span></div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200 text-left">
          <div>
            <span className="text-slate-500 block font-semibold">Store Warehouse:</span>
            <span className="font-bold text-slate-800">{storeLocation}</span>
          </div>
          <div>
            <span className="text-slate-500 block font-semibold">Prepared Auditor:</span>
            <span className="font-bold text-slate-800">{preparedBy}</span>
          </div>
          <div>
            <span className="text-slate-500 block font-semibold">Opening Valuation:</span>
            <span className="font-bold text-slate-800">€{formatCurrency(totalOpeningVal)}</span>
          </div>
          <div>
            <span className="text-slate-500 block font-semibold">Physical Closing Valuation:</span>
            <span className="font-bold text-emerald-700">€{formatCurrency(totalClosingVal)}</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-300 rounded-lg">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                <th className="p-2.5 text-center w-12">#</th>
                <th className="p-2.5">Product Code</th>
                <th className="p-2.5">Description</th>
                <th className="p-2.5 text-center">UOM</th>
                <th className="p-2.5 text-right">System Qty</th>
                <th className="p-2.5 text-right">Physical Qty</th>
                <th className="p-2.5 text-right">Variance</th>
                <th className="p-2.5 text-right">Unit Price (€)</th>
                <th className="p-2.5 text-right">Closing Value (€)</th>
                <th className="p-2.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {itemsList.map((item: any, idx: number) => {
                const code = item.product_code || item.article_no || `PRD-${idx + 1}`;
                const name = item.product_name || item.name || '-';
                const uom = item.uom_name || item.uom || 'PCS';
                const systemQty = parseNumber(item.calculated_closing_stock);
                const physicalQty = parseNumber(item.physical_closing_stock);
                const variance = parseNumber(item.variance_qty);
                const price = parseNumber(item.unit_cost);
                const lineVal = physicalQty * price;
                const reason = item.remarks || '-';
                return (
                  <tr key={item.id || idx}>
                    <td className="p-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="p-2.5 font-mono font-semibold">{String(code)}</td>
                    <td className="p-2.5 font-medium">{String(name)}</td>
                    <td className="p-2.5 text-center">{String(uom)}</td>
                    <td className="p-2.5 text-right font-mono">{formatQty(systemQty)}</td>
                    <td className="p-2.5 text-right font-mono font-bold">{formatQty(physicalQty)}</td>
                    <td className={cn("p-2.5 text-right font-mono font-bold", variance < 0 ? "text-red-600" : "text-emerald-600")}>
                      {variance > 0 ? `+${formatQty(variance)}` : formatQty(variance)}
                    </td>
                    <td className="p-2.5 text-right font-mono">€{formatCurrency(price)}</td>
                    <td className="p-2.5 text-right font-mono font-bold">€{formatCurrency(lineVal)}</td>
                    <td className="p-2.5 text-slate-600">{String(reason)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-200 text-left">
          <div>
            <span className="font-bold text-xs text-slate-700 block mb-1">Auditor Statement:</span>
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {remarks || 'Inventory audited and reconciled for fiscal year closing.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 p-3 rounded-lg flex flex-col justify-between h-24 bg-slate-50">
              <span className="text-slate-500 font-semibold">Store Auditor Sign-off</span>
              <div className="border-b border-dashed border-slate-400 pb-1 text-center font-serif text-slate-700 font-bold">
                {preparedBy}
              </div>
            </div>

            <div className="border border-slate-200 p-3 rounded-lg flex flex-col justify-between h-24 bg-slate-50">
              <span className="text-slate-500 font-semibold">Management Approval</span>
              <div className="border-b border-dashed border-slate-400 pb-1 text-center text-emerald-700 font-bold uppercase tracking-wider text-[10px]">
                {approvedBy !== '-' ? `✓ APPROVED BY ${approvedBy}` : '✓ AUDIT CERTIFIED'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
