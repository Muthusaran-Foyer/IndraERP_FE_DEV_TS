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
  Download,
  CheckCircle2,
  Clock,
  ChevronRight,
  Truck,
  Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { useStore } from '@/store/useStore';
import { useStorePackingListStore } from '@/store/useStorePackingListStore';
import { storePackingListService } from '@/services/store/storeServices';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { toast } from 'sonner';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StorePackingListOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { packingLists } = useStorePackingListStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  const { data: detailRes } = useQuery({
    queryKey: ['storePackingListDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storePackingListService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const { data: dropdownsData } = useDropdownsQuery();
  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const rawPl = Array.isArray(detailRes) ? detailRes[0] : (detailRes?.results ? detailRes.results[0] : detailRes);
  const loadedPackingList: any = rawPl || packingLists?.find((pl: any) => String(pl.id) === String(id) || pl.plCode === id);
  const packingList: any = loadedPackingList || {};

  const plCode = packingList.pl_code || packingList.plCode || packingList.code || '-';
  const autogenCode =
    resolveDocumentTransactionCode(loadedPackingList, [packingList.pl_code, packingList.plCode, packingList.code], id) || id;

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'packing_list', loadedPackingList);
  const plDate = packingList.pl_date || packingList.date || '-';
  const customerName = typeof packingList.pl_customer_id === 'object' ? (packingList.pl_customer_id?.com_name || packingList.pl_customer_id?.com_displayname || packingList.pl_customer_id?.name) : (packingList.customerName || packingList.customer || '-');
  const remarks = packingList.pl_remarks || packingList.remarks || '-';
  const statusName = resolveApprovalStatus(packingList);

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  const rawItems = packingList.PD_PIDinTblPackingListStore || packingList.items || packingList.details || [];
  const items = React.useMemo(() => {
    if (!Array.isArray(rawItems)) return [];
    return rawItems.map((det: any, idx: number) => {
      const prodId = String(det.pd_product_id?.id || det.pd_product_id || det.pld_product_id?.id || det.pld_product_id || det.pd_article_no || '');
      const prodObj = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);

      const articleNo = prodObj?.p_article_no || prodObj?.p_code || det.pd_article_no || (typeof prodId === 'string' && isNaN(Number(prodId)) ? prodId : (prodId || '-'));
      const productName = det.pd_remarks || det.pld_description || prodObj?.p_description || prodObj?.p_name || '-';
      const palletNo = det.pd_pallet_no || det.pld_box_no || '-';
      const designNo = det.pd_design_no || '-';
      const noOfPieces = det.pd_no_of_pieces ?? (det.pld_quantity || det.pd_packing_units || '-');
      const totalMeters = det.pd_total_meters ?? '-';
      const nwtInKgs = det.pd_nwtin_kgs ?? '-';
      const gwtInKgs = det.pd_gwtin_kgs ?? '-';
      const individualPieceLengths = det.pd_individual_piece_length || '-';

      return {
        id: det.id || idx + 1,
        articleNo,
        productName,
        palletNo,
        designNo,
        noOfPieces,
        totalMeters,
        nwtInKgs,
        gwtInKgs,
        individualPieceLengths
      };
    });
  }, [rawItems, fullProducts]);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/packing-list')}>Packing Lists</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{plCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/packing-list')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/packing-list')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Packing List
                </span>
                <span className="text-xs text-slate-400 font-medium">Created on {plDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {plCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Customer: <span className="font-semibold text-slate-700 dark:text-slate-355">{customerName}</span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/store/packing-list/print/${id}`)}
                className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-3 shadow-sm font-semibold cursor-pointer"
              >
                <Printer className="h-4 w-4 text-indigo-600" /> Print
              </Button>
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Metadata</h3>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Customer</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{customerName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Created Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{plDate}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Remarks</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{remarks}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Packed SKU Items
                        </h4>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold whitespace-nowrap">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold whitespace-nowrap">Product Name</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold whitespace-nowrap">Pallet No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold whitespace-nowrap">Design No</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold whitespace-nowrap">No of Pieces</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold whitespace-nowrap">Total Meters</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold whitespace-nowrap">Nwt. in Kgs</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold whitespace-nowrap">Gwt. in Kgs</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold whitespace-nowrap">Individual piece lengths</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item: any) => (
                            <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                              <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{item.articleNo}</TableCell>
                              <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{item.productName}</TableCell>
                              <TableCell className="text-slate-700 dark:text-slate-300 text-xs font-mono">{item.palletNo}</TableCell>
                              <TableCell className="text-slate-600 dark:text-slate-400 text-xs font-mono">{item.designNo}</TableCell>
                              <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{item.noOfPieces}</TableCell>
                              <TableCell className="text-right text-slate-700 dark:text-slate-300 text-xs font-mono">{item.totalMeters}</TableCell>
                              <TableCell className="text-right text-slate-700 dark:text-slate-300 text-xs font-mono">{item.nwtInKgs}</TableCell>
                              <TableCell className="text-right text-slate-700 dark:text-slate-300 text-xs font-mono">{item.gwtInKgs}</TableCell>
                              <TableCell className="text-slate-600 dark:text-slate-400 text-xs font-mono">{item.individualPieceLengths}</TableCell>
                            </TableRow>
                          ))}
                          {items.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={9} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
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
                      { step: 'Packing List Created', desc: 'SKU counts established and packed', status: 'completed', badge: packingList.plCode, date: packingList.date },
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
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-4 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblpackingliststore"
                    objectId={packingList?.id ? String(packingList.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="packing_list"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storePackingListDetail', id], ['storePackingLists']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
