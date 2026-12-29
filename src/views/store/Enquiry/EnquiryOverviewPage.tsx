import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  ChevronRight,
  UserCheck,
  Loader2,
  Edit3,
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
import { useStoreEnquiryStore } from '@/store/useStoreEnquiryStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { storeEnquiryService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
import { EmailCustomerModal } from '@/components/store/EmailCustomerModal';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreEnquiryOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enquiries, fetchEnquiries } = useStoreEnquiryStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const { data: dropdownsData } = useDropdownsQuery();

  const products = useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const customers = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    return Array.isArray(compRes) ? compRes : compRes?.data || compRes?.results || [];
  }, [dropdownsData?.compRes]);

  const salesPersons = useMemo(() => {
    const spRes = dropdownsData?.spRes;
    return Array.isArray(spRes) ? spRes : spRes?.data || spRes?.results || [];
  }, [dropdownsData?.spRes]);

  // Fetch Store Enquiry Detail by ID
  const { data: enquiryDetailRes, isLoading: isEnquiryLoading, refetch } = useQuery({
    queryKey: ['storeEnquiryDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeEnquiryService.getById(id);
      return res?.data?.data || res?.data || res;
    },
    enabled: !!id,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    fetchEnquiries(true);
    refetch();
  }, [id, fetchEnquiries, refetch]);

  const storeEnquiry = enquiries.find(e => String(e.id) === String(id) || e.enquiryCode === id);
  const singleItem = Array.isArray(enquiryDetailRes) ? enquiryDetailRes[0] : (enquiryDetailRes?.results ? enquiryDetailRes.results[0] : enquiryDetailRes);

  const loadedEnqRecord = singleItem || storeEnquiry;
  const rawEnq = loadedEnqRecord || {};
  const autogenCode = useMemo(
    () =>
      resolveDocumentTransactionCode(
        loadedEnqRecord,
        [rawEnq.e_code, rawEnq.enquiry_code, rawEnq.enquiryCode, rawEnq.code],
        id
      ) || rawEnq.e_code || id,
    [loadedEnqRecord, rawEnq.e_code, rawEnq.enquiry_code, rawEnq.enquiryCode, rawEnq.code, id]
  );

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeEnquiryTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeEnquiryService.getTransactionWorkflow(autogenCode, 'enquiry');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'enquiry', loadedEnqRecord);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const formatDate = (dateVal: any) => {
    if (!dateVal) return '-';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? String(dateVal) : d.toLocaleDateString('en-GB');
  };

  const enquiry = useMemo(() => {
    const customerIdVal = String(rawEnq.e_customer_id?.id || (typeof rawEnq.e_customer_id === 'number' || typeof rawEnq.e_customer_id === 'string' ? rawEnq.e_customer_id : '') || '');
    const matchedCustomer = customerIdVal ? customers.find((c: any) => String(c.id || c.value || c.c_id) === customerIdVal) : null;
    const customerName =
      rawEnq.e_customer_id?.com_displayname ||
      rawEnq.e_customer_id?.com_name ||
      matchedCustomer?.label ||
      matchedCustomer?.com_name ||
      matchedCustomer?.com_displayname ||
      matchedCustomer?.company_name ||
      matchedCustomer?.name ||
      (typeof rawEnq.e_customer_id === 'string' && isNaN(Number(rawEnq.e_customer_id)) ? rawEnq.e_customer_id : rawEnq.customerName) ||
      (customerIdVal ? `Customer #${customerIdVal}` : '-');

    const contactPerson =
      [rawEnq.e_contact_id?.first_name, rawEnq.e_contact_id?.last_name].filter(Boolean).join(' ') ||
      rawEnq.e_contact_id?.name ||
      rawEnq.contactPerson ||
      '-';

    const contactNumber =
      rawEnq.e_contact_id?.mobile ||
      rawEnq.e_contact_id?.phone ||
      rawEnq.e_customer_id?.com_mobile ||
      rawEnq.e_customer_id?.com_phone ||
      rawEnq.contactNumber ||
      '-';

    const enquiryDate = formatDate(rawEnq.e_date || rawEnq.enquiryDate || rawEnq.created_date);

    const salesPersonIdVal = String(rawEnq.e_sales_person?.id || (typeof rawEnq.e_sales_person === 'number' || typeof rawEnq.e_sales_person === 'string' ? rawEnq.e_sales_person : '') || '');
    const matchedSalesPerson = salesPersonIdVal ? salesPersons.find((s: any) => String(s.id || s.value) === salesPersonIdVal) : null;
    const salesPerson =
      rawEnq.e_sales_person?.username ||
      rawEnq.e_sales_person?.display_name ||
      matchedSalesPerson?.label ||
      matchedSalesPerson?.display_name ||
      matchedSalesPerson?.username ||
      matchedSalesPerson?.name ||
      (typeof rawEnq.e_sales_person === 'string' && isNaN(Number(rawEnq.e_sales_person)) ? rawEnq.e_sales_person : rawEnq.salesPerson) ||
      '-';

    const entryType =
      rawEnq.e_type === 2
        ? 'Inter-store Transfer'
        : rawEnq.e_type === 1
          ? 'Customer Enquiry'
          : 'General';

    const status = resolveApprovalStatus(rawEnq);

    const articles =
      rawEnq.TblEnquiryheaderindetailsStore ||
      rawEnq.TblEnquiryheaderindetailsTrading ||
      rawEnq.items ||
      rawEnq.details ||
      [];

    return {
      id: String(rawEnq.id || id || ''),
      enquiryCode: rawEnq.e_code || rawEnq.enquiryCode || rawEnq.code || '-',
      enquiryDate,
      customerName,
      contactPerson,
      contactNumber,
      salesPerson,
      entryType,
      status,
      articles,
      is_rfq_generated: rawEnq.is_rfq_generated || rawEnq.is_rfq,
      is_offer: rawEnq.is_offer,
      is_mail_sent: rawEnq.is_mail_sent || rawEnq.is_mail || rawEnq.is_email_sent,
      raw: rawEnq
    };
  }, [rawEnq, id, customers, salesPersons]);

  const items = enquiry.articles;

  if (isEnquiryLoading && !rawEnq.id) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading store enquiry details...</p>
      </div>
    );
  }

  if (!rawEnq.id && !isEnquiryLoading) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Store Enquiry not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/enquiry')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Store Enquiries
        </Button>
      </div>
    );
  }

  const { isEditAllowed, canCancel, isPending } = getStoreApprovalFlowState(rawEnq || enquiry);
  const isEditDisabled = !isEditAllowed;

  return (
    <div className="p-2 sm:p-4 md:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/enquiry')}>Store Enquiries</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{enquiry.enquiryCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/enquiry')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-4 sm:p-6 md:p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/enquiry')}
            className="absolute top-3 right-3 sm:top-6 sm:right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 pr-0 md:pr-10">
            <div className="text-left">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-650 dark:bg-slate-800 dark:text-slate-300 rounded shrink-0">
                  {enquiry.entryType}
                </span>
                <span className="text-xs text-slate-400 font-medium shrink-0">Date: {enquiry.enquiryDate}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {enquiry.enquiryCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Customer: <span className="font-semibold text-slate-700 dark:text-slate-350">{enquiry.customerName}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-6 mt-3 md:mt-0 w-full md:w-auto justify-between md:justify-end">
              <StatusStamp status={enquiry.status} size="md" />

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {canCancel && (
                  <Button
                    variant="outline"
                    onClick={() => setCancelDialogOpen(true)}
                    className="border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 gap-1.5 rounded-full px-4 sm:px-5 text-xs sm:text-sm font-bold shadow-sm"
                  >
                    <Ban className="h-4 w-4" /> Cancel Enquiry
                  </Button>
                )}

                <Button
                  disabled={isEditDisabled}
                  onClick={() => {
                    if (isEditDisabled) {
                      if (isPending) {
                        toast.error("Editing is restricted while enquiry is pending approval. Cancel the enquiry to make edits.");
                      } else {
                        toast.error("Enquiry is approved. Cancel the enquiry to make edits.");
                      }
                      return;
                    }
                    navigate(`/store/enquiry/edit/${enquiry.id}`);
                  }}
                  className={cn(
                    "gap-1.5 rounded-full px-4 sm:px-5 text-xs sm:text-sm font-bold shadow-sm transition-all",
                    isEditDisabled
                      ? "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed border border-slate-200 dark:border-slate-700 opacity-60 hover:bg-slate-100"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  )}
                >
                  <Edit3 className="h-4 w-4" /> Edit Enquiry
                </Button>

                {(enquiry.status === 'Approved' || enquiry.status === 'Approval' || enquiry.status === 'Auto Approved' || enquiry.status === 'Autoapproval' || enquiry.status === 'Auto Approval') && (
                  <Button
                    size="lg"
                    onClick={() => navigate(`/store/customer-offer/create?enquiryId=${enquiry.id || enquiry.enquiryCode}`)}
                    className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 gap-2 rounded-full px-5 sm:px-6 text-xs sm:text-sm font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    Create Offer
                  </Button>
                )}

                <Button
                  variant="outline"
                  onClick={() => {
                    if (enquiry.status === 'Pending') {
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

          <div className="flex items-center gap-3 sm:gap-6 mt-6 sm:mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-4 sm:pt-6 overflow-x-auto no-scrollbar scrollbar-none -mx-1 px-1 sm:mx-0 sm:px-0">
            {(['OVERVIEW', 'TRANSACTION', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "pb-2 text-xs sm:text-sm font-bold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap",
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

        <div className="p-3.5 sm:p-6 md:p-8">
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Document Metadata</h3>
                      <div className="space-y-4">
                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Document No</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono truncate">{enquiry.enquiryCode}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Customer Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{enquiry.customerName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <UserCheck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Contact Person</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{enquiry.contactPerson}</p>
                          </div>
                        </div>


                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Enquiry Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {enquiry.enquiryDate}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Sales Person</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{enquiry.salesPerson}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Type / Classification</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{enquiry.entryType}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-3 sm:p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Requested Articles
                        </h4>
                      </div>
                      <div className="overflow-x-auto w-full custom-scrollbar">
                        <Table className="min-w-[650px] w-full">
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350 font-bold">Product Type</TableHead>
                              <TableHead className="dark:text-slate-350 font-bold">Article No / Product</TableHead>
                              <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                              <TableHead className="text-right dark:text-slate-350 font-bold">Quantity</TableHead>
                              <TableHead className="dark:text-slate-350 font-bold">UOM</TableHead>
                              <TableHead className="dark:text-slate-350 font-bold">Packaging</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {items.map((item: any, idx: number) => {
                              const isObj = typeof item.ed_product_id === 'object' && item.ed_product_id !== null;
                              const prodId = String(
                                (isObj ? (item.ed_product_id.id || item.ed_product_id.p_id) : item.ed_product_id) ||
                                item.articleNo ||
                                ''
                              );
                              const isNonProduct = item.ed_product_type === 'non_product' || (!prodId && Boolean(item.ed_product_name));
                              const matchedProd = products.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
                              const prodObj = isObj ? item.ed_product_id : (typeof item.ed_pid === 'object' && item.ed_pid !== null ? item.ed_pid : matchedProd);

                              const articleNo = isNonProduct
                                ? (item.ed_product_name || '-')
                                : (prodObj?.p_article_no || prodObj?.p_code || matchedProd?.p_article_no || matchedProd?.p_code || (prodId && isNaN(Number(prodId)) ? prodId : (matchedProd?.p_name ? `${prodId} - ${matchedProd.p_name}` : item.articleNo || (prodId ? `Product #${prodId}` : '-'))) || '-');
                              const description = item.ed_description || prodObj?.p_description || prodObj?.p_name || matchedProd?.p_description || matchedProd?.description || item.description || '-';
                              const qty = parseFloat(item.ed_quantity || item.quantity || 0).toLocaleString();
                              const uom = item.ed_uom || prodObj?.p_uom?.uom_name || prodObj?.p_uom?.name || (typeof prodObj?.p_uom === 'string' ? prodObj.p_uom : '') || matchedProd?.p_uom?.uom_name || matchedProd?.uom_name || item.uom || (isNonProduct ? '-' : 'PCS');
                              const packaging = item.ed_package || prodObj?.p_packing_quantity_uom || (typeof prodObj?.p_packing_type === 'object' ? prodObj?.p_packing_type?.name : prodObj?.p_packing_type) || (prodObj?.p_packing_quantity ? String(prodObj.p_packing_quantity) : '') || item.ed_packaging || (isNonProduct ? '-' : 'Standard');

                              return (
                                <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="text-xs whitespace-nowrap">
                                    <span className={cn(
                                      "inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border",
                                      isNonProduct
                                        ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800"
                                        : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800"
                                    )}>
                                      {isNonProduct ? 'Non-Product' : 'Regular Product'}
                                    </span>
                                  </TableCell>
                                  <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{articleNo}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{description}</TableCell>
                                  <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{qty}</TableCell>
                                  <TableCell className="text-slate-500 dark:text-slate-400 text-xs font-bold">{uom}</TableCell>
                                  <TableCell className="text-slate-500 dark:text-slate-400 text-xs font-bold">{packaging}</TableCell>
                                </TableRow>
                              );
                            })}
                            {items.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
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
                    modelName="TblEnquiryheaderstore"
                    objectId={String(enquiry?.id || id || '')}
                    objectRepr={enquiry?.enquiryCode}
                    showControls={false}
                    showModuleColumn={false}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="enquiry"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeEnquiryDetail', id], ['storeEnquiries']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      <GenerateRFQModal
        isOpen={rfqModalOpen}
        onClose={() => setRfqModalOpen(false)}
        enquiry={enquiry}
      />

      <EmailCustomerModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        orderData={enquiry}
        sourceType="enquiry"
      />

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent className="dark:bg-slate-900 dark:border-slate-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="dark:text-white flex items-center gap-2">
              <Ban className="h-5 w-5 text-amber-500" /> Cancel Store Enquiry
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
                  const targetId = id || enquiry.id;
                  try {
                    await storeEnquiryService.patch(targetId, { approvalstatus: 'CANCELLED' });
                  } catch {
                    await storeEnquiryService.update(targetId, { approvalstatus: 'CANCELLED' });
                  }
                  toast.success("Enquiry cancelled successfully! It is now unlocked for editing.");
                  useStoreEnquiryStore.getState().invalidateCache();
                  queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
                  queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail', String(targetId)] });
                  queryClient.invalidateQueries({ queryKey: ['storeEnquiry', String(targetId)] });
                  queryClient.invalidateQueries({ queryKey: ['documentApprovalStatus'] });
                  queryClient.removeQueries({ queryKey: ['storeEnquiry', String(targetId)] });
                  queryClient.removeQueries({ queryKey: ['storeEnquiryDetail', String(targetId)] });
                  fetchEnquiries(true);
                  refetch();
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
  );
}
