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
import { useQuery } from '@tanstack/react-query';
import { useItemTransferStore } from '@/store/useItemTransferStore';
import { storeItemTransferService } from '@/services/store/storeServices';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';


import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { dropdownService } from '@/services/dropdownService';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


export default function StoreItemTransferOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { transfers } = useItemTransferStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  const { data: dropdownsData } = useDropdownsQuery();
  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : (prodRes?.data || prodRes?.results || []);
  }, [dropdownsData?.prodRes]);

  const { data: storeDropdownRes } = useQuery({
    queryKey: ['storeMasterDropdown'],
    queryFn: () => dropdownService.getStoreDetailsDropdown()
  });

  const stores = React.useMemo(() => {
    const rawStores = storeDropdownRes?.data || storeDropdownRes || [];
    return Array.isArray(rawStores) ? rawStores : (rawStores?.results || []);
  }, [storeDropdownRes]);

  const { data: detailRes } = useQuery({
    queryKey: ['storeItemTransferDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeItemTransferService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const rawData = detailRes?.data?.data || detailRes?.data || detailRes;
  const loadedTransfer: any = (Array.isArray(rawData) ? rawData[0] : (rawData?.results ? rawData.results[0] : rawData)) || transfers?.find((t: any) => String(t.id) === String(id) || t.transferCode === id);
  const transfer: any = loadedTransfer || {};

  const transferCode = transfer.it_code || transfer.transferCode || transfer.code || '';
  const autogenCode =
    resolveDocumentTransactionCode(loadedTransfer, [transfer.it_code, transfer.transferCode, transfer.code], id) || transferCode || id;

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'item_transfer', loadedTransfer);
  const rawDate = transfer.it_transfer_date || transfer.it_date || transfer.transferDate || transfer.date;
  const transferDate = rawDate ? (isNaN(new Date(rawDate).getTime()) ? String(rawDate) : new Date(rawDate).toLocaleDateString('en-GB')) : '';

  const fromStoreObj = transfer.it_transfer_from_store || transfer.it_from_store || transfer.fromStore;
  const fromStoreName = typeof fromStoreObj === 'object' && fromStoreObj !== null
    ? (fromStoreObj.sm_name || fromStoreObj.sm_code || fromStoreObj.name || '')
    : (stores.find((s: any) => String(s.id) === String(fromStoreObj))?.sm_name || String(fromStoreObj || '-'));

  const toStoreObj = transfer.it_transfer_to_store || transfer.it_to_store || transfer.toStore;
  const toStoreName = typeof toStoreObj === 'object' && toStoreObj !== null
    ? (toStoreObj.sm_name || toStoreObj.sm_code || toStoreObj.name || '')
    : (stores.find((s: any) => String(s.id) === String(toStoreObj))?.sm_name || String(toStoreObj || '-'));

  const recObj = transfer.it_transfer_received_by || transfer.it_received_by || transfer.receivedBy;
  const receivedByName = typeof recObj === 'object' && recObj !== null
    ? (recObj.display_name || recObj.username || recObj.name || recObj.sp_name || '')
    : String(recObj || '-');

  const statusName = resolveApprovalStatus(transfer);

  const transferItems = transfer.TblItemtransfersStoreinTblItemtransfersdetailsStore || transfer.TblMasterProductinTblItemtransferdetailsStore || transfer.items || transfer.details || [];

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/transfer')}>Store Transfers</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{transferCode}</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/store/transfer')} 
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button 
            onClick={() => navigate('/store/transfer')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Store Transfer
                </span>
                <span className="text-xs text-slate-400">Created on {transferDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {transferCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Recipient: <span className="font-semibold text-slate-700 dark:text-slate-350">{receivedByName}</span>
              </p>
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Transfer Metadata</h3>
                      
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">From Store</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                              {fromStoreName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">To Store</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                              {toStoreName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Received By</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {receivedByName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Transfer Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{transferDate}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Transferred Articles
                        </h4>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Transferred Qty</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">UOM</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {transferItems.length > 0 ? transferItems.map((item: any, idx: number) => {
                            const prodIdStr = String(item.td_product_id?.id || item.td_product_id || item.itd_product_id?.id || item.itd_product_id || item.product_id || item.gd_article_no || item.articleNo || '');
                            const prodObj = typeof item.td_product_id === 'object' 
                              ? item.td_product_id 
                              : fullProducts.find((p: any) => String(p.id) === prodIdStr || p.p_code === prodIdStr || p.p_article_no === prodIdStr);

                            const artNo = prodObj?.p_article_no || prodObj?.p_code || item.gd_article_no || item.articleNo || prodIdStr || '-';
                            const desc = prodObj?.p_description || prodObj?.p_name || item.gd_description || item.description || item.itd_description || '-';
                            const qty = item.gd_transfer_qty ?? item.quantityTransferred ?? item.itd_quantity ?? item.quantity ?? 0;
                            const uom = item.gd_uom || item.uom || item.itd_uom || prodObj?.p_uom?.name || prodObj?.p_packing_quantity_uom || '-';
                            return (
                              <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{String(artNo)}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{String(desc)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{Number(qty).toLocaleString(undefined, { minimumFractionDigits: 2 })}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs font-bold">{String(uom)}</TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center py-6 text-slate-400 text-xs font-semibold">No transferred items recorded</TableCell>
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
                  <div className="relative border-l-2 border-slate-100 dark:border-slate-800 ml-4 space-y-8 pl-8">
                    {[
                      { step: 'Transfer Initiated', desc: 'Transfer order raised from source store', status: 'completed', badge: transfer.transferCode, date: transfer.transferDate },
                      { step: 'Item Dispatch', desc: 'Items physically moved', status: 'completed' },
                      { step: 'Item Inward & Verified', desc: 'Destination store verifies and accepts transfer', status: 'completed' },
                    ].map((phase, idx) => (
                      <div key={idx} className="relative">
                        <div className={cn(
                          "absolute -left-12 top-0.5 h-7 w-7 rounded-full border-2 flex items-center justify-center shadow-sm",
                          phase.status === 'completed' 
                            ? "bg-emerald-500 border-emerald-500 text-white" 
                            : (phase.status === 'active' 
                                ? "bg-background border-primary text-primary animate-pulse" 
                                : "bg-background border-slate-200 dark:border-slate-800 text-slate-400")
                        )}
                        style={phase.status === 'active' ? { borderColor: primaryColor, color: primaryColor } : {}}>
                          {phase.status === 'completed' ? (
                            <CheckCircle2 className="h-4 w-4 text-white bg-emerald-500 rounded-full" />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-current" />
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <h4 className={cn(
                              "text-sm font-bold",
                              phase.status === 'completed' ? "text-slate-850 dark:text-slate-250" : (phase.status === 'active' ? "text-primary" : "text-slate-400")
                            )}
                            style={phase.status === 'active' ? { color: primaryColor } : {}}>
                              {phase.step}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{phase.desc}</p>
                          </div>
                          {phase.badge && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-bold px-2 py-0.5 rounded text-slate-655 dark:text-slate-350">
                                {phase.badge}
                              </span>
                              {phase.date && <span className="text-xs text-slate-400 font-semibold">{phase.date}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblitemtransfersstore"
                    objectId={transfer?.id ? String(transfer.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="item_transfer"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeItemTransferDetail', id], ['storeItemTransfers']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
