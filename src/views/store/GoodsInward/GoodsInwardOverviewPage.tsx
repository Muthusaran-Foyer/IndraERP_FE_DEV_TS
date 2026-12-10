import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  Clock,
  ChevronRight,
  Briefcase,
  Truck,
  CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useGoodsInwardStore } from '@/store/useGoodsInwardStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery } from '@tanstack/react-query';
import { storeGoodsInwardService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


export default function StoreGoodsInwardOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { goodsInwards } = useGoodsInwardStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  const { data: detailRes } = useQuery({
    queryKey: ['storeGoodsInwardDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeGoodsInwardService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const rawGiData = detailRes?.data?.data || detailRes?.data || detailRes;
  const loadedGi: any = (Array.isArray(rawGiData) ? rawGiData[0] : (rawGiData?.results ? rawGiData.results[0] : rawGiData)) || goodsInwards?.find((g: any) => String(g.id) === String(id) || g.giCode === id);
  const gi: any = loadedGi || {};
  const giCode = resolveDocumentTransactionCode(loadedGi, [gi.gi_code, gi.giCode, gi.code], id) || gi.gi_code || gi.giCode || gi.code || id;

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeGoodsInwardTransactionWorkflow', giCode],
    queryFn: async () => {
      if (!giCode) return null;
      return await storeGoodsInwardService.getTransactionWorkflow(giCode, 'gi');
    },
    enabled: !!giCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', giCode || id, 'gi', loadedGi);
  const rawDate = gi.gi_date || gi.giDate || gi.date || gi.created_date;
  const giDate = rawDate ? (isNaN(new Date(rawDate).getTime()) ? String(rawDate) : new Date(rawDate).toLocaleDateString('en-GB')) : '';

  const supplierObj = gi.gi_supplier_id || gi.supplier;
  const supplierName = typeof supplierObj === 'object' && supplierObj !== null
    ? (supplierObj.com_displayname || supplierObj.com_name || supplierObj.name || '')
    : String(supplierObj || '');

  const storeObj = gi.gi_store_code || gi.gi_store_id || gi.store;
  const storeName = typeof storeObj === 'object' && storeObj !== null
    ? (storeObj.sm_name || storeObj.sm_code || storeObj.name || '')
    : String(storeObj || '');

  const supplierInvoiceNo = gi.gi_challan_no || gi.gi_supplier_invoice_no || gi.supplierInvoiceNo || gi.invoice_no || '';

  const poObj = gi.gi_po_code || gi.gi_po_id || gi.po;
  const poCode = typeof poObj === 'object' && poObj !== null
    ? (poObj.po_code || poObj.code || poObj.name || '')
    : String(poObj || '');

  const orderObj = gi.gi_order_id;
  const scNo = typeof orderObj === 'object' && orderObj !== null
    ? (orderObj.so_code || orderObj.order_code || orderObj.code || '')
    : (gi.scNo || gi.sc_no || '');

  const statusName = resolveApprovalStatus(gi);
  const giItems = gi.TblGoodsinwardheaderinTblGoodsinwarddetailStore || gi.TblMasterProductinTblGoodsinwarddetailsStore || gi.items || gi.details || [];

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/gi')}>Goods Inwards</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{giCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/gi')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/gi')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Goods Inward
                </span>
                <span className="text-xs text-slate-400">Created on {giDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {giCode}
              </h1>
              {supplierName && supplierName !== 'Unknown' ? (
                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                  Supplier: <span className="font-semibold text-slate-700 dark:text-slate-350">{supplierName}</span>
                </p>
              ) : storeName ? (
                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                  Store: <span className="font-semibold text-slate-700 dark:text-slate-350">{storeName}</span>
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-6">
              <StatusStamp status={statusName} size="md" />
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
                  <div className="lg:col-span-1 space-y-6">
                    <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4 text-left">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">GI Metadata</h3>

                      <div className="space-y-3">
                        {supplierName && supplierName !== 'Unknown' && (
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Supplier</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{supplierName}</p>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-3">
                          <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Store / Warehouse Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{storeName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Invoice No.</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{supplierInvoiceNo}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">PO Ref / SC Ref</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{poCode} / {scNo}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Received Articles
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          Total Value Inwarded: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{Number(gi?.gi_total_amount ?? gi?.totalValue ?? gi?.total_value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </span>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Inward Quantity</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Unit Price</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {giItems.length > 0 ? giItems.map((item: any, idx: number) => {
                            const prodObj = typeof item.gd_product_id === 'object' ? item.gd_product_id : (typeof item.gid_product_id === 'object' ? item.gid_product_id : null);
                            const artNo = item.gd_article_no || item.articleNo || prodObj?.p_code || prodObj?.p_article_no || item.gd_product_id || item.gid_product_id || item.product_id || '';
                            const desc = item.gd_description || item.description || item.gid_description || prodObj?.p_description || prodObj?.p_name || '';
                            const qty = Number(item.gd_gi_quantity ?? item.quantityInward ?? item.gid_inward_quantity ?? item.quantity ?? 0);
                            const unitPrice = Number(item.gd_unit_price ?? item.unitPrice ?? item.gid_unit_price ?? item.price ?? 0);
                            const total = Number(item.gd_gi_value ?? item.total ?? item.gid_total_amount ?? (qty * unitPrice));
                            const uom = item.gd_uom || item.uom || item.gid_uom || '';
                            return (
                              <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{String(artNo)}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{String(desc)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{qty.toLocaleString()} {String(uom)}</TableCell>
                                <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs font-mono">{unitPrice.toFixed(2)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs font-mono">{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center py-6 text-slate-400 text-xs font-semibold">No inwarded items recorded</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'TRANSACTION' && (
                <div className="py-8 max-w-4xl mx-auto text-left">
                  <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Store Workflow Lifecycle</h3>
                  <StoreTransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblgoodsinwardheaderstore"
                    objectId={gi?.id ? String(gi.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={giCode || id || ''}
                  stageType="gi"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeGoodsInwardDetail', id], ['storeGoodsInwards']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
