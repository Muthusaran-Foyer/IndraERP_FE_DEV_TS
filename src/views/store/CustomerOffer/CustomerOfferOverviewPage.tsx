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
  Tag,
  X,
  Edit3,
  Download,
  AlertTriangle,
  Info,
  CheckCircle2,
  Clock,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  Truck,
  Package,
  Mail,
  Loader2,
  Link2,
  ExternalLink,
  Layers,
  ArrowRight,
  FileQuestion
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStoreCustomerOfferStore } from '@/store/useStoreCustomerOfferStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery } from '@tanstack/react-query';
import { storeCustomerOfferService, storeEnquiryService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
import { EmailCustomerModal } from '@/components/store/EmailCustomerModal';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { getCurrencySymbol } from '@/utils/currencyUtils';

export default function StoreCustomerOfferOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { offers } = useStoreCustomerOfferStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const { data: dropdownsData } = useDropdownsQuery();

  // Fetch Customer Offer Detail by ID
  const { data: offerDetailRes, isLoading: isOfferLoading } = useQuery({
    queryKey: ['storeCustomerOfferDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeCustomerOfferService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always'
  });

  const rawOffer = offerDetailRes || offers.find(o => String(o.id) === id || o.quotationCode === id);
  const autogenCode = useMemo(
    () =>
      resolveDocumentTransactionCode(
        rawOffer,
        [rawOffer?.q_code, rawOffer?.quotationCode, rawOffer?.offer_code, rawOffer?.code],
        id
      ) || rawOffer?.q_code || rawOffer?.quotationCode || id,
    [rawOffer, id]
  );

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeCustomerOfferTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeCustomerOfferService.getTransactionWorkflow(autogenCode, 'customer_offer');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'customer_offer', rawOffer);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const offer = useMemo(() => {
    if (!rawOffer) return null;

    const customerObj = rawOffer.q_customer_id || rawOffer.customer_id || rawOffer.com_id;
    const salesPersonObj = rawOffer.q_sales_person || rawOffer.sales_person;
    const paymentTermObj = rawOffer.q_payment_terms || rawOffer.q_payment_term_id || rawOffer.payment_terms || rawOffer.paymentTerms || rawOffer.payment_terms_id;
    const deliveryTermObj = rawOffer.q_delivery_terms || rawOffer.q_delivery_term_id || rawOffer.delivery_terms || rawOffer.deliveryTerms || rawOffer.destination;
    const currencyObj = rawOffer.q_currency_code || rawOffer.q_currency_id || rawOffer.q_currency || rawOffer.qh_currency_code || rawOffer.qh_currency || rawOffer.currency_symbol || rawOffer.currency_code || rawOffer.currency_id || rawOffer.currency;
    const enquiryObj = rawOffer.q_enquiry_id || rawOffer.enquiry_id || rawOffer.q_enquiry_no;

    const customerName = typeof customerObj === 'object' && customerObj !== null
      ? (customerObj.com_name || customerObj.com_displayname || customerObj.name || '-')
      : (rawOffer.customerName || rawOffer.customer_name || (typeof customerObj === 'string' ? customerObj : '-'));

    const salesPerson = typeof salesPersonObj === 'object' && salesPersonObj !== null
      ? (salesPersonObj.username || salesPersonObj.display_name || salesPersonObj.first_name || '-')
      : (rawOffer.salesPerson || rawOffer.sales_person || (typeof salesPersonObj === 'string' ? salesPersonObj : '-'));

    const ptList = Array.isArray(dropdownsData?.ptRes) ? dropdownsData?.ptRes : dropdownsData?.ptRes?.data || [];
    let paymentTerms = '-';
    if (typeof paymentTermObj === 'object' && paymentTermObj !== null) {
      paymentTerms = paymentTermObj.pt_name || paymentTermObj.term_name || paymentTermObj.name || paymentTermObj.payment_term || '-';
    } else if (paymentTermObj) {
      const matchedPt = ptList.find((p: any) => String(p.id) === String(paymentTermObj) || p.pt_name === paymentTermObj || p.name === paymentTermObj || p.code === paymentTermObj);
      if (matchedPt) {
        paymentTerms = matchedPt.pt_name || matchedPt.name || matchedPt.term_name || String(paymentTermObj);
      } else if (isNaN(Number(paymentTermObj))) {
        paymentTerms = String(paymentTermObj);
      } else {
        paymentTerms = rawOffer.paymentTerms || String(paymentTermObj);
      }
    } else if (rawOffer.paymentTerms) {
      paymentTerms = rawOffer.paymentTerms;
    }

    let deliveryTerms = '-';
    if (typeof deliveryTermObj === 'object' && deliveryTermObj !== null) {
      deliveryTerms = deliveryTermObj.dt_name || deliveryTermObj.term_name || deliveryTermObj.name || '-';
    } else if (typeof deliveryTermObj === 'string' && deliveryTermObj) {
      deliveryTerms = deliveryTermObj;
    } else if (rawOffer.deliveryTerms || rawOffer.destination) {
      deliveryTerms = rawOffer.deliveryTerms || rawOffer.destination;
    }

    const curList = Array.isArray(dropdownsData?.curRes) ? dropdownsData?.curRes : dropdownsData?.curRes?.data || [];
    let currency = 'INR';
    if (typeof currencyObj === 'object' && currencyObj !== null) {
      currency = currencyObj.currency_code || currencyObj.code || currencyObj.name || 'INR';
    } else if (currencyObj) {
      const matchedCur = curList.find((c: any) => String(c.id) === String(currencyObj) || c.currency_code === currencyObj || c.code === currencyObj || c.name === currencyObj);
      currency = matchedCur ? (matchedCur.currency_code || matchedCur.code || matchedCur.name) : String(currencyObj);
    } else if (rawOffer.currency) {
      currency = rawOffer.currency;
    }
    const currencySymbol = getCurrencySymbol(currencyObj || currency, curList);

    let enquiryId: any = null;
    let enquiryCode = '-';
    if (typeof enquiryObj === 'object' && enquiryObj !== null) {
      enquiryCode = enquiryObj.e_code || enquiryObj.enquiryCode || enquiryObj.code || String(enquiryObj.id || '-');
      enquiryId = enquiryObj.id || null;
    } else if (rawOffer.q_enquiry_no) {
      enquiryCode = String(rawOffer.q_enquiry_no);
      enquiryId = rawOffer.q_enquiry_id || rawOffer.q_enquiry_no;
    } else if (rawOffer.enquiryCode) {
      enquiryCode = rawOffer.enquiryCode;
      enquiryId = rawOffer.q_enquiry_id || rawOffer.enquiry_id;
    } else if (enquiryObj) {
      enquiryCode = String(enquiryObj);
      enquiryId = enquiryObj;
    }

    let offerDate = '-';
    const rawOfferDate = rawOffer.q_date || rawOffer.offerDate || rawOffer.created_date;
    if (rawOfferDate) {
      const parsed = new Date(rawOfferDate);
      offerDate = !isNaN(parsed.getTime()) ? parsed.toLocaleDateString('en-GB') : String(rawOfferDate);
    }

    let validUntil = '-';
    const rawValidity = rawOffer.q_validity_date || rawOffer.validity_date || rawOffer.valid_until || rawOffer.validUntil;
    if (rawValidity) {
      const parsed = new Date(rawValidity);
      validUntil = !isNaN(parsed.getTime()) ? parsed.toLocaleDateString('en-GB') : String(rawValidity);
    } else if (rawOffer.q_validity_days || rawOffer.validity_days) {
      const days = Number(rawOffer.q_validity_days || rawOffer.validity_days);
      if (rawOfferDate) {
        const baseDate = new Date(rawOfferDate);
        if (!isNaN(baseDate.getTime())) {
          const calcDate = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          validUntil = calcDate.toLocaleDateString('en-GB');
        } else {
          validUntil = `${days} Days`;
        }
      } else {
        validUntil = `${days} Days`;
      }
    }

    const items = rawOffer.TblQuotationheaderinQuotationdetailsStore || rawOffer.items || rawOffer.details || [];

    const calculatedTotal = Array.isArray(items) && items.length > 0
      ? items.reduce((sum: number, item: any) => {
          const p = Number(item.qd_unit_price || item.unitPrice || item.price || 0);
          const q = Number(item.qd_quantity || item.quantity || 0);
          const d = Number(item.qd_catalog_price_type || item.discountPercentage || 0);
          const lineTotal = q * p;
          return sum + (lineTotal - (lineTotal * (d / 100)));
        }, 0)
      : Number(rawOffer.q_total_amount || rawOffer.q_total_value || rawOffer.totalValue || 0);

    return {
      id: rawOffer.id || id,
      quotationCode: rawOffer.q_code || rawOffer.quotationCode || '-',
      offerDate,
      validUntil,
      customerName,
      customerObj,
      salesPerson,
      salesPersonObj,
      paymentTerms,
      deliveryTerms,
      currency,
      currencySymbol,
      enquiryCode,
      enquiryId,
      totalValue: calculatedTotal,
      approvalStatus: resolveApprovalStatus(rawOffer),
      is_rfq_generated: Boolean(rawOffer.is_rfq_generated || rawOffer.is_rfq || (rawOffer as any)?.is_rfq_generated === 'true'),
      is_mail_sent: Boolean(rawOffer.is_mail_sent || rawOffer.is_mail || rawOffer.is_email_sent),
      TblQuotationheaderinQuotationdetailsStore: items,
      items,
      raw: rawOffer,
    };
  }, [rawOffer, id, dropdownsData]);

  const linkedEnquiryTarget = offer?.enquiryId || (offer?.enquiryCode !== '-' ? offer?.enquiryCode : null);
  const hasLinkedEnquiry = Boolean(
    linkedEnquiryTarget &&
    linkedEnquiryTarget !== '-' &&
    linkedEnquiryTarget !== 'null' &&
    linkedEnquiryTarget !== 'undefined'
  );

  const { data: linkedEnquiryRaw, isLoading: isLinkedEnquiryLoading } = useQuery({
    queryKey: ['storeEnquiryDetail', linkedEnquiryTarget],
    queryFn: async () => {
      if (!linkedEnquiryTarget) return null;
      try {
        const res = await storeEnquiryService.getById(String(linkedEnquiryTarget));
        return res?.data || res;
      } catch (e) {
        console.error('Failed to fetch linked enquiry details', e);
        return null;
      }
    },
    enabled: hasLinkedEnquiry,
    staleTime: 60000,
  });

  const linkedEnquiry = useMemo(() => {
    if (!hasLinkedEnquiry) return null;
    const fetched = linkedEnquiryRaw?.data || linkedEnquiryRaw;
    const single = Array.isArray(fetched) ? fetched[0] : (fetched?.results ? fetched.results[0] : fetched);
    const obj = single || (typeof offer?.raw?.q_enquiry_id === 'object' ? offer.raw.q_enquiry_id : null);

    const targetId = obj?.id || offer?.enquiryId || offer?.enquiryCode;
    const rawCode = obj?.e_code || obj?.enquiryCode || obj?.code || (offer?.enquiryCode !== '-' ? offer?.enquiryCode : String(targetId));

    let date: string | null = null;
    const rawDate = obj?.e_date || obj?.enquiryDate || obj?.created_date;
    if (rawDate) {
      const parsed = new Date(rawDate);
      date = !isNaN(parsed.getTime()) ? parsed.toLocaleDateString('en-GB') : String(rawDate);
    }

    const items = obj?.TblEnquiryheaderindetailsStore || obj?.TblenquiryheaderinEnquirydetailsStore || obj?.TblEnquiryheaderindetails || obj?.items || obj?.details || [];

    const getStr = (val: any) => {
      if (!val) return null;
      if (typeof val === 'object') {
        return val.com_displayname || val.com_name || val.name || val.company_name;
      }
      return String(val);
    };

    const customerName = getStr(obj?.e_customer_id) || obj?.customerName || null;
    const entryType = obj?.e_type === 1 ? 'Internal Receipt' : (obj?.e_type === 2 ? 'External Purchase' : (obj?.e_type === 3 ? 'Inter-store Transfer' : (obj?.entryType || 'Store Enquiry')));
    const status = obj?.status || (obj?.e_status === 1 ? 'Ordered' : 'Open');

    return {
      id: targetId,
      code: String(rawCode),
      date,
      customerName,
      entryType,
      itemsCount: Array.isArray(items) ? items.length : 0,
      items: Array.isArray(items) ? items : [],
      status,
      raw: obj,
    };
  }, [hasLinkedEnquiry, linkedEnquiryRaw, offer]);

  const getStampStyle = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return 'border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-10deg]';
      case 'pending':
        return 'border-amber-500/80 text-amber-600 bg-amber-50/50 dark:bg-amber-950/20 rotate-[-6deg]';
      case 'rejected':
      case 'expired':
        return 'border-rose-500/80 text-rose-600 bg-rose-50/50 dark:bg-rose-950/20 rotate-[-12deg]';
      case 'draft':
      default:
        return 'border-slate-500/80 text-slate-600 bg-slate-50/50 dark:bg-slate-900/50 rotate-[-5deg]';
    }
  };

  const items = offer?.TblQuotationheaderinQuotationdetailsStore || offer?.items || [];

  if (isOfferLoading && !offer) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading customer offer details...</p>
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Customer Offer not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/customer-offer')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Customer Offers
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/customer-offer')}>Customer Offers</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{offer.quotationCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/customer-offer')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/customer-offer')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Customer Offer
                </span>
                <span className="text-xs text-slate-400">Created on {offer.offerDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {offer.quotationCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{offer.customerName}</span>
              </p>
            </div>

            <div className="flex items-center gap-6">
              <StatusStamp status={offer.approvalStatus} size="md" />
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Offer Metadata</h3>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Customer Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{offer.customerName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Sales Person</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{offer.salesPerson || '-'}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Offer Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{offer.offerDate}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Valid Until</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{offer.validUntil}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Payment Terms</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{offer.paymentTerms || '-'}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Delivery Terms</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{offer.deliveryTerms || '-'}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Linked Enquiry Card */}
                    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/50 backdrop-blur-md shadow-sm overflow-hidden text-left transition-all duration-300 hover:shadow-md hover:border-slate-300/80 dark:hover:border-slate-700/80">
                      {/* Card Header */}
                      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/70 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/30">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="h-7 w-7 rounded-lg flex items-center justify-center shadow-xs"
                            style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
                          >
                            <Link2 className="h-4 w-4" />
                          </div>
                          <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Linked Enquiry
                            </h3>
                          </div>
                        </div>

                        {hasLinkedEnquiry && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {linkedEnquiry?.status || 'Linked'}
                          </span>
                        )}
                      </div>

                      <div className="p-5 space-y-4">
                        {isLinkedEnquiryLoading && !linkedEnquiry ? (
                          <div className="py-4 flex items-center justify-center gap-2 text-slate-400 text-xs">
                            <Loader2 className="h-4 w-4 animate-spin text-primary" style={{ color: primaryColor }} />
                            <span>Loading linked enquiry details...</span>
                          </div>
                        ) : hasLinkedEnquiry && linkedEnquiry ? (
                          <>
                            {/* Main Reference Box */}
                            <div className="p-3.5 rounded-xl bg-gradient-to-br from-slate-50/90 to-slate-100/40 dark:from-slate-900/60 dark:to-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border shadow-xs"
                                  style={{
                                    backgroundColor: `${primaryColor}10`,
                                    borderColor: `${primaryColor}25`,
                                    color: primaryColor
                                  }}
                                >
                                  <FileText className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-extrabold font-mono text-slate-900 dark:text-white tracking-tight truncate">
                                      {linkedEnquiry.code.startsWith('ENQ') || isNaN(Number(linkedEnquiry.code))
                                        ? linkedEnquiry.code
                                        : `ENQ #${linkedEnquiry.code}`}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                    {linkedEnquiry.entryType || 'Store Enquiry Record'}
                                  </p>
                                </div>
                              </div>

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => navigate(`/store/enquiry/overview/${linkedEnquiry.id || offer.enquiryCode}`)}
                                className="h-8 px-3 gap-1.5 text-xs font-bold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs hover:border-primary/50 transition-colors shrink-0"
                                style={{ color: primaryColor }}
                              >
                                <span>View</span>
                                <ExternalLink className="h-3 w-3" />
                              </Button>
                            </div>

                            {/* Enquiry Details Grid */}
                            <div className="grid grid-cols-2 gap-2.5 pt-1">
                              {linkedEnquiry.date && (
                                <div className="p-2.5 rounded-lg bg-slate-50/60 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800/60">
                                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                                    <Calendar className="h-3 w-3 text-slate-400" />
                                    <span>Date</span>
                                  </div>
                                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
                                    {linkedEnquiry.date}
                                  </p>
                                </div>
                              )}

                              <div className="p-2.5 rounded-lg bg-slate-50/60 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800/60">
                                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                                  <Layers className="h-3 w-3 text-slate-400" />
                                  <span>Items</span>
                                </div>
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                  {linkedEnquiry.itemsCount > 0 ? `${linkedEnquiry.itemsCount} ${linkedEnquiry.itemsCount === 1 ? 'Line Item' : 'Line Items'}` : 'Details in Enquiry'}
                                </p>
                              </div>

                              {linkedEnquiry.customerName && (
                                <div className="col-span-2 p-2.5 rounded-lg bg-slate-50/60 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800/60">
                                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                                    <User className="h-3 w-3 text-slate-400" />
                                    <span>Customer</span>
                                  </div>
                                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                    {linkedEnquiry.customerName}
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Action Button */}
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => navigate(`/store/enquiry/overview/${linkedEnquiry.id || offer.enquiryCode}`)}
                              className="w-full h-9 gap-2 text-xs font-bold shadow-xs transition-all duration-200 group text-white"
                              style={{ backgroundColor: primaryColor }}
                            >
                              <span>Open Full Enquiry Overview</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                            </Button>
                          </>
                        ) : (
                          /* Empty state */
                          <div className="py-6 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
                            <div className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                              <FileQuestion className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">No Linked Enquiry</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                This customer offer was created without linking to an initial enquiry.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    {(offer.approvalStatus === 'Approved' || offer.approvalStatus === 'Approval' || offer.approvalStatus === 'Auto Approved' || offer.approvalStatus === 'Autoapproval' || offer.approvalStatus === 'Auto Approval') && (
                      <div className="flex gap-3 p-4 rounded-xl border border-emerald-200/50 bg-emerald-50/30 dark:bg-emerald-950/10 text-emerald-800 dark:text-emerald-300">
                        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
                        <div>
                          <p className="text-sm font-bold">Offer Approved by Customer</p>
                          <p className="text-xs font-semibold opacity-90 mt-0.5">This offer has been officially signed off and is eligible to be converted into a store customer order.</p>
                        </div>
                      </div>
                    )}

                    {offer.approvalStatus === 'Pending' && (
                      <div className="flex gap-3 p-4 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10 text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                        <div>
                          <p className="text-sm font-bold">Offer Under Review</p>
                          <p className="text-xs font-semibold opacity-90 mt-0.5">This proposal is currently in the review queue. Please coordinate with client for final response.</p>
                        </div>
                      </div>
                    )}

                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Offer Line Items
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{offer.currencySymbol || offer.currency} {offer.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </span>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Quantity</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Price/Unit</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item: any) => (
                            <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                              <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">
                                {typeof item.qd_product_id === 'object' && item.qd_product_id !== null ? (item.qd_product_id.p_code || item.qd_product_id.p_article_no || item.qd_product_id.p_name || String(item.qd_product_id.id)) : (item.qd_product_id ? String(item.qd_product_id) : '-')}
                              </TableCell>
                              <TableCell className="text-slate-655 dark:text-slate-300 text-xs font-medium">
                                {item.qd_product_id?.p_name || item.qd_description || (typeof item.qd_product_id === 'object' && item.qd_product_id !== null ? item.qd_product_id.p_description : '') || '-'}
                              </TableCell>
                              <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">
                                {item.qd_quantity !== undefined && item.qd_quantity !== null && item.qd_quantity !== '' ? `${Number(item.qd_quantity).toLocaleString()} ${item.qd_product_id?.p_uom?.uom_name || item.qd_uom || ''}`.trim() : '-'}
                              </TableCell>
                              <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs font-mono">
                                {item.qd_unit_price !== undefined && item.qd_unit_price !== null && item.qd_unit_price !== '' ? `${offer.currencySymbol || offer.currency} ${Number(item.qd_unit_price).toFixed(2)}` : '-'}
                              </TableCell>
                              <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs font-mono">
                                {item.qd_amount !== undefined && item.qd_amount !== null && item.qd_amount !== '' ? `${offer.currencySymbol || offer.currency} ${Number(item.qd_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '-'}
                              </TableCell>
                            </TableRow>
                          ))}
                          {((offer as any).TblQuotationheaderinQuotationdetailsStore || []).length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>

                    <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Quote Descriptions & Notes</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed font-medium">
                        Prices are quoted on standard store warehouse delivery basis. Validity of the quotation is strict. Special packaging instructions apply for bulk transfers.
                      </p>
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
                    modelName="TblQuotationheaderstore"
                    objectId={offer?.quotationCode}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="customer_offer"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeCustomerOfferDetail', id], ['storeCustomerOffers']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      <GenerateRFQModal
        isOpen={rfqModalOpen}
        onClose={() => setRfqModalOpen(false)}
        enquiry={offer}
      />

      <EmailCustomerModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        orderData={offer}
      />
    </div>
  );
}
