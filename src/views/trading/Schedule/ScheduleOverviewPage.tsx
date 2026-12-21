import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import React, { useState, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  Tag,
  Building,
  Clock,
  Loader2,
  Pencil
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';



export default function TradingScheduleOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Fetch schedule details from /api/tradingapp/tblscheduletrading/by-code/:id
  const { data: rawScheduleData, isLoading: isScheduleLoading } = useQuery({
    queryKey: ['tradingScheduleDetail', id],
    queryFn: async () => {
      if (!id) return null;
      return await tradingScheduleService.getScheduleByCode(id);
    },
    enabled: !!id,
  });

  const rawSchedule = rawScheduleData?.data || rawScheduleData;
  const primaryScheduleRecord = Array.isArray(rawSchedule)
    ? rawSchedule[0]
    : (rawSchedule?.items?.[0] || rawSchedule);
  const autogenCode = useMemo(
    () =>
      resolveDocumentTransactionCode(
        primaryScheduleRecord,
        [primaryScheduleRecord?.sh_code, primaryScheduleRecord?.schedule_code, rawSchedule?.sh_code, rawSchedule?.code],
        id
      ),
    [primaryScheduleRecord, rawSchedule, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingScheduleWorkflow', autogenCode],
    queryFn: () => apiClient.get<any>(`/api/tradingapp/transaction-workflow/${autogenCode}/`, {
      params: { type: 'schedule' }
    }),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'schedule', primaryScheduleRecord);

  const schedule = useMemo(() => {
    if (!rawScheduleData) return null;
    const raw = rawScheduleData?.data || rawScheduleData;
    if (!raw) return null;

    const orderObj = raw.order || {};
    const salesPersonObj = raw.sales_person || {};
    const storeObj = raw.store || {};
    const productsArr = Array.isArray(raw.products) ? raw.products : [];

    const customerName = orderObj.customer_name || '-';
    const orderNo = orderObj.so_code || (orderObj.id ? String(orderObj.id) : '-');
    const customerPoNo = orderObj.customer_po_no || '';

    const salesPersonName = salesPersonObj.display_name || salesPersonObj.username || '-';
    const storeName = storeObj.sm_name || storeObj.sm_code || '-';

    const scheduleCode = raw.sh_code || id;
    const scheduleDateFormatted = raw.sh_date ? format(new Date(raw.sh_date), 'dd/MM/yyyy') : '-';
    const supScheduleDateFormatted = raw.sup_sh_date ? format(new Date(raw.sup_sh_date), 'dd/MM/yyyy') : '-';
    const createdDateFormatted = raw.sh_date ? format(new Date(raw.sh_date), 'dd/MM/yyyy') : '';

    const statusStr = resolveTradingApprovalStatus(raw);

    const items = productsArr.map((prod: any, index: number) => ({
      id: String(prod.id || index + 1),
      articleNo: prod.product_article_no || prod.product_code || (prod.product_id ? `PROD-${prod.product_id}` : '-'),
      productCode: prod.product_code || '-',
      description: prod.product_name || prod.order_description || '-',
      quantity: parseFloat(prod.sh_sheduled_quantity || 0),
      orderQuantity: parseFloat(prod.sh_order_quantity || 0),
      uom: prod.uom || 'Pcs',
      price: parseFloat(prod.price || prod.selling_price || 0),
      scheduleDate: prod.sh_date ? format(new Date(prod.sh_date), 'dd/MM/yyyy') : '-',
      supplierScheduleDate: prod.sup_sh_date ? format(new Date(prod.sup_sh_date), 'dd/MM/yyyy') : '-',
      remarks: prod.sh_remarks || '-'
    }));

    return {
      id: String(raw.id || raw.sh_code || id),
      scheduleCode,
      scheduleDate: scheduleDateFormatted,
      supScheduleDate: supScheduleDateFormatted,
      createdDate: createdDateFormatted,
      orderNo,
      customerPoNo,
      customer: customerName,
      salesPerson: salesPersonName,
      store: storeName,
      status: statusStr,
      remarks: raw.sh_remarks || '',
      items,
      raw
    };
  }, [rawScheduleData, id]);


  if (isScheduleLoading && !schedule) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Schedule Details...</span>
      </div>
    );
  }

  if (!schedule) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Trading Schedule not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/trading/schedule')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Schedules
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-8 w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top back/breadcrumb row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
          <div className="space-y-1 text-left">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/schedule">Trading Schedules</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Schedule</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Schedule Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/schedule')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
            </Button>
            <Button
              size="lg"
              onClick={() => navigate(`/trading/schedule/edit/${id}`)}
              style={{ backgroundColor: primaryColor }}
              className="text-white shadow-sm transition-colors flex items-center gap-2 hover:opacity-90"
            >
              <Pencil className="h-4 w-4" /> Edit Schedule
            </Button>
          </div>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-3 md:p-4 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
              <div className="text-left">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md" style={{ color: primaryColor }}>
                    Schedule
                  </span>
                  {schedule.createdDate && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Date: {schedule.createdDate}</span>
                  )}
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {schedule.scheduleCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5 font-medium">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{schedule.customer}</span></p>
                  <p>Order: <span className="font-semibold text-slate-700 dark:text-slate-300">{schedule.orderNo}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(schedule.status)
                  )}>
                    {schedule.status}
                  </div>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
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
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Schedule Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{schedule.customer}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Order Reference</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.orderNo}</p>
                            </div>
                          </div>

                          {schedule.customerPoNo && (
                            <div className="flex items-center gap-3">
                              <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Customer PO No</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.customerPoNo}</p>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Sales Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.salesPerson}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Building className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Store / Warehouse</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.store}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Scheduled Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.scheduleDate}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Supplier Scheduled Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.supScheduleDate}</p>
                            </div>
                          </div>

                          {schedule.remarks && (
                            <div className="flex items-center gap-3">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs text-slate-400">Remarks</p>
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{schedule.remarks}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Scheduled Line Items
                          </h4>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Product Name</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Scheduled Qty</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Order Qty</TableHead>
                              <TableHead className="dark:text-slate-350">UOM</TableHead>
                              <TableHead className="dark:text-slate-350">Scheduled Date</TableHead>
                              <TableHead className="dark:text-slate-350">Remarks</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {schedule.items.map((item: any) => (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-semibold text-slate-900 dark:text-white text-xs">{item.articleNo}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{item.description}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()}</TableCell>
                                <TableCell className="text-right font-medium text-slate-500 dark:text-slate-400 text-xs">{item.orderQuantity ? item.orderQuantity.toLocaleString() : '-'}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.uom}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.scheduleDate}</TableCell>
                                <TableCell className="text-slate-550 dark:text-slate-400 text-xs italic">{item.remarks}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>

                      <EntityAttachments
                        entityType="trading_schedule"
                        entityId={id}
                        readOnly
                        title="Schedule Attachments"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isScheduleLoading} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblscheduletrading"
                      objectId={String(schedule?.id || id)}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="schedule"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingScheduleDetail', id], ['tradingSchedules']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </div>
  );
}
