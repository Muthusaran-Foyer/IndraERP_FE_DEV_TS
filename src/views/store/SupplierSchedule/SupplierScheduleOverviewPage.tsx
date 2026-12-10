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
  Clock, 
  ChevronRight,
  Briefcase,
  Truck,
  CheckCircle2,
  MapPin
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSupplierScheduleStore } from '@/store/useSupplierScheduleStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery } from '@tanstack/react-query';
import { storeSupplierScheduleService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function SupplierScheduleOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { schedules } = useSupplierScheduleStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const { data: dropdownsData } = useDropdownsQuery();

  const products = React.useMemo(() => {
    const raw = dropdownsData?.prodRes?.data || dropdownsData?.prodRes || [];
    return Array.isArray(raw) ? raw : (raw.results || []);
  }, [dropdownsData?.prodRes]);

  const { data: scheduleDetailRes } = useQuery({
    queryKey: ['storeSupplierScheduleDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeSupplierScheduleService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const rawSchedule = scheduleDetailRes?.data?.data || scheduleDetailRes?.data || scheduleDetailRes;
  const loadedSchedule: any = (Array.isArray(rawSchedule) ? rawSchedule[0] : (rawSchedule?.results ? rawSchedule.results[0] : rawSchedule)) || schedules?.find((s: any) => String(s.id) === String(id) || s.scheduleCode === id);
  const schedule: any = loadedSchedule || {};

  const scheduleCode = schedule.schedule_code || schedule.sh_code || schedule.sch_code || schedule.scheduleCode || schedule.code || '-';
  const autogenCode =
    resolveDocumentTransactionCode(
      loadedSchedule,
      [schedule.schedule_code, schedule.sh_code, schedule.scheduleCode, schedule.code],
      id
    ) || (scheduleCode && scheduleCode !== '-' ? scheduleCode : id);

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeSupplierScheduleTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeSupplierScheduleService.getTransactionWorkflow(autogenCode, 'supplier_schedule');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'supplier_schedule', loadedSchedule);
  const rawDate = schedule.po_schdate || schedule.pd_date || schedule.sh_date || schedule.scheduleDate || schedule.created_at;
  const scheduleDate = rawDate ? (isNaN(new Date(rawDate).getTime()) ? String(rawDate) : new Date(rawDate).toLocaleDateString('en-GB').replace(/\//g, '-')) : '-';

  const poNo = schedule.ssch_order_id?.so_sup_scno || schedule.ssch_order_id?.so_code || (schedule.po_no ? (typeof schedule.po_no === 'object' ? schedule.po_no.po_code : `PO #${schedule.po_no}`) : (schedule.poNo || '-'));
  const rawPoDate = schedule.pd_date || schedule.po_schdate || schedule.ssch_order_id?.so_sup_sc_date || schedule.po_date || schedule.poDate;
  const poDate = rawPoDate ? (isNaN(new Date(rawPoDate).getTime()) ? String(rawPoDate) : new Date(rawPoDate).toLocaleDateString('en-GB').replace(/\//g, '-')) : '-';

  const supplierObj = schedule.ssch_supplier_id || schedule.ssch_order_id?.so_supplier_id || schedule.sh_supplier_id || schedule.supplier;
  const supplierName = typeof supplierObj === 'object' && supplierObj !== null
    ? (supplierObj.com_displayname || supplierObj.com_name || supplierObj.name || '-')
    : String(supplierObj || '-');

  const supplierLocationParts = [
    supplierObj?.com_street,
    supplierObj?.com_city,
    supplierObj?.com_state && supplierObj?.com_state !== '-' ? supplierObj?.com_state : '',
    supplierObj?.com_zip,
  ].filter(Boolean);

  const supplierLocation = supplierLocationParts.length > 0 
    ? supplierLocationParts.join(', ') 
    : (supplierObj?.city || supplierObj?.com_city || supplierObj?.location || '-');

  const orderObj = schedule.ssch_order_id;
  const orderNo = typeof orderObj === 'object' && orderObj !== null
    ? (orderObj.so_code || orderObj.code || '-')
    : String(schedule.orderNo || '-');

  const statusName = resolveApprovalStatus(schedule);

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  const items = schedule.TblSupplierscheduleheaderinTblSupplierscheduledetails || schedule.items || schedule.details || [];

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/supplier-schedule')}>Supplier Schedules</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{scheduleCode}</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/store/supplier-schedule')} 
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button 
            onClick={() => navigate('/store/supplier-schedule')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-655 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Supplier Schedule
                </span>
                <span className="text-xs text-slate-400">Created on {scheduleDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {scheduleCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Supplier: <span className="font-semibold text-slate-700 dark:text-slate-350">{supplierName}</span>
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Schedule Metadata</h3>
                      
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{supplierName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Location</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{supplierLocation}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">PO Reference</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{poNo}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Target Delivery Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{scheduleDate}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Scheduled Articles
                        </h4>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Scheduled Qty</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Available Qty</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item: any, idx: number) => {
                            const rawProdId = typeof item.product_id === 'object' ? (item.product_id?.id || item.product_id?.product_id) : (item.product_id ?? item.product ?? item.articleNo);
                            const prodObj = (typeof item.product_id === 'object' && item.product_id !== null)
                              ? item.product_id
                              : products.find((p: any) => String(p.id) === String(rawProdId) || String(p.product_id) === String(rawProdId) || p.p_code === rawProdId || p.p_article_no === rawProdId);

                            const artNo = prodObj?.p_code || prodObj?.p_article_no || prodObj?.pm_product_code || (typeof rawProdId === 'string' && isNaN(Number(rawProdId)) ? rawProdId : (item.articleNo || `-`));
                            const desc = prodObj?.p_description || prodObj?.p_name || prodObj?.pm_product_name || item.productName || item.description || '-';
                            const schedQty = item.scheduled_qty ?? item.scheduleQty ?? 0;
                            const availQty = item.available_qty ?? item.availableQty ?? 0;
                            return (
                              <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{String(artNo)}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{String(desc)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{Number(schedQty).toLocaleString()}</TableCell>
                                <TableCell className="text-right text-slate-500 dark:text-slate-400 text-xs font-bold">{Number(availQty).toLocaleString()}</TableCell>
                              </TableRow>
                            );
                          })}
                          {items.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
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
                    modelName="Tblsupplierscheduleheaderstore"
                    objectId={schedule?.id ? String(schedule.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="supplier_schedule"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeSupplierScheduleDetail', id], ['storeSupplierSchedules']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
