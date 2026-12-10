import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { 
  ArrowLeft, 
  FileText, 
  User, 
  Calendar, 
  X, 
  Clock, 
  ShieldCheck, 
  CheckCircle2, 
  Printer, 
  Package, 
  Layers, 
  Zap, 
  Building2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStoreCreditNoteStore } from '@/store/useStoreCreditNoteStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, StatusStamp } from '@/utils/approvalStatusUtils';
import { apiClient } from '@/lib/api-client';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';

export default function StoreCreditNoteOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notes } = useStoreCreditNoteStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [isLoading, setIsLoading] = useState(false);
  const [fetchedData, setFetchedData] = useState<any>(null);

  // Fetch product catalog for resolving product names & codes when blank in detail payload
  const { data: dropdownsData } = useDropdownsQuery();
  const fullProducts = useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData]);

  const { data: fallbackProducts } = useQuery({
    queryKey: ['storeCreditNoteProductsDropdown'],
    queryFn: async () => {
      try {
        const res = await dropdownService.getProducts();
        return Array.isArray(res) ? res : res?.data || [];
      } catch {
        return [];
      }
    },
    enabled: fullProducts.length === 0,
    staleTime: 5 * 60 * 1000,
  });

  const allProducts = useMemo(() => {
    if (fullProducts.length > 0) return fullProducts;
    if (Array.isArray(fallbackProducts) && fallbackProducts.length > 0) return fallbackProducts;
    return [];
  }, [fullProducts, fallbackProducts]);

  useEffect(() => {
    async function fetchNoteDetails() {
      if (!id) return;
      setIsLoading(true);
      try {
        let response: any = null;
        try {
          response = await apiClient.get(`/api/storeapp/scnheaderstore/${id}/`);
        } catch {
          response = await apiClient.get('/api/storeapp/scnheaderstore/', { params: { id } });
        }

        const rawResults = response?.data?.data || response?.data || response?.results || response;
        const matchedData = Array.isArray(rawResults)
          ? (rawResults.find((it: any) => String(it.id) === String(id) || String(it.scn_code) === String(id)) || rawResults[0])
          : rawResults;

        if (matchedData) {
          setFetchedData(matchedData);
        }
      } catch (err) {
        console.warn("Could not fetch SCN details by ID:", err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchNoteDetails();
  }, [id]);

  const storeNote: any = notes.find(n => String(n.id) === String(id) || n.scnCode === id);
  const loadedNote: any = fetchedData || storeNote?.rawItem || storeNote;
  const note: any = loadedNote || {};

  const codeDisplay = note.scn_code || note.scnCode || note.code || (note.id ? `STR${String(note.id).padStart(6, '0')}` : `SCN-${id || '2026-001'}`);
  const autogenCode = resolveDocumentTransactionCode(loadedNote, [note.scn_code, note.scnCode, note.code], id) || id;

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'scn', loadedNote);

  const dateVal = note.scn_date || note.scnDate || note.created_at || note.created_date;
  const dateDisplay = dateVal ? new Date(dateVal).toLocaleDateString('en-GB') : '-';

  // Store Location details mapping
  const storeRef = note.store_id || note.d_store_id;
  const storeObj = storeRef && typeof storeRef === 'object' ? storeRef : null;
  const storeDisplay = storeObj 
    ? (storeObj.sm_name || storeObj.name || storeObj.store_name || `Store #${storeObj.id || '-'}`)
    : (note.store_name || note.storeName || (storeRef ? `Store #${storeRef}` : '-'));

  const storeCodeDisplay = storeObj
    ? (storeObj.sm_code || storeObj.code || '-')
    : (note.store_code || note.storeCode || '-');

  // Stock Adjustment details mapping
  const stockAdjObj = note.stock_adjustment_id && typeof note.stock_adjustment_id === 'object' ? note.stock_adjustment_id : null;
  const rawAdjNo =
    note.adjustment_no ??
    stockAdjObj?.adjustment_no ??
    note.stock_adjustment_no ??
    note.adj_no ??
    stockAdjObj?.adj_no ??
    null;

  let stockAdjustmentId = '-';
  if (rawAdjNo !== null && rawAdjNo !== undefined && rawAdjNo !== '') {
    stockAdjustmentId = String(rawAdjNo);
  } else if (stockAdjObj?.id) {
    stockAdjustmentId = `#${stockAdjObj.id}`;
  } else if (note.stock_adjustment_id && typeof note.stock_adjustment_id !== 'object') {
    stockAdjustmentId = `#${note.stock_adjustment_id}`;
  }
  const stockAdjustmentStatus = stockAdjObj?.status || 'Approved';

  const statusDisplay = resolveApprovalStatus(note) || note.approvalstatus || 'APPROVED';
  
  const createdByDisplay = typeof note.created_by === 'object' 
    ? (note.created_by?.username || note.created_by?.first_name || note.created_by?.display_name || '-')
    : (note.created_by_name || (note.created_by ? `User #${note.created_by}` : '-'));

  const createdAtDisplay = note.created_at ? new Date(note.created_at).toLocaleDateString('en-GB') : '-';

  const approvedByDisplay = typeof note.approved_by === 'object'
    ? (note.approved_by?.username || note.approved_by?.first_name || note.approved_by?.display_name || '-')
    : (note.approved_by ? `User #${note.approved_by}` : '-');

  const approvalDateDisplay = note.approval_date ? new Date(note.approval_date).toLocaleDateString('en-GB') : '-';

  const remarksDisplay = note.remarks || note.d_remarks || note.reason || '-';
  
  const totalIncreaseQty = parseFloat(note.total_increase_qty || note.increase_qty || 0);
  const totalDecreaseQty = parseFloat(note.total_decrease_qty || note.decrease_qty || 0);

  const rawItems = Array.isArray(note.TblScnheaderinTblScndetailsStore) && note.TblScnheaderinTblScndetailsStore.length > 0
    ? note.TblScnheaderinTblScndetailsStore
    : Array.isArray(note.scn_details) && note.scn_details.length > 0
      ? note.scn_details
      : Array.isArray(note.details) && note.details.length > 0
        ? note.details
        : Array.isArray(note.items)
          ? note.items
          : [];

  const totalItems = note.total_items ?? rawItems.length;

  const items = useMemo(() => {
    return rawItems.map((it: any, idx: number) => {
      const prodObj = (it.product_id && typeof it.product_id === 'object') ? it.product_id : null;
      const prodId = prodObj?.id ?? it.product_id;
      const matchedProd = allProducts.find((p: any) => String(p.id) === String(prodId));

      const pCode =
        (prodObj?.pm_product_code && prodObj.pm_product_code.trim()) ||
        (matchedProd?.p_code || matchedProd?.p_article_no || matchedProd?.code) ||
        (prodObj?.p_code || prodObj?.code) ||
        it.product_code ||
        it.code ||
        (prodId ? `PROD-${prodId}` : `PROD-${idx + 1}`);

      const pName =
        (prodObj?.pm_product_name && prodObj.pm_product_name.trim()) ||
        (matchedProd?.p_name || matchedProd?.name || matchedProd?.product_name || matchedProd?.p_description) ||
        (prodObj?.p_name || prodObj?.name) ||
        it.product_name ||
        it.name ||
        `Product #${prodId || idx + 1}`;

      const uom =
        matchedProd?.p_uom?.uom_name ||
        matchedProd?.p_uom?.name ||
        matchedProd?.uom ||
        prodObj?.p_uom?.uom_name ||
        prodObj?.uom ||
        it.uom ||
        '-';

      const curStock = Number(it.current_stock ?? it.currentStock ?? 0);
      const updStock = Number(it.updated_stock ?? it.updatedStock ?? 0);
      const diffQty = Number(it.difference_qty !== undefined && it.difference_qty !== null ? it.difference_qty : (updStock - curStock));
      const qty = it.quantity !== undefined && it.quantity !== null ? it.quantity : Math.abs(diffQty);
      const signVal = it.sign || (diffQty >= 0 ? '+' : '-');

      return {
        id: it.id || idx + 1,
        code: pCode,
        name: pName,
        uom,
        sign: signVal,
        quantity: qty,
        currentStock: curStock,
        updatedStock: updStock,
        differenceQty: diffQty,
        reason: it.reason || it.remarks || '-'
      };
    });
  }, [rawItems, allProducts]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-6 max-w-[1600px] mx-auto text-left"
    >
      {/* Standard ERP Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <Breadcrumb>
          <BreadcrumbList className="text-xs font-bold uppercase">
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store/credit-note" className="dark:text-slate-400">Store Credit Notes</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbPage className="dark:text-slate-200">{codeDisplay}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => window.print()}
            className="dark:border-slate-800 text-xs font-semibold gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => navigate('/store/credit-note')} 
            className="dark:border-slate-800 text-xs font-semibold gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Credit Notes
          </Button>
        </div>
      </div>

      {/* Overview Top Card Banner */}
      <Card className="overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-2xl">
        <div className="p-4 sm:p-6 md:p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/50 via-transparent to-slate-50/20 dark:from-slate-900/50">
          <button 
            onClick={() => navigate('/store/credit-note')}
            className="absolute top-3 right-3 sm:top-6 sm:right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 pr-0 md:pr-10">
            <div className="text-left space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-[10px] uppercase tracking-wider px-2.5 py-0.5 shrink-0">
                  Store Credit Note (SCN)
                </Badge>
                <span className="text-xs text-slate-400 font-mono shrink-0">Date: {dateDisplay}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {codeDisplay}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-slate-400" />
                Store Location: <span className="font-bold text-slate-900 dark:text-white">{storeDisplay}</span>
                <span className="text-xs text-slate-400 font-mono">({storeCodeDisplay})</span>
              </p>
            </div>

            <div className="flex items-center gap-6 mt-3 md:mt-0">
              <StatusStamp status={statusDisplay} size="md" />
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="flex items-center gap-3 sm:gap-6 mt-6 sm:mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-4 sm:pt-6 overflow-x-auto no-scrollbar scrollbar-none -mx-1 px-1 sm:mx-0 sm:px-0">
            {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "pb-2 text-xs sm:text-sm font-bold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap",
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

        {/* Tab Content Panels */}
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
                  {/* KPI Stat Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Items</span>
                        <span className="text-xl font-black text-slate-900 dark:text-white mt-1 block font-mono">{totalItems}</span>
                      </div>
                      <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-xl text-blue-600 dark:text-blue-400">
                        <Package className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Increase Qty</span>
                        <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1 block">+{totalIncreaseQty.toFixed(3)}</span>
                      </div>
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl text-emerald-600 dark:text-emerald-400">
                        <Zap className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Decrease Qty</span>
                        <span className="text-xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1 block">-{totalDecreaseQty.toFixed(3)}</span>
                      </div>
                      <div className="p-3 bg-rose-50 dark:bg-rose-900/30 rounded-xl text-rose-600 dark:text-rose-400">
                        <Zap className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Adjustment</span>
                        <span className="text-sm font-black text-slate-900 dark:text-white mt-1 block">{stockAdjustmentId}</span>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{stockAdjustmentStatus}</span>
                      </div>
                      <div className="p-3 bg-purple-50 dark:bg-purple-900/30 rounded-xl text-purple-600 dark:text-purple-400">
                        <Layers className="w-5 h-5" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Metadata Cards */}
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/70 dark:bg-slate-900/40 rounded-xl p-6 border border-slate-200 dark:border-slate-800 space-y-4 text-left shadow-sm">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-primary" style={{ color: primaryColor }} /> Credit Note Information
                        </h3>
                        <div className="space-y-3.5 text-xs">
                          <div className="flex items-center gap-3">
                            <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">Store Location</p>
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {storeDisplay} <span className="text-xs text-slate-400 font-mono">({storeCodeDisplay})</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">SCN Date</p>
                              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono">{dateDisplay}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Layers className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">Stock Adjustment</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <Badge variant="outline" className="text-xs font-mono font-bold bg-white dark:bg-slate-800">
                                  {stockAdjustmentId}
                                </Badge>
                                <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold">
                                  {stockAdjustmentStatus}
                                </Badge>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">Created By</p>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{createdByDisplay}</p>
                              {createdAtDisplay !== '-' && (
                                <p className="text-[11px] text-slate-400 font-mono">{createdAtDisplay}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <ShieldCheck className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">Approved By</p>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{approvedByDisplay}</p>
                              {approvalDateDisplay !== '-' && (
                                <p className="text-[11px] text-slate-400 font-mono">{approvalDateDisplay}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Package className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-slate-500 dark:text-slate-400 font-semibold">Total Line Items</p>
                              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono">{totalItems}</p>
                            </div>
                          </div>

                          {remarksDisplay !== '-' && (
                            <div className="flex items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-slate-500 dark:text-slate-400 font-semibold">Remarks</p>
                                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 break-words">{remarksDisplay}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Line Items Table */}
                    <div className="lg:col-span-2 space-y-6 text-left">
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                            <Layers className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Stock Credit Note Line Items ({items.length})
                          </h4>
                        </div>
                        <div className="overflow-x-auto w-full custom-scrollbar">
                          <Table className="min-w-[750px] w-full">
                            <TableHeader className="bg-slate-50/80 dark:bg-slate-900/80">
                              <TableRow className="dark:border-slate-800 text-[11px] uppercase tracking-wider">
                                <TableHead className="w-12 font-bold text-slate-700 dark:text-slate-300">#</TableHead>
                                <TableHead className="font-bold text-slate-700 dark:text-slate-300">Product Code</TableHead>
                                <TableHead className="font-bold text-slate-700 dark:text-slate-300">Product Name</TableHead>
                                <TableHead className="text-center font-bold text-slate-700 dark:text-slate-300">UOM</TableHead>
                                <TableHead className="text-center font-bold text-slate-700 dark:text-slate-300">Sign</TableHead>
                                <TableHead className="text-right font-bold text-slate-700 dark:text-slate-300">Adjustment Qty</TableHead>
                                <TableHead className="text-right font-bold text-slate-700 dark:text-slate-300">Current Stock</TableHead>
                                <TableHead className="text-right font-bold text-slate-700 dark:text-slate-300">Diff Qty</TableHead>
                                <TableHead className="text-right font-bold text-slate-700 dark:text-slate-300">Updated Stock</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {items.map((item: any, idx: number) => (
                                <TableRow key={item.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40 dark:border-slate-800 text-xs">
                                  <TableCell className="font-bold text-slate-400 font-mono">{idx + 1}</TableCell>
                                  <TableCell className="font-bold text-blue-600 dark:text-blue-400 font-mono">{item.code}</TableCell>
                                  <TableCell className="text-slate-900 dark:text-white font-medium">{item.name}</TableCell>
                                  <TableCell className="text-center font-bold font-mono text-slate-700 dark:text-slate-300">{item.uom}</TableCell>
                                  <TableCell className="text-center">
                                    <Badge
                                      className={`text-xs font-extrabold px-2 py-0.5 ${
                                        item.sign === '+'
                                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                      }`}
                                    >
                                      {item.sign}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-white">
                                    {item.quantity}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">
                                    {Number(item.currentStock || 0).toFixed(3)}
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-bold">
                                    <span className={Number(item.differenceQty || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                                      {Number(item.differenceQty || 0) >= 0 ? `+${Number(item.differenceQty || 0).toFixed(3)}` : Number(item.differenceQty || 0).toFixed(3)}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-white">
                                    {Number(item.updatedStock || 0).toFixed(3)}
                                  </TableCell>
                                </TableRow>
                              ))}
                              {items.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={9} className="text-center text-xs text-slate-400 py-6 italic">
                                    No line items recorded for this Credit Note.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        <div className="p-4 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300 gap-2">
                          <span>Total Items: {items.length}</span>
                          <div className="flex items-center gap-4">
                            <span className="text-emerald-600 dark:text-emerald-400 font-mono">Total Increase: +{totalIncreaseQty.toFixed(3)}</span>
                            <span className="text-rose-600 dark:text-rose-400 font-mono">Total Decrease: -{totalDecreaseQty.toFixed(3)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'TRANSACTION' && (
                <div className="py-8 max-w-4xl mx-auto text-left space-y-6">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">Store Credit Note Lifecycle</h3>
                  <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 space-y-8 pl-8">
                    {[
                      { step: 'Store Credit Note Created (SCN)', desc: 'Credit note transaction recorded in store system', status: 'completed', date: dateDisplay },
                      { step: 'Inventory Stock Adjusted', desc: 'Product quantities and stock levels adjusted across store location', status: 'completed', date: dateDisplay },
                      { step: 'Transaction Approved & Closed', desc: `Approved by ${approvedByDisplay !== '-' ? approvedByDisplay : 'System'} on ${approvalDateDisplay !== '-' ? approvalDateDisplay : dateDisplay}`, status: 'completed', date: approvalDateDisplay !== '-' ? approvalDateDisplay : dateDisplay },
                    ].map((phase, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-12 top-0.5 h-7 w-7 rounded-full border-2 bg-emerald-500 border-emerald-500 text-white flex items-center justify-center shadow-sm">
                          <CheckCircle2 className="h-4 w-4 text-white" />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{phase.step}</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{phase.desc}</p>
                          </div>
                          <span className="text-xs text-slate-400 font-mono">{phase.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6 text-left">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Scnheaderstore"
                    objectId={codeDisplay}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="scn"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </motion.div>
  );
}
