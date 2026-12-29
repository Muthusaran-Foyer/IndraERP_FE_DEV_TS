import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  ArrowLeft,
  FileText,
  User,
  Calendar,
  MapPin,
  Tag,
  X,
  Edit3,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  File,
  ChevronRight,
  UserCheck,
  Info,
  Ban,
  Printer
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { NavLink } from 'react-router-dom';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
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

export default function TradingEnquiryOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const { data: enquiryData, isLoading } = useQuery({
    queryKey: ['tradingEnquiry', id],
    queryFn: () => tradingEnquiryService.getTradingEnquiryById(id!),
    enabled: !!id,
  });

  const { data: dropdownsData } = useDropdownsQuery();

  const products = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData]);

  const rawEnquiry = React.useMemo(() => {
    if (!enquiryData) return null;
    const data = enquiryData.data !== undefined ? enquiryData.data : enquiryData;
    if (data && typeof data === 'object' && Array.isArray(data.results)) {
      return data.results[0] || null;
    }
    if (Array.isArray(data)) {
      return data[0] || null;
    }
    return data;
  }, [enquiryData]);

  const autogenCode = React.useMemo(
    () => resolveDocumentTransactionCode(rawEnquiry, [rawEnquiry?.e_code, rawEnquiry?.enquiry_code, rawEnquiry?.code], id),
    [rawEnquiry, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingEnquiryWorkflow', autogenCode],
    queryFn: () => tradingEnquiryService.getTransactionWorkflow(autogenCode!),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'enquiry', rawEnquiry);

  const enquiry = React.useMemo(() => {
    if (!rawEnquiry) return null;
    const customer = rawEnquiry.e_customer_id;
    const contact = rawEnquiry.e_contact_id;
    const salesRep = rawEnquiry.e_sales_person;

    const customerName = typeof customer === 'object' && customer !== null
      ? (customer.com_name || customer.com_displayname || 'N/A')
      : (typeof customer === 'number' || typeof customer === 'string' ? `Customer #${customer}` : 'N/A');

    const contactPerson = typeof contact === 'object' && contact !== null
      ? `${contact.first_name || ''} ${contact.last_name || ''}`.trim()
      : (typeof contact === 'number' || typeof contact === 'string' ? `Contact #${contact}` : 'N/A');

    const contactNumber = typeof contact === 'object' && contact !== null
      ? (contact.mobile || contact.phone || 'N/A')
      : 'N/A';

    const salesPerson = typeof salesRep === 'object' && salesRep !== null
      ? (salesRep.display_name || salesRep.username || 'N/A')
      : (typeof salesRep === 'number' || typeof salesRep === 'string' ? `Rep #${salesRep}` : 'N/A');

    const approvalStatus = resolveTradingApprovalStatus(rawEnquiry);

    return {
      id: rawEnquiry.id,
      enquiryCode: rawEnquiry.e_code,
      enquiryDate: rawEnquiry.e_date ? new Date(rawEnquiry.e_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '',
      customerName,
      contactPerson,
      contactNumber,
      salesPerson,
      status: approvalStatus,
      items: rawEnquiry.TblEnquiryheaderindetailsTrading || [],
      attachments: [
        { name: 'mileta_fabric_spec.pdf', url: '#', size: '1.2 MB' },
        { name: 'packaging_design.png', url: '#', size: '920 KB' }
      ]
    };
  }, [rawEnquiry]);

  const approvalFlowState = React.useMemo(() => {
    return getTradingApprovalFlowState(rawEnquiry);
  }, [rawEnquiry]);

  const resolvedItems = React.useMemo(() => {
    if (!enquiry || !enquiry.items) return [];
    return enquiry.items.map((item: any) => {
      const isObj = typeof item.ed_product_id === 'object' && item.ed_product_id !== null;
      const productId = isObj ? item.ed_product_id.id : item.ed_product_id;
      const resolvedProduct = products.find((p: any) => p.id === productId || String(p.id) === String(productId));

      const prodObj = isObj ? item.ed_product_id : resolvedProduct;
      const isNonProduct = item.ed_product_type === 'non_product' || (!productId && Boolean(item.ed_product_name));
      const uomVal =
        item.ed_uom ||
        prodObj?.p_uom?.uom_name ||
        prodObj?.p_uom?.name ||
        prodObj?.uom_name ||
        prodObj?.p_packing_quantity_uom ||
        (isNonProduct ? '-' : 'PCS');

      const pkgVal =
        item.ed_package ||
        (prodObj?.p_packing_quantity !== undefined && prodObj?.p_packing_quantity !== null
          ? String(prodObj.p_packing_quantity)
          : (prodObj?.p_packing_quantity_uom || prodObj?.p_packing_type?.name || prodObj?.packing_type_name || (isNonProduct ? '-' : 'Box')));

      return {
        ...item,
        isNonProduct,
        productTypeLabel: isNonProduct ? 'Non-Product' : 'Regular Product',
        productCode: isNonProduct ? '-' : (isObj ? item.ed_product_id.p_code : (resolvedProduct?.p_code || resolvedProduct?.code || 'N/A')),
        productName: isNonProduct ? (item.ed_product_name || '-') : (isObj ? item.ed_product_id.p_name : (resolvedProduct?.p_name || resolvedProduct?.name || 'N/A')),
        productUom: uomVal,
        productPacking: pkgVal,
      };
    });
  }, [enquiry?.items, products]);


  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-transparent rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Enquiry Overview...</span>
      </div>
    );
  }

  if (!enquiry) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Enquiry not found</p>
        <Button onClick={() => navigate('/trading/enquiry')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
      </div>
    );
  }

  const getStampStyle = (status: string) => {
    return getTradingApprovalStampStyle(status);
  };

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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/enquiry">Enquiry</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Enquiry</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Trading Enquiry Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/enquiry')}
              className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
            </Button>
          </div>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-3 md:p-4 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 pr-0 md:pr-10">
              <div className="text-left">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md shrink-0" style={{ color: primaryColor }}>
                    Enquiry Details
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full shrink-0">Created on {enquiry.enquiryDate}</span>
                </div>
                <h1 className="text-xl sm:text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-1.5 sm:mb-2">
                  {enquiry.enquiryCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{enquiry.customerName}</span></p>
                </div>
              </div>

              {/* Status Stamp Badge */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-2 md:mt-0 w-full md:w-auto justify-between md:justify-end">
                <div className="relative group shrink-0">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-xs sm:text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getStampStyle(enquiry.status)
                  )}>
                    {enquiry.status}
                  </div>
                </div>

                {/* Actions Button Block */}
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {approvalFlowState.canCancel && (
                    <Button
                      variant="outline"
                      onClick={() => setCancelDialogOpen(true)}
                      className="border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 gap-1.5 rounded-full px-4 sm:px-5 text-xs sm:text-sm font-bold shadow-sm"
                    >
                      <Ban className="h-4 w-4" /> Cancel Enquiry
                    </Button>
                  )}

                  {approvalFlowState.isEditAllowed && (
                    <Button
                      onClick={() => navigate(`/trading/enquiry/edit/${enquiry.id}`)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 rounded-full px-4 sm:px-5 text-xs sm:text-sm font-bold shadow-sm"
                    >
                      <Edit3 className="h-4 w-4" /> Edit Enquiry
                    </Button>
                  )}

                  {(enquiry.status?.toLowerCase().includes('approv')) && (
                    <Button
                      size="lg"
                      onClick={() => navigate('/trading/customer-offer/create', { state: { enquiryId: enquiry.id } })}
                      className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 gap-2 rounded-full px-5 sm:px-6 text-xs sm:text-sm font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                      Create Offer
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    onClick={() => {
                      if (approvalFlowState.isPending) {
                        toast.error("Printing is restricted while enquiry is pending approval.");
                        return;
                      }
                      window.print();
                    }}
                    className={cn(
                      "gap-1.5 rounded-full px-3.5 sm:px-4 text-xs sm:text-sm font-bold border-slate-200 dark:border-slate-700",
                      enquiry.status === 'Pending' && "text-slate-400"
                    )}
                  >
                    <Printer className="h-4 w-4 text-slate-500" /> Print
                  </Button>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex items-center gap-3 sm:gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-3 sm:pt-4 overflow-x-auto no-scrollbar scrollbar-none -mx-1 px-1 sm:mx-0 sm:px-0">
              {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-xs sm:text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap",
                      isActive ? "text-primary border-b-2 border-primary" : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                    style={isActive ? { borderColor: primaryColor, color: primaryColor } : {}}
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

          {/* Tab Panel Content */}
          <div className="p-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >

                {activeTab === 'OVERVIEW' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">

                    {/* Left Column: Metadata details card */}
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Document Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{enquiry.customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <UserCheck className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Contact Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.contactPerson || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Enquiry Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.enquiryDate}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Sales Person</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{enquiry.salesPerson || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Type / Classification</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Standard Trading Enquiry</p>
                            </div>
                          </div>
                        </div>
                      </div>

                    </div>

                    {/* Right Columns: Items Table, Alerts, Notes */}
                    <div className="lg:col-span-2 space-y-6">

                      {/* Status Alert Notification Block */}
                      {(enquiry.status?.toLowerCase().includes('approv')) && (
                        <div className="flex gap-3 p-4 rounded-xl border border-emerald-200/50 bg-emerald-50/30 dark:bg-emerald-950/10 text-emerald-800 dark:text-emerald-300">
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                          <div>
                            <p className="text-sm font-semibold">{enquiry.status?.toLowerCase().includes('auto') ? 'Auto Approved' : 'Enquiry Approved'}</p>
                            <p className="text-xs opacity-90 mt-0.5">This enquiry is approved and ready for quoting/offers.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status?.toLowerCase() === 'pending' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                          <div>
                            <p className="text-sm font-semibold">Approval Pending</p>
                            <p className="text-xs opacity-90 mt-0.5">This enquiry is currently pending approval.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status === 'Cancelled' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-rose-200/50 bg-rose-50/30 dark:bg-rose-950/10 text-rose-800 dark:text-rose-300">
                          <X className="h-5 w-5 shrink-0 text-rose-500 border border-rose-500 rounded-full" />
                          <div>
                            <p className="text-sm font-semibold">Cancelled Enquiry</p>
                            <p className="text-xs opacity-90 mt-0.5">This enquiry has been marked as inactive/cancelled. No further modifications are expected.</p>
                          </div>
                        </div>
                      )}

                      {enquiry.status === 'Rejected' && (
                        <div className="flex gap-3 p-4 rounded-xl border border-rose-200/50 bg-rose-50/30 dark:bg-rose-950/10 text-rose-800 dark:text-rose-300">
                          <X className="h-5 w-5 shrink-0 text-rose-500 border border-rose-500 rounded-full" />
                          <div>
                            <p className="text-sm font-semibold">Enquiry Rejected</p>
                            <p className="text-xs opacity-90 mt-0.5">This enquiry has been rejected and requires no further action.</p>
                          </div>
                        </div>
                      )}

                      {/* Table of items */}
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4" style={{ color: primaryColor }} /> Requested Articles
                          </h4>
                        </div>
                        <div className="overflow-x-auto w-full custom-scrollbar">
                          <Table className="min-w-[650px] w-full">
                            <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                              <TableRow className="dark:border-slate-800">
                                <TableHead className="dark:text-slate-350">Product Type</TableHead>
                                <TableHead className="dark:text-slate-350">Article No</TableHead>
                                <TableHead className="dark:text-slate-350">Product Name</TableHead>
                                <TableHead className="dark:text-slate-350">Description</TableHead>
                                <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                                <TableHead className="dark:text-slate-350">UOM</TableHead>
                                <TableHead className="dark:text-slate-350">Package</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {resolvedItems && resolvedItems.length > 0 ? (
                                resolvedItems.map((item: any) => (
                                  <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                    <TableCell className="text-xs whitespace-nowrap">
                                      <span className={cn(
                                        "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border",
                                        item.isNonProduct
                                          ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800"
                                          : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800"
                                      )}>
                                        {item.productTypeLabel}
                                      </span>
                                    </TableCell>
                                    <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{item.productCode || '-'}</TableCell>
                                    <TableCell className="font-medium text-slate-900 dark:text-white text-xs">{item.productName || '-'}</TableCell>
                                    <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.ed_description || item.productName || '-'}</TableCell>
                                    <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{(parseFloat(item.ed_quantity) || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 3 })}</TableCell>
                                    <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.productUom}</TableCell>
                                    <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{item.productPacking}</TableCell>
                                  </TableRow>
                                ))
                              ) : (
                                <TableRow>
                                  <TableCell colSpan={7} className="text-center py-6 text-slate-500 text-sm">No items found</TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </div>

                      {/* Notes block */}
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Internal Memo / Notes</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                          Trading enquiry requires fast turnaround. Standard delivery timeline required is 4-6 weeks from confirmation date. Double check stock quantities before offer generation.
                        </p>
                      </div>

                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || isLoading} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-2 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblenquiryheadertrading"
                      objectId={String(rawEnquiry?.id || enquiry?.id || id || '')}
                      objectRepr={enquiry?.enquiryCode}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="enquiry"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingEnquiry', id], ['tradingEnquiries']]}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

        </Card>

        {/* Cancel Confirmation Dialog */}
        <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
          <AlertDialogContent className="dark:bg-slate-900 dark:border-slate-800">
            <AlertDialogHeader>
              <AlertDialogTitle className="dark:text-white flex items-center gap-2">
                <Ban className="h-5 w-5 text-amber-500" /> Cancel Trading Enquiry
              </AlertDialogTitle>
              <AlertDialogDescription className="dark:text-slate-400">
                Are you sure you want to cancel enquiry{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {enquiry.enquiryCode}
                </span>
                ? The approval status will be set to <span className="font-bold text-amber-600">CANCELLED</span>, allowing you to edit and update it.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel
                disabled={isCancelling}
                onClick={() => setCancelDialogOpen(false)}
                className="dark:border-slate-800 dark:hover:bg-slate-800 dark:text-slate-300"
              >
                Back
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={isCancelling}
                onClick={async () => {
                  try {
                    setIsCancelling(true);
                    await tradingEnquiryService.updateTradingEnquiry(id || enquiry.id, {
                      approvalstatus: 'CANCELLED'
                    });
                    toast.success("Enquiry cancelled successfully! It is now unlocked for editing.");
                    queryClient.invalidateQueries({ queryKey: ['tradingEnquiry', id] });
                    queryClient.invalidateQueries({ queryKey: ['documentApprovalStatus'] });
                    setCancelDialogOpen(false);
                  } catch (err: any) {
                    toast.error(err?.message || "Failed to cancel enquiry");
                  } finally {
                    setIsCancelling(false);
                  }
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
