import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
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
  CheckCircle2,
  Clock,
  ChevronRight,
  MapPin,
  CreditCard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { tradingSupplierOfferService } from '@/services/trading/tradingSupplierOfferService';
import { dropdownService } from '@/services/dropdownService';
import { format } from 'date-fns';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


export default function TradingSupplierOfferOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Load supplier offer details
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingSupplierOffer', id],
    queryFn: () => tradingSupplierOfferService.getOfferById(id!),
    enabled: !!id,
  });

  const offer = useMemo(() => {
    if (!rawData) return null;
    const data = rawData.data !== undefined ? rawData.data : rawData;
    if (data && typeof data === 'object' && Array.isArray(data.results)) {
      return data.results[0] || null;
    }
    if (Array.isArray(data)) {
      return data[0] || null;
    }
    return data;
  }, [rawData]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(offer, [offer?.offer_code, offer?.offer_no, offer?.code], id),
    [offer, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingSupplierOfferWorkflow', autogenCode],
    queryFn: () => tradingSupplierOfferService.getTransactionWorkflow(autogenCode!),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'supplier_offer', offer);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  // Fetch products for lookup
  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const productsList = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  // Fetch payment terms for lookup
  const { data: ptData } = useQuery({
    queryKey: ['paymentTerms'],
    queryFn: () => dropdownService.getPaymentTerms()
  });

  const paymentTermsList = useMemo(() => {
    return Array.isArray(ptData) ? ptData : ptData?.data || [];
  }, [ptData]);

  // Fetch currencies for lookup
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const supplierName = useMemo(() => {
    if (!offer) return 'N/A';
    const targetId = offer.com_id;
    if (targetId && typeof targetId === 'object') {
      return targetId.name || targetId.com_name || targetId.company_name || String(targetId.id);
    }
    if (targetId) {
      const match = companiesList.find((c: any) => String(c.id) === String(targetId));
      if (match) return match.name || match.com_name || match.company_name;
    }
    return `Supplier #${targetId || 'N/A'}`;
  }, [offer, companiesList]);

  const paymentTermsName = useMemo(() => {
    if (!offer) return 'N/A';
    const ptId = offer.payment_terms;
    if (ptId && typeof ptId === 'object') {
      return ptId.name || ptId.pt_name || String(ptId.id);
    }
    if (ptId) {
      const match = paymentTermsList.find((p: any) => String(p.id) === String(ptId));
      if (match) return match.name || match.pt_name || String(match.id);
    }
    return 'N/A';
  }, [offer, paymentTermsList]);

  const resolvedItems = useMemo(() => {
    if (!offer) return [];
    const itemsRaw = offer.OFFER_ID_inTblOffersMasterTrading || [];
    return itemsRaw.map((item: any) => {
      const productId = item.product_id;
      const isObj = typeof productId === 'object' && productId !== null;
      const pId = isObj ? productId.id : productId;
      const resolvedProduct = productsList.find((p: any) => p.id === pId || String(p.id) === String(pId));

      const productCode = isObj ? productId.p_code : (resolvedProduct?.p_code || resolvedProduct?.code || `PROD-${pId}`);
      const productName = isObj ? productId.p_name : (resolvedProduct?.p_name || resolvedProduct?.name || 'N/A');
      const productUom = resolvedProduct?.p_uom?.uom_name || resolvedProduct?.p_uom?.name || resolvedProduct?.uom_name || 'PCS';

      const q = parseFloat(item.quantity) || 0;
      const p = parseFloat(item.price) || 0;

      return {
        ...item,
        id: item.id || String(pId),
        articleNo: productCode,
        description: item.description || item.category_name || productName || 'N/A',
        quantity: q,
        pricePerUnit: p,
        total: q * p,
        uom: productUom
      };
    });
  }, [offer, productsList]);

  const offerDateFormatted = useMemo(() => {
    if (!offer?.offer_date) return '';
    return format(new Date(offer.offer_date), 'dd/MM/yyyy');
  }, [offer]);

  const validUntilFormatted = useMemo(() => {
    if (offer?.validity_date) {
      return format(new Date(offer.validity_date), 'dd/MM/yyyy');
    } else if (offer?.validity_days && offer?.offer_date) {
      const d = new Date(offer.offer_date);
      d.setDate(d.getDate() + parseInt(offer.validity_days));
      return format(d, 'dd/MM/yyyy');
    }
    return '';
  }, [offer]);

  const totalValue = useMemo(() => {
    if (!resolvedItems.length) return 0;
    return resolvedItems.reduce((sum, item) => sum + item.total, 0);
  }, [resolvedItems]);

  const offerCode = offer?.offer_code || offer?.offer_no || (offer ? `SOF-${offer.id}` : '');

  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Supplier Offer...</span>
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Offer not found</p>
        <Button onClick={() => navigate('/trading/supplier-offer')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
      </div>
    );
  }

  const offerStatus = resolveTradingApprovalStatus(offer);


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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/supplier-offer">Supplier Offers</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Supplier Offer</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Supplier Offer Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/supplier-offer')}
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
                    Supplier Offer
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Created on {offerDateFormatted}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {offerCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Supplier: <span className="font-semibold text-slate-700 dark:text-slate-300">{supplierName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(offerStatus)
                  )}>
                    {offerStatus}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/supplier-offer/edit/${offer.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit details
                  </Button>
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
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Offer Metadata</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Supplier Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{supplierName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Offer Date</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{offerDateFormatted}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Valid Until</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{validUntilFormatted}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Payment Terms</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{paymentTermsName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Delivery Location / Origin</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                {offer.destination || offer.place_dest || 'N/A'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Offer Items
                          </h4>
                          <span className="text-xs font-bold text-slate-500">
                            Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{getCurrencySymbol(offer.payment || offer.currency || offer.currency_id, currenciesList)} {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </span>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Description</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Price/Unit</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Total</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {resolvedItems.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-4 text-slate-500">
                                  No items found in this offer
                                </TableCell>
                              </TableRow>
                            ) : (
                              resolvedItems.map((item: any) => {
                                const sym = getCurrencySymbol(item.currency_id || offer.payment || offer.currency, currenciesList);
                                return (
                                  <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                    <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{item.articleNo}</TableCell>
                                    <TableCell className="text-slate-650 dark:text-slate-300 text-xs">{item.description}</TableCell>
                                    <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">{item.quantity.toLocaleString()} {item.uom}</TableCell>
                                    <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs">{sym} {item.pricePerUnit.toFixed(2)}</TableCell>
                                    <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs">{sym} {item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                                  </TableRow>
                                );
                              })
                            )}
                          </TableBody>
                        </Table>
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
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tbloffersmastertrading"
                      objectId={String(offer?.id || id || '')}
                      objectRepr={String(offer?.offerNo || offer?.offerCode || offer?.so_code || '')}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="supplier_offer"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingSupplierOffer', id], ['tradingSupplierOffers']]}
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
