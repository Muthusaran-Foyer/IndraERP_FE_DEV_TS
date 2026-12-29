import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  Truck,
  Loader2,
  Edit,
  Printer,
  Mail,
  Building2,
  Package,
  CheckCircle2,
  FileCheck,
  ChevronRight,
  Ship,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { resolveTrackingUrl } from '@/utils/trackingUtils';
import { motion, AnimatePresence } from 'motion/react';
import { useShipmentStore } from '@/store/useShipmentStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { EmailShipmentModal } from '@/components/store/EmailShipmentModal';
import { useQuery } from '@tanstack/react-query';
import { storeShipmentService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreShipmentOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { shipments } = useShipmentStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  // Single shipment query: calls /api/storeapp/tbldespatchheaderstore/?id=${id}
  const { data: shipmentDetailRes, isLoading: isShipmentLoading } = useQuery({
    queryKey: ['storeShipmentDetail', id],
    queryFn: async () => {
      if (!id) return null;
      return await storeShipmentService.getById(id);
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const storeShipment = shipments.find(s => String(s.id) === String(id) || s.shipmentCode === id);
  const loadedShipment = shipmentDetailRes || (!isShipmentLoading ? storeShipment : null);
  const rawShipment = loadedShipment || {};
  const autogenCode =
    resolveDocumentTransactionCode(
      loadedShipment,
      [rawShipment.d_code, rawShipment.s_code, rawShipment.shipment_number, rawShipment.shipmentCode, rawShipment.code],
      id
    ) || id;

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeShipmentTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeShipmentService.getTransactionWorkflow(autogenCode, 'shipment');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'shipment', loadedShipment);

  const formatDate = (dateVal: any) => {
    if (!dateVal) return '-';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? String(dateVal) : d.toLocaleDateString('en-GB').replace(/\//g, '-');
  };

  // Field resolvers directly from the shipment header payload (no extra dropdown APIs)
  const customerName = useMemo(() => {
    const rawCust = rawShipment.d_customer_id || rawShipment.customer_id;
    if (rawCust && typeof rawCust === 'object') {
      return rawCust.com_name || rawCust.com_displayname || rawCust.name || rawCust.company_name || '-';
    }
    if (rawCust) {
      return rawShipment.customer_name || rawShipment.customerName || (typeof rawCust === 'string' && isNaN(Number(rawCust)) ? rawCust : `Customer #${rawCust}`);
    }
    return rawShipment.customer_name || rawShipment.customerName || '-';
  }, [rawShipment]);

  const salesPersonName = useMemo(() => {
    const rawSp = rawShipment.d_sales_person || rawShipment.sales_person;
    if (rawSp && typeof rawSp === 'object') {
      return rawSp.display_name || rawSp.username || rawSp.name || rawSp.first_name || '-';
    }
    if (rawSp) {
      return rawShipment.sales_person_name || rawShipment.salesPerson || (typeof rawSp === 'string' && isNaN(Number(rawSp)) ? rawSp : `User #${rawSp}`);
    }
    return rawShipment.sales_person_name || rawShipment.salesPerson || '-';
  }, [rawShipment]);

  const storeLocationName = useMemo(() => {
    const rawStore = rawShipment.d_store_id || rawShipment.store_id;
    if (rawStore && typeof rawStore === 'object') {
      return rawStore.sm_name || rawStore.store_name || rawStore.name || '-';
    }
    return rawShipment.d_delivery_from || rawShipment.store_name || rawShipment.storeName || (rawStore ? `Store #${rawStore}` : '-');
  }, [rawShipment]);

  const orderReferenceCode = useMemo(() => {
    const ord = rawShipment.d_order_id || rawShipment.order_id;
    if (ord && typeof ord === 'object') {
      return ord.mo_code || ord.order_code || ord.so_code || (ord.id ? `ORD-${ord.id}` : '-');
    }
    if (ord) return String(ord).startsWith('ORD-') || String(ord).startsWith('SO-') ? String(ord) : `ORD-${ord}`;
    return rawShipment.orderCode || rawShipment.order_code || '-';
  }, [rawShipment]);

  const scheduleReferenceCode = useMemo(() => {
    const sch = rawShipment.d_supplier_schedule_id || rawShipment.d_schedule_id || rawShipment.schedule_id;
    if (sch && typeof sch === 'object') {
      return sch.sh_code || sch.schedule_code || (sch.id ? `SCH-${sch.id}` : '-');
    }
    if (sch) return String(sch).startsWith('SCH-') ? String(sch) : `SCH-${sch}`;
    return rawShipment.scheduleCode || rawShipment.schedule_code || '-';
  }, [rawShipment]);

  const forwarderName = useMemo(() => {
    const fwd = rawShipment.forwarder || rawShipment.d_transporter_name;
    if (fwd && typeof fwd === 'object') {
      return fwd.forwarder_name || fwd.name || '-';
    }
    return rawShipment.d_transporter_name || rawShipment.transporterName || '-';
  }, [rawShipment]);

  const rawDetails = rawShipment.TblMasterProductinTblDespatchdetailsStore ||
    rawShipment.TblDespatchdetailsStore ||
    rawShipment.despatch_details ||
    rawShipment.items ||
    rawShipment.details ||
    [];

  const shipmentItems = useMemo(() => {
    return (Array.isArray(rawDetails) ? rawDetails : []).map((det: any, idx: number) => {
      const prodRaw = (det.dd_product_id !== undefined && det.dd_product_id !== null && det.dd_product_id !== 0)
        ? det.dd_product_id
        : (det.product_id ?? det.product ?? det.articleNo);
      const prodObj = typeof prodRaw === 'object' && prodRaw !== null ? prodRaw : null;

      const articleNo = det.dd_article_no || prodObj?.p_article_no || prodObj?.p_code || prodObj?.pm_product_code || det.articleNo || (typeof prodRaw === 'string' && prodRaw !== '[object Object]' ? prodRaw : `ART-${idx + 1}`);
      const productName = det.dd_description || prodObj?.p_name || det.productName || prodObj?.p_description || prodObj?.pm_product_name || '-';
      const uom = det.dd_uom || prodObj?.p_uom?.uom_name || prodObj?.p_uom?.name || (typeof prodObj?.p_uom === 'string' ? prodObj.p_uom : 'PCS');
      const orderQty = Number(det.dd_order_quantity ?? det.orderQuantity ?? det.order_qty ?? 0);
      const shipmentQty = Number(det.dd_despatch_quantity ?? det.shipmentQuantity ?? det.quantity ?? 1);
      const orderCode = det.dd_order_code || det.orderCode || orderReferenceCode || '-';

      return {
        id: String(det.id || idx + 1),
        articleNo,
        productName,
        orderCode,
        orderQty,
        shipmentQty,
        uom,
      };
    });
  }, [rawDetails, orderReferenceCode]);

  const totalDespatchQty = shipmentItems.reduce((sum, item) => sum + item.shipmentQty, 0);

  const shipment = {
    id: String(rawShipment.id || id || ''),
    shipmentCode: rawShipment.d_code || rawShipment.shipmentCode || rawShipment.code || (id ? `S-SHP-${id}` : '-'),
    shipmentDate: formatDate(rawShipment.d_despatch_date || rawShipment.created_date),
    customerName,
    salesPerson: salesPersonName,
    storeLocation: storeLocationName,
    orderCode: orderReferenceCode,
    scheduleCode: scheduleReferenceCode,
    modeOfTransport: rawShipment.d_mode_of_transport || rawShipment.modeOfTransport || 'Road',
    vehicleNo: rawShipment.d_vechile_no || rawShipment.vehicleNo || '-',
    transporterName: forwarderName,
    deliveryFrom: rawShipment.d_delivery_from || storeLocationName,
    deliveryTo: rawShipment.d_delivery_to || rawShipment.deliveryTo || '-',
    remarks: rawShipment.d_remarks || rawShipment.remarks || '-',
    comments: rawShipment.comments || '',
    status: resolveApprovalStatus(rawShipment) || 'Auto Approved',
    items: shipmentItems,
  };

  const handleTrackContainer = () => {
    const url = resolveTrackingUrl(rawShipment);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      toast.info('No tracking URL configured for this vessel/carrier.');
    }
  };

  if (isShipmentLoading && !shipmentDetailRes) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading store shipment #{id} details...</p>
      </div>
    );
  }

  if (!isShipmentLoading && !rawShipment.id && !rawShipment.d_code) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 p-6">
        <div className="p-3 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
          <Truck className="h-8 w-8" />
        </div>
        <div className="text-center space-y-1">
          <h3 className="text-lg font-bold text-slate-900">Shipment Not Found</h3>
          <p className="text-xs text-slate-500">Could not find store shipment record for ID: <span className="font-mono font-bold text-slate-700">{id}</span></p>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate('/store/shipment')}
          className="gap-2 text-xs font-bold uppercase tracking-wider"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Shipments
        </Button>
      </div>
    );
  }

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500 text-left">
      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 min-w-0">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0" onClick={() => navigate('/store/shipment')}>Shipments</span>
          <ChevronRight className="h-3 w-3 shrink-0" />
          <span className="text-slate-900 dark:text-white font-medium truncate">{shipment.shipmentCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/shipment')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 h-8 px-2.5 text-xs sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to list
        </Button>
      </div>

      {/* Main Container Card */}
      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        {/* Hero Header Section */}
        <div className="p-4 sm:p-6 md:p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/shipment')}
            className="absolute top-3 right-3 sm:top-6 sm:right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 pr-8 sm:pr-10">
            <div className="text-left min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Store Shipment
                </span>
                <span className="text-xs text-slate-400 font-medium">Created on {shipment.shipmentDate}</span>
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3 break-all">
                {shipment.shipmentCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-semibold break-words">
                Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{shipment.customerName}</span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
              <StatusStamp status={shipment.status} size="md" />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/store/shipment/edit/${id}`)}
                  className="gap-1.5 rounded-full px-3.5 sm:px-5 text-xs sm:text-sm font-bold shadow-sm border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Edit className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-600" /> Edit Shipment
                </Button>

                <Button
                  size="sm"
                  onClick={handleTrackContainer}
                  className="gap-1.5 rounded-full px-3.5 sm:px-4 text-xs sm:text-sm font-bold shadow-sm bg-primary hover:bg-primary/90 text-white cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Ship className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Track container
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/store/shipment/print/${id}`)}
                  className="gap-1.5 rounded-full px-3.5 sm:px-4 text-xs sm:text-sm font-bold border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-indigo-600" /> Print
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEmailModalOpen(true)}
                  className="gap-1.5 rounded-full px-3.5 sm:px-4 text-xs sm:text-sm font-bold border-slate-200 dark:border-slate-700 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                >
                  <Mail className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Email Customer
                </Button>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex gap-4 sm:gap-6 mt-5 sm:mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-4 sm:pt-6 overflow-x-auto no-scrollbar">
            {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
              const labels: Record<string, string> = {
                OVERVIEW: 'Overview',
                TRANSACTION: 'Transaction',
                HISTORY: 'History',
                APPROVAL_STATUS: 'APPROVAL STATUS',
              };
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "pb-2 text-xs sm:text-sm font-bold tracking-wider relative transition-colors duration-200 cursor-pointer uppercase flex items-center gap-2 whitespace-nowrap shrink-0",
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

        {/* Tab Body */}
        <div className="p-4 sm:p-6 md:p-8">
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
                  {/* Top 4 KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                      <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Line Items</span>
                        <Package className="h-4 w-4 text-blue-500" />
                      </div>
                      <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                        {shipmentItems.length}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Products in Despatch
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                      <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Total Despatch Qty</span>
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      </div>
                      <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 font-mono">
                        {totalDespatchQty.toLocaleString()}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Shipped Units
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                      <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Transport Mode</span>
                        <Truck className="h-4 w-4 text-amber-500" />
                      </div>
                      <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                        {shipment.modeOfTransport}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold truncate">
                        Vehicle: {shipment.vehicleNo}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                      <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                        <span>Warehouse</span>
                        <Building2 className="h-4 w-4 text-purple-500" />
                      </div>
                      <div className="text-lg font-black text-slate-900 dark:text-white truncate">
                        {shipment.storeLocation}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-semibold">
                        Order Ref: {shipment.orderCode}
                      </div>
                    </div>
                  </div>

                  {/* Main Grid: Left Metadata & Right Articles */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8">
                    {/* Left Column: Metadata (1 col) */}
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/60 dark:bg-slate-900/40 rounded-xl p-5 border border-slate-200/70 dark:border-slate-800 space-y-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/60 dark:border-slate-800 pb-2">
                          Shipment Details
                        </h3>

                        <div className="space-y-3.5 text-xs">
                          <div>
                            <p className="text-slate-400 font-semibold">Document No</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono text-sm">{shipment.shipmentCode}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Customer</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 uppercase">{shipment.customerName}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Sales Representative</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{shipment.salesPerson}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Store / Warehouse</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{shipment.storeLocation}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Order Reference</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono">{shipment.orderCode}</p>
                          </div>

                          {shipment.scheduleCode !== '-' && (
                            <div>
                              <p className="text-slate-400 font-semibold">Schedule Reference</p>
                              <p className="font-bold text-slate-800 dark:text-slate-200 font-mono">{shipment.scheduleCode}</p>
                            </div>
                          )}

                          <div>
                            <p className="text-slate-400 font-semibold">Mode of Transport</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{shipment.modeOfTransport}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Vehicle No</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200 font-mono">{shipment.vehicleNo}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Transporter / Forwarder</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{shipment.transporterName}</p>
                          </div>

                          <div>
                            <p className="text-slate-400 font-semibold">Dispatch Route</p>
                            <p className="font-bold text-slate-800 dark:text-slate-200">
                              {shipment.deliveryFrom} → {shipment.deliveryTo}
                            </p>
                          </div>

                          {shipment.remarks && shipment.remarks !== '-' && (
                            <div>
                              <p className="text-slate-400 font-semibold">Remarks & Instructions</p>
                              <p className="text-slate-700 dark:text-slate-300 italic bg-white dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800 mt-1">
                                {shipment.remarks}
                              </p>
                            </div>
                          )}

                          {String(shipment.comments || '').trim() && (
                            <div>
                              <p className="text-slate-400 font-semibold">Comments</p>
                              <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap bg-white dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800 mt-1">
                                {String(shipment.comments).trim()}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Shipped Articles (2 cols) */}
                    <div className="lg:col-span-2 space-y-6">
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                            <FileCheck className="h-4 w-4" style={{ color: primaryColor }} />
                            Shipped Articles ({shipmentItems.length})
                          </h4>
                          <span className="text-xs text-slate-400 font-semibold font-mono">
                            Total Qty: {totalDespatchQty.toLocaleString()}
                          </span>
                        </div>

                        {/* Mobile Card View for Shipped Articles */}
                        <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                          {shipmentItems.length === 0 ? (
                            <div className="text-center text-xs text-slate-400 py-8 italic">
                              No shipped articles recorded for this shipment.
                            </div>
                          ) : (
                            shipmentItems.map((item, idx) => (
                              <div key={item.id || idx} className="p-3.5 space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-slate-900 dark:text-white font-mono">
                                    #{idx + 1} · {item.articleNo}
                                  </span>
                                  <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    {item.orderCode}
                                  </span>
                                </div>
                                <p className="font-medium text-slate-700 dark:text-slate-300 leading-snug">
                                  {item.productName}
                                </p>
                                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span>Order: <strong className="font-mono text-slate-700 dark:text-slate-200">{item.orderQty.toLocaleString()}</strong></span>
                                  <span>Despatch: <strong className="font-mono text-emerald-700 dark:text-emerald-400">{item.shipmentQty.toLocaleString()} {item.uom}</strong></span>
                                </div>
                              </div>
                            ))
                          )}
                          {shipmentItems.length > 0 && (
                            <div className="p-3.5 bg-slate-100/80 dark:bg-slate-900/80 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                              <span className="uppercase tracking-wider">Total Despatched</span>
                              <span className="font-mono text-emerald-700 dark:text-emerald-400">{totalDespatchQty.toLocaleString()}</span>
                            </div>
                          )}
                        </div>

                        <div className="hidden md:block overflow-x-auto">
                          <Table>
                            <TableHeader className="bg-slate-50/50 dark:bg-slate-900/50">
                              <TableRow className="text-[11px] font-bold text-slate-500 dark:text-slate-400 dark:border-slate-800">
                                <TableHead className="w-12 text-center">#</TableHead>
                                <TableHead>Article No</TableHead>
                                <TableHead>Description / Product</TableHead>
                                <TableHead>Order Code</TableHead>
                                <TableHead className="text-right">Order Qty</TableHead>
                                <TableHead className="text-right font-black text-emerald-700 dark:text-emerald-400">Despatch Qty</TableHead>
                                <TableHead className="text-center">UOM</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {shipmentItems.map((item, idx) => (
                                <TableRow key={item.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/30 text-xs dark:border-slate-800">
                                  <TableCell className="text-center font-bold text-slate-400 font-mono">{idx + 1}</TableCell>
                                  <TableCell className="font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap">
                                    {item.articleNo}
                                  </TableCell>
                                  <TableCell className="font-medium text-slate-700 dark:text-slate-300">
                                    {item.productName}
                                  </TableCell>
                                  <TableCell className="font-mono text-slate-600 dark:text-slate-400 font-semibold">
                                    {item.orderCode}
                                  </TableCell>
                                  <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">
                                    {item.orderQty.toLocaleString()}
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-black text-slate-900 dark:text-white bg-slate-50/50 dark:bg-slate-900/30">
                                    {item.shipmentQty.toLocaleString()}
                                  </TableCell>
                                  <TableCell className="text-center font-bold text-slate-500 font-mono text-[11px]">
                                    {item.uom}
                                  </TableCell>
                                </TableRow>
                              ))}

                              {shipmentItems.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={7} className="text-center text-xs text-slate-400 py-8 italic">
                                    No shipped articles recorded for this shipment.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>

                            {shipmentItems.length > 0 && (
                              <tfoot>
                                <TableRow className="bg-slate-100/80 dark:bg-slate-900/80 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200">
                                  <TableCell colSpan={4} className="text-right uppercase tracking-wider font-extrabold">
                                    Total Despatched:
                                  </TableCell>
                                  <TableCell className="text-right font-mono">
                                    {shipmentItems.reduce((s, i) => s + i.orderQty, 0).toLocaleString()}
                                  </TableCell>
                                  <TableCell className="text-right font-mono font-black text-emerald-700 dark:text-emerald-400">
                                    {totalDespatchQty.toLocaleString()}
                                  </TableCell>
                                  <TableCell></TableCell>
                                </TableRow>
                              </tfoot>
                            )}
                          </Table>
                        </div>
                      </div>
                    </div>

                    <EntityAttachments
                      entityType="store_shipment"
                      entityId={id}
                      readOnly
                      title="Shipment Attachments"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'TRANSACTION' && (
                <div className="py-8 max-w-4xl mx-auto">
                  <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Store Shipment Lifecycle</h3>
                  <StoreTransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tbldespatchheaderstore"
                    objectId={shipment.id ? String(shipment.id) : String(id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="shipment"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeShipmentDetail', id], ['storeShipments']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      <EmailShipmentModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        shipmentData={shipment}
      />
    </div>
  );
}