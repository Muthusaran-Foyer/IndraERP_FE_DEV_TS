import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  ChevronRight,
  History,
  Eye,
  MapPin,
  Loader2,
  AlertTriangle,
  Clock,
  CreditCard,
  Mail,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { dropdownService } from '@/services/dropdownService';
import { storePurchaseOrderService } from '@/services/store/storeServices';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StorePurchaseOrderOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'AMENDMENT' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedAmendment, setSelectedAmendment] = useState<any | null>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [uoms, setUoms] = useState<any[]>([]);

  const { data: amendHistoryRes, isLoading: isAmendLoading } = useQuery({
    queryKey: ['storePurchaseOrderAmendHistory', id],
    queryFn: async () => {
      if (!id) return null;
      return await storePurchaseOrderService.getAmendHistory(id);
    },
    enabled: !!id && activeTab === 'AMENDMENT',
  });

  const amendHistoryList = useMemo(() => {
    if (!amendHistoryRes) return [];
    const raw = amendHistoryRes?.data || amendHistoryRes?.results || (Array.isArray(amendHistoryRes) ? amendHistoryRes : []);
    return Array.isArray(raw) ? raw : [];
  }, [amendHistoryRes]);

  useEffect(() => {
    const unwrapList = (res: any) => {
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      return Array.isArray(list) ? list : [];
    };
    dropdownService.getProducts().then((res) => setProducts(unwrapList(res))).catch(console.error);
    dropdownService.getUomDropdown().then((res) => setUoms(unwrapList(res))).catch(console.error);
  }, []);

  const { data: rawOrderData, isLoading: isOrderLoading } = useQuery({
    queryKey: ['storePurchaseOrderDetail', id],
    queryFn: async () => {
      if (!id) return null;
      return await storePurchaseOrderService.getById(id);
    },
    enabled: !!id,
  });

  const { data: supplierList } = useQuery({
    queryKey: ['storePurchaseOrderSuppliers'],
    queryFn: () => dropdownService.getSuppliers().catch(() => [])
  });

  const rawOrder = useMemo(() => {
    if (!rawOrderData) return null;
    return Array.isArray(rawOrderData) ? rawOrderData[0] : (rawOrderData?.data || rawOrderData);
  }, [rawOrderData]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(rawOrder, [rawOrder?.po_code, rawOrder?.code], id) || id,
    [rawOrder, id]
  );

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storePurchaseOrderTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storePurchaseOrderService.getTransactionWorkflow(autogenCode, 'purchase-order');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'supplier_order', rawOrder);

  const order = useMemo(() => {
    if (!rawOrder) return null;

    let supplierName = '-';
    if (rawOrder.po_supplierkey) {
      if (typeof rawOrder.po_supplierkey === 'object') {
        supplierName = rawOrder.po_supplierkey.com_name || rawOrder.po_supplierkey.com_displayname || '-';
      } else if (supplierList) {
        const comps = Array.isArray(supplierList) ? supplierList : (supplierList.results || []);
        const comp = comps.find((c: any) => String(c.id) === String(rawOrder.po_supplierkey));
        if (comp) supplierName = comp.com_name || comp.com_displayname || '-';
      }
    }

    const items = rawOrder.PD_PIDinTblPurchaseorderdetailsStore || rawOrder.line_items || [];
    const calculatedTotal = items.reduce((sum: number, item: any) => {
      const qty = Number(item.pd_quantity || 0);
      const price = Number(item.pd_unit_price || 0);
      return sum + (Number(item.pd_total_amount) || (qty * price));
    }, 0);

    const totalAmount = Number(rawOrder.po_total_amount) || calculatedTotal;
    const statusStr = resolveApprovalStatus(rawOrder);

    return {
      id: String(rawOrder.id || id || ''),
      poCode: rawOrder.po_code || rawOrder.code || (rawOrder.id || id ? `PO${String(rawOrder.id || id).padStart(6, '0')}` : '-'),
      poDate: rawOrder.po_date || rawOrder.created_date || null,
      deliveryDate: rawOrder.po_delivery_date || null,
      scNo: rawOrder.po_sc_no || '-',
      scDate: rawOrder.po_sc_date || null,
      supplierName,
      paymentTerms: (typeof rawOrder.po_payment_terms === 'object' && rawOrder.po_payment_terms !== null)
        ? (rawOrder.po_payment_terms.pt_name || rawOrder.po_payment_terms.name || '-')
        : (rawOrder.po_payment_terms || '-'),
      totalAmount,
      shippingAddress: rawOrder.po_shipping_address || '-',
      supplierAddress: rawOrder.po_supplier_address || '-',
      specialInstruction: rawOrder.po_special_instruction || '-',
      termsAndConditions: rawOrder.po_termsand_conditions || '-',
      status: statusStr,
      items,
      raw: rawOrder
    };
  }, [rawOrder, supplierList, id]);

  const getProductInfo = (prodId: any) => {
    const targetId = typeof prodId === 'object' ? prodId?.id : prodId;
    const prod = Array.isArray(products)
      ? products.find(p => String(p.id) === String(targetId || ''))
      : undefined;
    return {
      p_code: prod?.p_article_no || prodId?.p_article_no || (targetId ? String(targetId) : '-'),
      p_description: prod?.p_description || prodId?.p_description || ''
    };
  };

  const getUomInfo = (uomId: any) => {
    const targetId = typeof uomId === 'object' ? uomId?.id : uomId;
    const uom = Array.isArray(uoms)
      ? uoms.find(u => String(u.id) === String(targetId || ''))
      : undefined;
    return uom?.uom_name || uomId?.uom_name || '-';
  };

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  if (isOrderLoading && !order) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading store purchase order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Store Purchase Order not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/purchase-order')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Store Purchase Orders
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/purchase-order')}>Store Purchase Orders</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{order.poCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/purchase-order')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/purchase-order')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Store Purchase Order
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  {order.poDate ? `Created on ${new Date(order.poDate).toLocaleDateString('en-GB')}` : ''}
                </span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {order.poCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Supplier: <span className="font-semibold text-slate-700 dark:text-slate-350">{order.supplierName}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {Boolean(rawOrder?.is_fully_shipped) && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                  Fully Shipped &bull; Locked
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEmailModalOpen(true)}
                className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
              >
                <Mail className="h-4 w-4" /> Send Email
              </Button>
              <StatusStamp status={order.status} size="md" />
            </div>
          </div>

          <div className="flex gap-6 mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6">
            {(['OVERVIEW', 'TRANSACTION', 'AMENDMENT', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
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
                  <div className="lg:col-span-1 space-y-6 text-left">
                    <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Order Metadata</h3>
                      <div className="space-y-4">
                        <div className="flex items-start gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{order.supplierName}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">PO Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {order.poDate ? new Date(order.poDate).toLocaleDateString('en-GB') : '-'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Delivery Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {order.deliveryDate ? new Date(order.deliveryDate).toLocaleDateString('en-GB') : '-'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <CreditCard className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Payment Terms</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-snug">{order.paymentTerms || '-'}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">SC No / Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {order.scNo} {order.scDate ? `(${new Date(order.scDate).toLocaleDateString('en-GB')})` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Shipping Address</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-snug">{order.shippingAddress}</p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3">
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Address</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-snug">{order.supplierAddress}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Purchase Order Items
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          Total Amount: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>${order.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </span>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Quantity</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Unit Price</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {order.items.map((item: any) => {
                            const prodInfo = getProductInfo(item.pd_product_id);
                            const isProdObj = typeof item.pd_product_id === 'object' && item.pd_product_id !== null;
                            const uomName = isProdObj && item.pd_product_id.p_uom?.uom_name ? item.pd_product_id.p_uom.uom_name : (item.pd_uom?.uom_name || getUomInfo(item.pd_uom) || '-');
                            const artNo = item.pd_article_no || (isProdObj ? (item.pd_product_id.p_article_no || item.pd_product_id.p_code) : prodInfo.p_code) || '-';
                            const desc = (isProdObj ? (item.pd_product_id.p_name || item.pd_product_id.p_description) : null) || item.supplier_des || item.design_detail || prodInfo.p_description || '-';
                            const qty = Number(item.pd_quantity || 0);
                            const unitPrice = Number(item.pd_unit_price || 0);
                            const lineTotal = Number(item.pd_total_amount) || (qty * unitPrice);

                            return (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{artNo}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{desc}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{qty.toLocaleString()} {uomName}</TableCell>
                                <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs font-mono">${unitPrice.toFixed(2)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs font-mono">${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                              </TableRow>
                            );
                          })}
                          {order.items.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>

                    {(order.specialInstruction !== '-' || order.termsAndConditions !== '-') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Special Instructions</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                            {order.specialInstruction}
                          </p>
                        </div>

                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Terms & Conditions</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                            {order.termsAndConditions}
                          </p>
                        </div>
                      </div>
                    )}

                    <EntityAttachments
                      entityType="store_supplier_po"
                      entityId={order?.id || id}
                      readOnly
                      title="Supplier PO Attachments"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'TRANSACTION' && (
                <div className="py-8 max-w-4xl mx-auto text-left">
                  <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Store Workflow Lifecycle</h3>
                  <StoreTransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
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
                          Complete audit record of changes, quantities, pricing, and reasons between store purchase order edits.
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
                        No previous amendments or revisions have been recorded for this store purchase order yet.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {amendHistoryList.map((item: any, idx: number) => {
                        const lines = item.lines || item.PD_PIDinTblPurchaseorderdetailsStore || [];
                        const suppName = item.po_supplierkey?.com_displayname || item.po_supplierkey?.com_name || order.supplierName;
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
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_code || order.poCode || ''}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Supplier</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{suppName}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Payment Terms</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_payment_terms?.pt_name || item.po_payment_terms?.name || 'Standard'}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">PO Date / Delivery</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.po_date || order.poDate || ''} {item.po_delivery_date ? `| ${item.po_delivery_date}` : ''}</span>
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
                <div className="py-2 w-full space-y-6 text-left">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblpurchaseorderheaderstore"
                    objectId={order?.id ? String(order.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="supplier_order"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storePurchaseOrderDetail', id], ['storePurchaseOrders']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      {/* Amendment Preview Modal */}
      {selectedAmendment && (() => {
        const lines = selectedAmendment.lines || selectedAmendment.PD_PIDinTblPurchaseorderdetailsStore || [];
        const totalQty = lines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity || l.pd_quantity) || 0), 0);
        const totalVal = lines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity || l.pd_quantity) || 0) * (parseFloat(l.price || l.pd_unit_price) || 0)), 0);

        const suppName = selectedAmendment.po_supplierkey?.com_displayname || selectedAmendment.po_supplierkey?.com_name || order.supplierName;

        return (
          <Dialog open={!!selectedAmendment} onOpenChange={(o) => !o && setSelectedAmendment(null)}>
            <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-6 sm:p-8">
              <DialogHeader className="mb-4">
                <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
                  <History className="h-6 w-6 text-amber-500" />
                  Amendment #{selectedAmendment.amendment_no ?? '?'} Preview
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-6">
                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm mb-6">
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">PO Code</span>
                      <span className="font-bold text-slate-900 dark:text-white text-base">{selectedAmendment.po_code || order.poCode || ''}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">PO Date</span>
                      <span className="font-bold text-slate-900 dark:text-white text-base">
                        {selectedAmendment.po_date ? new Date(selectedAmendment.po_date).toLocaleDateString() : (order.poDate || '')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Reason</span>
                      <span className="font-bold text-amber-600 dark:text-amber-400 text-base">{selectedAmendment.amendment_reason || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Archived Date</span>
                      <span className="font-bold text-slate-900 dark:text-white text-base">
                        {selectedAmendment.archived_date ? new Date(selectedAmendment.archived_date).toLocaleString() : '-'}
                      </span>
                    </div>
                    
                    <div className="col-span-2">
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Supplier</span>
                      <span className="font-bold text-slate-900 dark:text-white text-base truncate block">{suppName}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Payment Terms</span>
                      <span className="font-bold text-slate-900 dark:text-white text-base">{selectedAmendment.po_payment_terms?.pt_name || selectedAmendment.po_payment_terms?.name || 'Standard'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Total Value</span>
                      <span className="font-black text-primary text-base" style={{ color: primaryColor }}>${Number(selectedAmendment.po_total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                  </div>

                  {(selectedAmendment.po_special_instruction || selectedAmendment.po_termsand_conditions) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-200/60 dark:border-slate-800">
                      {selectedAmendment.po_special_instruction && (
                        <div>
                          <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Special Instructions</span>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selectedAmendment.po_special_instruction}</p>
                        </div>
                      )}
                      {selectedAmendment.po_termsand_conditions && (
                        <div>
                          <span className="text-slate-400 block text-xs font-bold uppercase tracking-wider mb-1">Terms & Conditions</span>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selectedAmendment.po_termsand_conditions}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                  <Table>
                    <TableHeader className="bg-slate-100 dark:bg-slate-800/80">
                      <TableRow className="dark:border-slate-700/50">
                        <TableHead className="font-bold text-slate-800 dark:text-slate-200">Article No</TableHead>
                        <TableHead className="font-bold text-slate-800 dark:text-slate-200">Description</TableHead>
                        <TableHead className="font-bold text-slate-800 dark:text-slate-200 text-right">Quantity</TableHead>
                        <TableHead className="font-bold text-slate-800 dark:text-slate-200 text-right">Price</TableHead>
                        <TableHead className="font-bold text-slate-800 dark:text-slate-200 text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lines.map((line: any, lIdx: number) => {
                        const prodInfo = getProductInfo(line.pd_product_id || line.product_id);
                        const uomName = getUomInfo(line.pd_uom || line.uom);
                        const pCode = prodInfo.p_code || line.articleNo || line.pd_article_no || '';
                        const pName = line.supplier_des || prodInfo.p_description || line.description || '';
                        const qtyNum = parseFloat(line.quantity || line.pd_quantity) || 0;
                        const priceNum = parseFloat(line.price || line.pd_unit_price) || 0;
                        const total = Number(line.pd_total_amount) || (qtyNum * priceNum);

                        return (
                          <TableRow key={line.id || lIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <TableCell className="font-semibold text-slate-900 dark:text-white">{pCode}</TableCell>
                            <TableCell className="max-w-[300px] truncate text-slate-600 dark:text-slate-300">{pName}</TableCell>
                            <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200">{qtyNum.toLocaleString()} {uomName}</TableCell>
                            <TableCell className="text-right text-slate-700 dark:text-slate-300">${priceNum.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-bold text-slate-900 dark:text-white">${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                          </TableRow>
                        );
                      })}
                      {lines.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-slate-400 italic">No snapshot items found.</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center font-bold text-slate-700 dark:text-slate-300">
                    <span className="text-sm">Total Items: {lines.length} | Total Qty: {totalQty.toLocaleString()}</span>
                    <span className="text-primary font-black text-lg" style={{ color: primaryColor }}>
                      Snapshot Total: ${totalVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      <DocumentEmailModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        docType="Supplier PO"
        moduleLabel="Store"
        docCode={order.poCode}
        partyLabel="Supplier"
        partyName={order.supplierName !== '-' ? order.supplierName : ''}
        companyId={typeof rawOrder?.po_supplierkey === 'object' ? rawOrder.po_supplierkey?.id : rawOrder?.po_supplierkey}
        defaultToEmails={typeof rawOrder?.po_supplierkey === 'object' && rawOrder.po_supplierkey?.com_email ? [rawOrder.po_supplierkey.com_email] : []}
        summaryRows={[
          { label: 'PO No', value: order.poCode || '-' },
          { label: 'Supplier SC No', value: order.scNo || '-' },
          { label: 'PO Date', value: order.poDate ? String(order.poDate).slice(0, 10) : '-' },
          { label: 'Status', value: order.status || '-' },
        ]}
        primaryColor={primaryColor}
      />

    </div>
  );
}
