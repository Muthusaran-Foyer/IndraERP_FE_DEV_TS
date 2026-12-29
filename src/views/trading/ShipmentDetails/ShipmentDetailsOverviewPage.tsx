import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import React, { useState } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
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
  ChevronRight,
  MapPin,
  Ship,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { resolveTrackingUrl } from '@/utils/trackingUtils';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';

const mockItems = [
  { id: '1', articleNo: 'ART-2094', description: 'Stainless Steel Fasteners Grade A4', quantity: 5000, uom: 'PCS' }
];

import { useQuery, useQueries } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { productCatalogService } from '@/services/config/productCatalogService';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


const resolveRecordPath = (stageCode: string, record: any) => {
  const code = stageCode.toLowerCase();
  const id = record.id || record.record_id || record.record_pk || record.pk;
  if (!id) return null;

  if (code.includes('enquiry')) {
    return `/trading/enquiry/overview/${id}`;
  } else if (code.includes('customer_offer') || code.includes('customeroffer') || code.includes('quotation') || code.includes('offer')) {
    if (code.includes('supplier')) {
      return `/trading/supplier-offer/overview/${id}`;
    }
    return `/trading/customer-offer/overview/${id}`;
  } else if (code.includes('supplier_offer') || code.includes('supplieroffer')) {
    return `/trading/supplier-offer/overview/${id}`;
  } else if (code.includes('customer_order') || code.includes('customerorder') || code.includes('order')) {
    return `/trading/customer-order/overview/${id}`;
  } else if (code.includes('supplier_po') || code.includes('supplierpo') || code.includes('purchase_order') || code.includes('po')) {
    return `/trading/supplier-po/overview/${id}`;
  } else if (code.includes('price_list') || code.includes('pricelist')) {
    return `/trading/price-list/overview/${id}`;
  } else if (code.includes('packing_list') || code.includes('packinglist')) {
    return `/trading/packing-list/overview/${id}`;
  } else if (code.includes('schedule')) {
    return `/trading/schedule/overview/${id}`;
  } else if (code.includes('shipment') || code.includes('despatch') || code.includes('delivery')) {
    return `/trading/shipment-details/overview/${id}`;
  } else if (code.includes('invoice') || code.includes('proforma')) {
    return `/trading/invoice-one-one/overview/${id}`;
  }
  return null;
};

const getRecordName = (record: any) => {
  if (!record) return 'Document';
  return (
    record.enquiry_number ||
    record.offer_number ||
    record.po_number ||
    record.invoice_number ||
    record.order_number ||
    record.packing_list_number ||
    record.shipment_number ||
    record.code ||
    record.number ||
    record.e_code ||
    record.po_code ||
    record.invoice_code ||
    record.order_code ||
    record.name ||
    record.title ||
    `ID: ${record.id || record.record_id || record.pk || 'N/A'}`
  );
};

const getStatusStyles = (status: string, recordExists: boolean) => {
  const s = status?.toLowerCase() || '';
  if (recordExists || s === 'completed' || s === 'approved' || s === 'ordered' || s === 'dispatched') {
    return {
      dot: 'bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950/30',
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/30 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/20',
      badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
    };
  }
  if (s === 'active' || s === 'pending' || s === 'current' || s === 'in progress') {
    return {
      dot: 'bg-blue-500 ring-4 ring-blue-100 dark:ring-blue-950/30',
      text: 'text-blue-700 dark:text-blue-400',
      bg: 'bg-blue-50/50 dark:bg-blue-950/10 border-blue-100 dark:border-blue-900/30 hover:bg-blue-100/50 dark:hover:bg-blue-900/20',
      badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
    };
  }
  return {
    dot: 'bg-slate-300 ring-4 ring-slate-100 dark:ring-slate-800/40',
    text: 'text-slate-500 dark:text-slate-400',
    bg: 'bg-slate-50/30 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800/50 hover:bg-slate-100/30 dark:hover:bg-slate-800/30',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-400'
  };
};

export default function TradingShipmentDetailsOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const { data: shipmentData, isLoading: isLoadingShipment } = useQuery({
    queryKey: ['tradingShipment', id],
    queryFn: () => tradingShipmentService.getShipmentById(id as string),
    enabled: !!id,
  });

  // Extract the actual shipment object from response format
  const loadedShipment = shipmentData
    ? (Array.isArray(shipmentData?.data) ? shipmentData.data[0] : (shipmentData?.data || shipmentData))
    : null;
  const rawShipment = loadedShipment || {};
  const autogenCode = React.useMemo(
    () =>
      resolveDocumentTransactionCode(
        loadedShipment,
        [loadedShipment?.s_code, loadedShipment?.shipment_code, loadedShipment?.code],
        id
      ),
    [loadedShipment, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingShipmentWorkflow', autogenCode],
    queryFn: () => apiClient.get<any>(`/api/tradingapp/transaction-workflow/${autogenCode}/`, {
      params: { type: 'shipment' }
    }),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'shipment', loadedShipment);

  const shipment = {
    id: rawShipment.id || id || '1',
    etd: rawShipment.s_etd ? new Date(rawShipment.s_etd).toLocaleDateString('en-GB') : 'N/A',
    eta: rawShipment.s_eta ? new Date(rawShipment.s_eta).toLocaleDateString('en-GB') : 'N/A',
    code: rawShipment.s_code || id || 'N/A',
    customerName: rawShipment.s_cust_sup?.com_name || rawShipment.s_cust_sup?.com_displayname || rawShipment.customerName || 'N/A',
    supplierName: rawShipment.s_supplier_id?.com_name || rawShipment.s_supplier_id?.com_displayname || rawShipment.supplierName || 'N/A',
    orderNo: rawShipment.s_order_code || rawShipment.orderNo || 'N/A',
    invoiceNo: rawShipment.s_inv_no || rawShipment.invoiceNo || 'N/A',
    blNo: rawShipment.s_bl_no || rawShipment.blNo || 'N/A',
    vesselName: rawShipment.s_mother_vessel || rawShipment.s_fleeder_vessel || rawShipment.vesselName || 'N/A',
    transporterName: rawShipment.transporterName || 'N/A',
    status: resolveTradingApprovalStatus(rawShipment)
  };

  const shipmentItemsRaw = Array.isArray(rawShipment.TblShipmentDetailsTrading)
    ? rawShipment.TblShipmentDetailsTrading.filter((item: any) => parseFloat(item.sd_quantity || '0') > 0)
    : [];

  const productQueries = useQueries({
    queries: shipmentItemsRaw.map((item: any) => ({
      queryKey: ['product', item.sd_product_id],
      queryFn: () => productCatalogService.getProductById(item.sd_product_id),
      enabled: !!item.sd_product_id,
      staleTime: 1000 * 60 * 5,
    }))
  });

  const shipmentItems = shipmentItemsRaw.map((item: any, index: number) => {
    const productQuery = productQueries[index];
    const queryData = productQuery.data as any;
    const productData = Array.isArray(queryData?.data) ? queryData.data[0] : (queryData?.data || queryData || {});

    return {
      id: item.id,
      articleNo: productData.product_code || productData.p_code || item.sd_product_id?.product_code || item.sd_product_id || '-',
      description: productData.product_name || productData.p_name || productData.name || item.sd_product_id?.product_name || (productQuery.isLoading ? 'Loading...' : '-'),
      quantity: parseFloat(item.sd_quantity || '0'),
      uom: productData.uom || productData.unit || productData.p_uom?.uom_name || item.sd_product_id?.uom || 'PCS'
    };
  });

  const displayItems = shipmentItems;


  const handleTrackContainer = () => {
    const url = resolveTrackingUrl(rawShipment);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      toast.info('No tracking URL configured for this vessel/container.');
    }
  };

  if (isLoadingShipment) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: primaryColor }}></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col">
      <div className="space-y-8 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top back/breadcrumb row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
          <div className="space-y-1 text-left">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/shipment-details">Trading Shipments</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Shipment</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Shipment Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/shipment-details')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
            </Button>
          </div>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-3 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
              <div className="text-left">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md" style={{ color: primaryColor }}>
                    Shipment Details
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">ETD: {shipment.etd} &rarr; ETA: {shipment.eta}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {shipment.code}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{shipment.customerName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(shipment.status)
                  )}>
                    {shipment.status}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => setEmailModalOpen(true)}
                    className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
                  >
                    <Mail className="h-4 w-4" /> Send Email
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/shipment-details/edit/${shipment.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit Shipment
                  </Button>
                  <Button
                    size="lg"
                    onClick={handleTrackContainer}
                    className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 gap-2 rounded-full px-6 transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Ship className="h-4 w-4" /> Track container
                  </Button>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-2">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
                      isActive ? "text-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    {tab === 'APPROVAL_STATUS' ? 'APPROVAL STATUS' : tab}
                    {tab === 'APPROVAL_STATUS' && approvalData?.current_status === 'PENDING' && (
                      <span className={cn("h-2 w-2 rounded-full", approvalData?.can_approve ? "bg-blue-500 animate-pulse" : "bg-amber-500")} />
                    )}
                    {isActive && (
                      <motion.div
                        layoutId="activeTabIndicator"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4">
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
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Shipping Specifications</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{shipment.customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Supplier Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{shipment.supplierName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">ETA / ETD Dates</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                ETD: {shipment.etd} | ETA: {shipment.eta}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">B/L Number</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{shipment.blNo}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Vessel</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                {shipment.vesselName}
                              </p>
                            </div>
                          </div>

                          {String(rawShipment?.comments || '').trim() && (
                            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                              <p className="text-xs text-slate-400 font-semibold mb-1">Comments</p>
                              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap bg-white dark:bg-slate-950 p-2.5 rounded border border-slate-200 dark:border-slate-800">
                                {String(rawShipment.comments).trim()}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Shipped Items
                          </h4>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Description</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              <TableHead className="dark:text-slate-350">UOM</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {displayItems.length > 0 ? displayItems.map((item) => (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{item.articleNo}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.uom}</TableCell>
                              </TableRow>
                            )) : (
                              <TableRow>
                                <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-500">
                                  No shipped items found for this shipment.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      <EntityAttachments
                        entityType="trading_shipment"
                        entityId={id}
                        readOnly
                        title="Shipment Attachments"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isLoadingShipment} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblshipmentheadertrading"
                      objectId={String(shipment?.id || id || '')}
                      objectRepr={String((shipment as any)?.sh_code || (shipment as any)?.code || (shipment as any)?.sh_shipment_no || '')}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="shipment"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingShipment', id], ['tradingShipments']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
      <DocumentEmailModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        docType="Shipment"
        moduleLabel="Trading"
        docCode={shipment.code}
        partyLabel="Customer"
        partyName={shipment.customerName !== 'N/A' ? shipment.customerName : ''}
        companyId={typeof rawShipment?.s_cust_sup === 'object' ? rawShipment.s_cust_sup?.id : rawShipment?.s_cust_sup}
        defaultToEmails={typeof rawShipment?.s_cust_sup === 'object' && rawShipment.s_cust_sup?.com_email ? [rawShipment.s_cust_sup.com_email] : []}
        summaryRows={[
          { label: 'Shipment Code', value: shipment.code || '-' },
          { label: 'B/L No', value: shipment.blNo || '-' },
          { label: 'ETD', value: shipment.etd || '-' },
          { label: 'ETA', value: shipment.eta || '-' },
          { label: 'Vessel', value: shipment.vesselName || '-' },
          { label: 'Status', value: shipment.status || '-' },
        ]}
        primaryColor={primaryColor}
      />
    </div>
  );
}
