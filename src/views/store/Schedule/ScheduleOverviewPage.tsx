import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  X, 
  Clock, 
  ChevronRight,
  Briefcase,
  Truck,
  Building2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { useStoreScheduleStore } from '@/store/useStoreScheduleStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { storeScheduleService, storeOrderService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreScheduleOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { schedules } = useStoreScheduleStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  const { data: detailRes } = useQuery({
    queryKey: ['storeScheduleDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeScheduleService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const rawSchedule = Array.isArray(detailRes)
    ? detailRes[0]
    : (detailRes?.data ? detailRes.data : (detailRes?.results ? detailRes.results[0] : detailRes));
  const loadedSchedule: any = rawSchedule || schedules?.find((s: any) => String(s.id) === String(id) || s.scheduleCode === id || s.shipmentCode === id || s.sh_code === id);
  const schedule: any = loadedSchedule || {};

  const scheduleCode = schedule.sh_code || schedule.shipmentCode || schedule.scheduleCode || schedule.sch_code || schedule.code || (id ? String(id) : '-');
  const autogenCode =
    resolveDocumentTransactionCode(
      loadedSchedule,
      [schedule.sh_code, schedule.scheduleCode, schedule.sch_code, schedule.code],
      id
    ) || (scheduleCode && scheduleCode !== '-' ? scheduleCode : id);

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeScheduleTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeScheduleService.getTransactionWorkflow(autogenCode, 'schedule');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'schedule', loadedSchedule);

  const { data: dropdownsData } = useDropdownsQuery();
  const [storeOrders, setStoreOrders] = useState<any[]>([]);

  useEffect(() => {
    storeOrderService.getAll(1, { pageSize: 1000 }).then(res => {
      const results = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      setStoreOrders(results);
    }).catch(console.error);
  }, []);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const companies = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData;
  }, [dropdownsData?.compRes]);
  const scheduleDate = schedule.sh_date || schedule.scheduleDate || schedule.date || '-';
  const supplierScheduleDate = schedule.sup_sh_date || schedule.supplierScheduleDate || '-';

  // Find matched order
  const matchedOrd = React.useMemo(() => {
    const rawNo = schedule.order && typeof schedule.order === 'object'
      ? (schedule.order.so_code || schedule.order.code || String(schedule.order.id || ''))
      : (typeof schedule.sh_order_id === 'object'
        ? (schedule.sh_order_id?.so_code || schedule.sh_order_id?.code || String(schedule.sh_order_id?.id || ''))
        : (schedule.order_no || schedule.orderNo || String(schedule.sh_order_id || '')));

    if (rawNo && storeOrders.length > 0) {
      return storeOrders.find((o: any) =>
        String(o.id) === String(rawNo) ||
        o.so_code === rawNo ||
        o.orderCode === rawNo
      );
    }
    return null;
  }, [schedule.order, schedule.sh_order_id, schedule.orderNo, schedule.order_no, storeOrders]);

  // Resolve Order Reference
  const orderNo = React.useMemo(() => {
    // 1. Direct from schedule.order object
    if (schedule.order) {
      if (typeof schedule.order === 'object') {
        const oCode = schedule.order.so_code || schedule.order.code || schedule.order.order_code || schedule.order.orderCode;
        if (oCode) return oCode;
        if (schedule.order.id) {
          const match = storeOrders.find((o: any) => String(o.id) === String(schedule.order.id));
          if (match) return match.so_code || match.orderCode || `ORD-${match.id}`;
          return `ORD-${schedule.order.id}`;
        }
      } else if (typeof schedule.order === 'string' || typeof schedule.order === 'number') {
        const match = storeOrders.find((o: any) => String(o.id) === String(schedule.order) || o.so_code === schedule.order);
        if (match) return match.so_code || match.orderCode || String(schedule.order);
        return String(schedule.order);
      }
    }

    // 2. From matchedOrd
    if (matchedOrd) {
      return matchedOrd.so_code || matchedOrd.orderCode || `ORD-${matchedOrd.id}`;
    }

    // 3. From sh_order_id
    if (schedule.sh_order_id) {
      if (typeof schedule.sh_order_id === 'object') {
        return schedule.sh_order_id.so_code || schedule.sh_order_id.code || String(schedule.sh_order_id.id || '');
      }
      const match = storeOrders.find((o: any) => String(o.id) === String(schedule.sh_order_id) || o.so_code === schedule.sh_order_id);
      if (match) return match.so_code || match.orderCode || String(schedule.sh_order_id);
      return String(schedule.sh_order_id);
    }

    return schedule.order_no || schedule.orderNo || schedule.so_code || '-';
  }, [schedule, matchedOrd, storeOrders]);

  // Resolve Customer Name
  const customerName = React.useMemo(() => {
    // 1. Direct customer_name on order object
    if (schedule.order && typeof schedule.order === 'object' && schedule.order.customer_name) {
      return String(schedule.order.customer_name);
    }

    // 2. Direct customer_name on schedule object
    if (schedule.customer_name) {
      return String(schedule.customer_name);
    }

    // 3. Check matchedOrd customer name
    if (matchedOrd) {
      const matchName = matchedOrd.customer_name || matchedOrd.so_cutomer_id?.com_name || matchedOrd.so_cutomer_id?.com_displayname || matchedOrd.customer?.name;
      if (matchName) return String(matchName);
    }

    // 4. Resolve raw customer ID / key from schedule or schedule.order
    let rawCust = 
      (schedule.order && typeof schedule.order === 'object' ? (schedule.order.customer_id || schedule.order.customer) : null) ||
      schedule.customer || 
      schedule.customer_id || 
      schedule.sh_customer_id || 
      schedule.sh_customer_key || 
      schedule.supplier_key || 
      schedule.d_customer_id;

    if (!rawCust && schedule.sh_order_id && typeof schedule.sh_order_id === 'object') {
      rawCust = schedule.sh_order_id.so_cutomer_id || schedule.sh_order_id.customer_id || schedule.sh_order_id.customer;
    }

    if (rawCust) {
      const custVal = typeof rawCust === 'object' ? (rawCust.com_name || rawCust.com_displayname || rawCust.name || rawCust.id) : rawCust;
      const compObj = companies.find((c: any) =>
        String(c.id) === String(custVal) ||
        String(c.com_name).toLowerCase() === String(custVal).toLowerCase() ||
        String(c.com_displayname).toLowerCase() === String(custVal).toLowerCase()
      );
      return compObj ? (compObj.com_displayname || compObj.com_name) : String(custVal);
    }

    return '-';
  }, [schedule, matchedOrd, companies]);

  // Customer PO No
  const customerPoNo =
    (schedule.order && typeof schedule.order === 'object' ? schedule.order.customer_po_no : null) ||
    schedule.customer_po_no ||
    schedule.customerPoNo ||
    (matchedOrd ? (matchedOrd.so_cus_pono || matchedOrd.customer_po_no) : '') ||
    '';

  // Store & Sales Person
  const storeName =
    (schedule.store && typeof schedule.store === 'object' ? (schedule.store.sm_name || schedule.store.name || schedule.store.sm_code) : null) ||
    schedule.store_name ||
    schedule.sm_name ||
    '';

  const salesPersonName =
    (schedule.sales_person && typeof schedule.sales_person === 'object' ? (schedule.sales_person.display_name || schedule.sales_person.username) : null) ||
    schedule.sales_person_name ||
    schedule.sales_person ||
    '';

  const formatDateDisplay = (rawDate: any) => {
    if (!rawDate || rawDate === '-') return '-';
    try {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
      }
    } catch {}
    return String(rawDate);
  };

  const statusName = resolveApprovalStatus(schedule);

  // Derive schedule items list
  const items = React.useMemo(() => {
    const rawProducts = schedule.products || schedule.TblSchedulestoreinTblSchedulestoredetails || schedule.TblSchedulestoreinTblScheduledetailsstore || schedule.items || schedule.details || [];
    if (Array.isArray(rawProducts) && rawProducts.length > 0) {
      return rawProducts.map((p: any, idx: number) => {
        const prodObj = fullProducts.find((fp: any) => 
          String(fp.id) === String(p.product_id || p.id) || 
          fp.p_code === p.product_code || 
          fp.p_article_no === p.product_code ||
          fp.p_article_no === p.product_article_no
        );
        const artNo = p.product_code || p.product_article_no || prodObj?.p_code || prodObj?.p_article_no || (typeof p.sd_product_id === 'object' ? (p.sd_product_id?.p_code || p.sd_product_id?.p_article_no) : (p.sd_product_id || p.product_id || p.articleNo || `P-${idx + 1}`));
        const desc = p.product_name || p.description || prodObj?.p_description || prodObj?.p_name || p.sd_description || p.sh_remarks || p.order_description || '-';
        const ordQty = parseFloat(p.sh_order_quantity ?? p.orderedQuantity ?? p.order_quantity ?? p.ordered_qty ?? 0) || 0;
        const schedQty = parseFloat(p.sh_sheduled_quantity ?? p.quantity ?? p.scheduled_qty ?? p.sd_quantity ?? p.scheduled_quantity ?? 0) || 0;
        const availQty = parseFloat(p.availableQuantity ?? p.pending_quantity ?? p.unscheduled_qty ?? (ordQty > 0 ? ordQty : schedQty)) || 0;
        const uom = p.uom || prodObj?.p_uom?.uom_name || prodObj?.p_uom?.name || p.sd_uom || 'Mtrs';
        return {
          id: p.id || idx + 1,
          productId: p.product_id || prodObj?.id || p.id,
          articleNo: artNo,
          description: desc,
          orderedQuantity: ordQty,
          scheduledQuantity: schedQty,
          availableQuantity: availQty,
          uom: uom,
          raw: p
        };
      });
    }
    if (schedule.sh_product_id) {
      const prodId = typeof schedule.sh_product_id === 'object' ? schedule.sh_product_id.id : schedule.sh_product_id;
      const prodObj = fullProducts.find((p: any) => String(p.id) === String(prodId));
      return [{
        id: 1,
        productId: prodId,
        articleNo: prodObj?.p_article_no || prodObj?.p_code || String(prodId),
        description: prodObj?.p_description || prodObj?.p_name || '',
        orderedQuantity: Number(schedule.sh_order_quantity || 0),
        scheduledQuantity: Number(schedule.sh_sheduled_quantity || 0),
        availableQuantity: Number(schedule.sh_order_quantity || 0),
        uom: prodObj?.p_uom?.uom_name || prodObj?.p_uom?.name || 'PCS'
      }];
    }
    return [];
  }, [schedule, fullProducts]);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/schedule')}>Distribution Schedule</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{scheduleCode}</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/store/schedule')} 
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button 
            onClick={() => navigate('/store/schedule')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Distribution Schedule
                </span>
                <span className="text-xs text-slate-400">Created on {formatDateDisplay(scheduleDate)}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {scheduleCode}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
                <p className="text-slate-500 dark:text-slate-400">
                  Customer: <span className="font-bold text-slate-800 dark:text-slate-200">{customerName}</span>
                </p>
                {orderNo && orderNo !== '-' && (
                  <>
                    <span className="text-slate-300 dark:text-slate-600">•</span>
                    <p className="text-slate-500 dark:text-slate-400">
                      Order Reference: <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{orderNo}</span>
                    </p>
                  </>
                )}
              </div>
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
                            <p className="text-xs text-slate-400 font-semibold">Customer</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{customerName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Order Reference</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{orderNo}</p>
                          </div>
                        </div>

                        {customerPoNo && (
                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Customer PO No</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{customerPoNo}</p>
                            </div>
                          </div>
                        )}

                        {storeName && (
                          <div className="flex items-center gap-3">
                            <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Store Location</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{storeName}</p>
                            </div>
                          </div>
                        )}

                        {salesPersonName && (
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Sales Person</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{salesPersonName}</p>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Schedule Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{formatDateDisplay(scheduleDate)}</p>
                          </div>
                        </div>

                        {supplierScheduleDate && supplierScheduleDate !== '-' && (
                          <div className="flex items-center gap-3">
                            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Supplier Schedule Date</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{formatDateDisplay(supplierScheduleDate)}</p>
                            </div>
                          </div>
                        )}

                        {schedule.sh_remarks && (
                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Remarks</p>
                              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 italic">{schedule.sh_remarks}</p>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-3">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Status</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 capitalize">{statusName}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Scheduled Line Items
                        </h4>
                        <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
                          <span>Total Items: <strong className="text-slate-900 dark:text-white">{schedule.total_products || items.length}</strong></span>
                          <span>•</span>
                          <span>Scheduled Qty: <strong className="text-slate-900 dark:text-white">{(Number(schedule.sh_sheduled_quantity || items.reduce((s: number, i: any) => s + (i.scheduledQuantity || 0), 0))).toFixed(2)}</strong></span>
                        </div>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article / Product Code</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Ordered Qty</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Available Qty</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Scheduled Qty</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">UOM</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.length > 0 ? items.map((item: any, idx: number) => {
                            return (
                              <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{String(item.articleNo)}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{String(item.description)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-600 dark:text-slate-400 text-xs font-mono">{Number(item.orderedQuantity).toFixed(2)}</TableCell>
                                <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400 text-xs font-mono">{Number(item.availableQuantity).toFixed(2)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{Number(item.scheduledQuantity).toFixed(2)}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs font-bold">{String(item.uom)}</TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>

                    <EntityAttachments
                      entityType="store_schedule"
                      entityId={id}
                      readOnly
                      title="Schedule Attachments"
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
                  stageType="schedule"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeScheduleDetail', id], ['storeSchedules']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
