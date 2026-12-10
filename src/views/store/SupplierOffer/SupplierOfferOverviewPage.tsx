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
  CheckCircle2,
  Clock,
  ChevronRight,
  ShieldCheck,
  MapPin,
  Package,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStoreSupplierOfferStore } from '@/store/useStoreSupplierOfferStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery } from '@tanstack/react-query';
import { storeSupplierOfferService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreSupplierOfferOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { offers: rawOffers, fetchOffers } = useStoreSupplierOfferStore();
  const offers = rawOffers as any[];
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Fetch Store Supplier Offer Detail by ID
  const { data: offerDetailRes, isLoading: isOfferLoading, refetch: refetchDetail } = useQuery({
    queryKey: ['storeSupplierOfferDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeSupplierOfferService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always'
  });

  useEffect(() => {
    if (id) {
      fetchOffers();
      refetchDetail();
    }
  }, [id, fetchOffers, refetchDetail]);

  const rawOffer = offerDetailRes || offers.find(o => String(o.id) === String(id) || o.offerCode === id);
  const autogenCode = useMemo(
    () =>
      resolveDocumentTransactionCode(
        rawOffer,
        [rawOffer?.offer_code, rawOffer?.offer_no, rawOffer?.offerCode, rawOffer?.so_code, rawOffer?.code],
        id
      ) || rawOffer?.offer_code || id,
    [rawOffer, id]
  );

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeSupplierOfferTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeSupplierOfferService.getTransactionWorkflow(autogenCode, 'supplier_offer');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'supplier_offer', rawOffer);

  const offer = useMemo(() => {
    if (!rawOffer) return null;

    const supplierObj = rawOffer.com_id;
    const customerObj = rawOffer.com_key;
    const currencyObj = rawOffer.currency_id;

    const supplierName = typeof supplierObj === 'object' && supplierObj !== null
      ? (supplierObj.com_displayname || supplierObj.com_name || '-')
      : (rawOffer.supplierName || '-');

    const customerName = typeof customerObj === 'object' && customerObj !== null
      ? (customerObj.com_displayname || customerObj.com_name || '-')
      : (rawOffer.customerName || '-');

    const currency = typeof currencyObj === 'object' && currencyObj !== null
      ? (currencyObj.currency_code || currencyObj.code || currencyObj.name || '-')
      : (rawOffer.currency && rawOffer.currency !== 'USD' ? rawOffer.currency : '-');

    const items = rawOffer.OFFER_ID_inTblOffersMasterStore || rawOffer.TblSupplierQuotationheaderinSupplierQuotationdetailsStore || rawOffer.items || [];

    const calculatedTotal = Array.isArray(items) && items.length > 0
      ? items.reduce((sum: number, item: any) => {
        const p = Number(item.price || item.sqd_unit_price || 0);
        const q = Number(item.quantity || item.sqd_quantity || 0);
        return sum + (p * q);
      }, 0)
      : Number(rawOffer.total_amount || rawOffer.amount || 0);

    const offerDate = rawOffer.offer_date
      ? (rawOffer.offer_date.includes('T') ? new Date(rawOffer.offer_date).toLocaleDateString('en-GB') : rawOffer.offer_date)
      : (rawOffer.offerDate || '-');

    const validUntil = rawOffer.validity_date
      ? (rawOffer.validity_date.includes('T') ? new Date(rawOffer.validity_date).toLocaleDateString('en-GB') : rawOffer.validity_date)
      : (rawOffer.valid_until || rawOffer.validUntil || (rawOffer.validity_days ? `${rawOffer.validity_days} Days` : '-'));

    const enquiryObj = rawOffer.enquiry || rawOffer.enquiry_id;
    const enquiryCode = typeof enquiryObj === 'object' && enquiryObj !== null
      ? (enquiryObj.e_code || enquiryObj.enquiry_code || enquiryObj.enquiryCode || enquiryObj.code || String(enquiryObj.id))
      : (rawOffer.enquiry_code || (rawOffer.enquiry ? `ENQ-${rawOffer.enquiry}` : '-'));

    const rfqObj = rawOffer.rfq || rawOffer.rfq_id;
    const rfqCode = typeof rfqObj === 'object' && rfqObj !== null
      ? (rfqObj.rfq_code || rfqObj.code || String(rfqObj.id))
      : (rawOffer.rfq_code || (rawOffer.rfq ? `RFQ-${rawOffer.rfq}` : '-'));

    return {
      id: rawOffer.id || id,
      offerCode: rawOffer.offer_code || rawOffer.offerCode || '-',
      offerNo: rawOffer.offer_no || rawOffer.offerNo || '-',
      enquiryCode,
      rfqCode,
      offerDate,
      validUntil,
      supplierName,
      supplierObj,
      customerName,
      customerObj,
      currency,
      description: rawOffer.description || '-',
      placeOfOrigin: rawOffer.place_dest || rawOffer.place_of_origin || rawOffer.placeOfOrigin || rawOffer.origin || '-',
      placeOfDestination: rawOffer.destination || rawOffer.place_of_destination || rawOffer.placeOfDestination || '-',
      amount: calculatedTotal,
      status: resolveApprovalStatus(rawOffer),
      approvalStatus: resolveApprovalStatus(rawOffer),
      approvalflow: rawOffer.approvalflow ?? false,
      approvalstatus: rawOffer.approvalstatus ?? null,
      is_order: Boolean(rawOffer.is_order || rawOffer.hasOrder || (rawOffer as any)?.is_order === 'true'),
      OFFER_ID_inTblOffersMasterStore: items,
      items,
      raw: rawOffer,
    };
  }, [rawOffer, id]);

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  const items = (offer as any)?.OFFER_ID_inTblOffersMasterStore || (offer as any)?.TblSupplierQuotationheaderinSupplierQuotationdetailsStore || (offer as any)?.items || [];

  if (isOfferLoading && !offer) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading supplier offer details...</p>
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Supplier Offer not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/supplier-offer')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Supplier Offers
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/supplier-offer')}>Supplier Offers</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{offer.offerCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/supplier-offer')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/supplier-offer')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Supplier Offer
                </span>
                <span className="text-xs text-slate-400">Created on {offer.offerDate}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {offer.offerCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Supplier: <span className="font-semibold text-slate-700 dark:text-slate-300">{offer.supplierName}</span>
              </p>
            </div>

            <div className="flex items-center gap-6">
              <StatusStamp status={offer.status} size="md" />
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
                            <p className="text-xs text-slate-400 font-semibold">Supplier Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{offer.supplierName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Offer Ref No</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{offer.offerNo}</p>
                          </div>
                        </div>

                        {offer.rfqCode && offer.rfqCode !== '-' && (
                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">RFQ Code</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{offer.rfqCode}</p>
                            </div>
                          </div>
                        )}

                        {offer.enquiryCode && offer.enquiryCode !== '-' && (
                          <div className="flex items-center gap-3">
                            <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400 font-semibold">Enquiry Code</p>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{offer.enquiryCode}</p>
                            </div>
                          </div>
                        )}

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
                          <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Origin / Destination</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{offer.placeOfOrigin} → {offer.placeOfDestination}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Offer Line Items
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{offer.currency !== '-' ? offer.currency : ''} {offer.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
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
                          {items.map((item: any) => {
                            const prodCode = item.category_name || (typeof item.product_id === 'object' && item.product_id !== null ? (item.product_id.p_code || item.product_id.p_name || String(item.product_id.id)) : (item.product_id ? `PROD-${item.product_id}` : (typeof item.sqd_product_id === 'object' && item.sqd_product_id !== null ? (item.sqd_product_id.p_code || item.sqd_product_id.p_name || String(item.sqd_product_id.id)) : (item.sqd_product_id ? String(item.sqd_product_id) : '-'))));
                            const desc = item.category_name || item.sqd_description || item.description || (typeof item.product_id === 'object' && item.product_id !== null ? item.product_id.p_description : '') || (typeof item.sqd_product_id === 'object' && item.sqd_product_id !== null ? item.sqd_product_id.p_description : '') || '-';
                            const qtyVal = item.quantity !== undefined && item.quantity !== null ? item.quantity : item.sqd_quantity;
                            const uomVal = item.uom || item.sqd_uom || '';
                            const qtyFormatted = qtyVal !== undefined && qtyVal !== null && qtyVal !== '' ? `${Number(qtyVal).toLocaleString()} ${uomVal}`.trim() : '-';
                            const priceVal = item.price !== undefined && item.price !== null ? item.price : item.sqd_unit_price;
                            const priceFormatted = priceVal !== undefined && priceVal !== null && priceVal !== '' ? `${offer.currency !== '-' ? offer.currency : ''} ${Number(priceVal).toFixed(2)}` : '-';
                            const lineTotalVal = (priceVal !== undefined && qtyVal !== undefined) ? (Number(priceVal) * Number(qtyVal)) : item.sqd_amount;
                            const lineTotalFormatted = lineTotalVal !== undefined && lineTotalVal !== null && lineTotalVal !== '' ? `${offer.currency !== '-' ? offer.currency : ''} ${Number(lineTotalVal).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '-';

                            return (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{prodCode}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{desc}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{qtyFormatted}</TableCell>
                                <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs font-mono">{priceFormatted}</TableCell>
                                <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs font-mono">{lineTotalFormatted}</TableCell>
                              </TableRow>
                            );
                          })}
                          {items.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-xs text-slate-400 py-4 italic">No items found</TableCell>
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
                    modelName="Tbloffersmasterstore"
                    objectId={String(offer?.id || offer?.offerCode || id)}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="supplier_offer"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeSupplierOfferDetail', id], ['storeSupplierOffers']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
