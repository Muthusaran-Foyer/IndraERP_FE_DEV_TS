import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useState, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
  Clock,
  ChevronRight,
  DollarSign,
  Briefcase
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { supplierPriceListService } from '@/services/trading/supplierPriceListService';
import { dropdownService } from '@/services/dropdownService';
import { format } from 'date-fns';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function TradingSupplierPriceListOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Load price list details
  const { data: rawData, isLoading } = useQuery({
    queryKey: ['tradingSupplierPriceList', id],
    queryFn: () => supplierPriceListService.getPriceListById(id!),
    enabled: !!id,
  });

  const priceList = useMemo(() => {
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

  const priceListCode = priceList ? (priceList.spl_code || `SPL-${priceList.id}`) : undefined;
  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(priceList, [priceList?.spl_code, priceList?.code], id),
    [priceList, id]
  );

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'supplier_price_list', priceList);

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

  const supplierName = useMemo(() => {
    if (!priceList) return 'N/A';
    const targetId = priceList.spl_supplier_key;
    if (targetId && typeof targetId === 'object') {
      return targetId.com_displayname || targetId.com_name || targetId.name || String(targetId.id);
    }
    if (targetId) {
      const match = companiesList.find((c: any) => String(c.id) === String(targetId) || String(c.com_id) === String(targetId));
      if (match) return match.com_displayname || match.com_name || match.name || match.label;
    }
    return `Supplier #${targetId || 'N/A'}`;
  }, [priceList, companiesList]);

  const resolvedDetails = useMemo(() => {
    if (!priceList) return [];
    const detailsRaw = priceList.sld_idinTblSupplierpricelistTrading || priceList.details || priceList.items || [];
    const detailArray = Array.isArray(detailsRaw) ? detailsRaw : (detailsRaw ? [detailsRaw] : []);

    return detailArray.map((detail: any) => {
      const pId = detail.sld_product_id?.id || detail.sld_product_id || detail.product_id;
      const resolvedProduct = productsList.find((p: any) => String(p.id) === String(pId));
      const productName = resolvedProduct?.p_name || resolvedProduct?.name || (typeof detail.sld_product_id === 'object' ? (detail.sld_product_id.p_name || detail.sld_product_id.name) : '') || detail.sld_article_no || 'N/A';

      return {
        id: detail.id || detail.sld_id,
        productCode: detail.sld_article_no || resolvedProduct?.p_code || 'N/A',
        productName: productName,
        price: parseFloat(detail.sld_unit_price || detail.price || '0') || 0,
        unit: detail.sld_uom || detail.uom || resolvedProduct?.p_uom?.uom_name || resolvedProduct?.uom_name || 'N/A',
        status: detail.sld_status !== false ? 'Active' : 'Inactive'
      };
    });
  }, [priceList, productsList]);

  const createdDateFormatted = useMemo(() => {
    if (!priceList?.created_date) return '';
    return format(new Date(priceList.created_date), 'dd/MM/yyyy HH:mm');
  }, [priceList]);

  if (isLoading) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Price List Details...</span>
      </div>
    );
  }

  if (!priceList) {
    return (
      <div className="p-6 text-center text-slate-500">
        <p className="text-lg font-semibold">Price List not found</p>
        <Button onClick={() => navigate('/trading/price-list')} className="mt-4" style={{ backgroundColor: primaryColor }}>Back to list</Button>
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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/price-list">Supplier Price Lists</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Price List</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Price List Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/price-list')}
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

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
              <div className="text-left">
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 text-primary dark:text-primary rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md" style={{ color: primaryColor }}>
                    Price List
                  </span>
                  {createdDateFormatted && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Created on {createdDateFormatted}</span>
                  )}
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {priceListCode}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Supplier: <span className="font-semibold text-slate-700 dark:text-slate-300">{supplierName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/price-list/edit/${priceList.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit Price List
                  </Button>
                </div>
              </div>
            </div>

            {/* Tab Navigation bar inside header card */}
            <div className="flex gap-6 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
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
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-6 border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Price List Metadata</h3>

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
                              <p className="text-xs text-slate-400">Date Created</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{createdDateFormatted || 'N/A'}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Price List Status</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                {priceList?.spl_status || (resolvedDetails[0]?.status) || 'Active'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            Catalog Pricing
                          </h4>
                        </div>
                        <Table>
                          <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                            <TableRow className="dark:border-slate-800">
                              <TableHead className="dark:text-slate-350">Article No</TableHead>
                              <TableHead className="dark:text-slate-350">Product Name</TableHead>
                              <TableHead className="text-right dark:text-slate-350">Price/Unit</TableHead>
                              <TableHead className="dark:text-slate-350">UOM</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {resolvedDetails.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={4} className="text-center py-8 text-slate-500">
                                  No pricing catalog entries found
                                </TableCell>
                              </TableRow>
                            ) : (
                              resolvedDetails.map((detail: any, idx: number) => (
                                <TableRow key={detail.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs ">{detail.productCode}</TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-bold">{detail.productName}</TableCell>
                                  <TableCell className="text-right font-bold text-slate-850 dark:text-slate-200 text-xs">{getCurrencySymbol(priceList?.currency_id || priceList?.currency)}{detail.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</TableCell>
                                  <TableCell className="text-slate-500 dark:text-slate-400 text-xs">{detail.unit}</TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-4 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblsupplierpricelisttrading"
                      objectId={String(priceList?.id || id)}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="supplier_price_list"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
                    invalidateQueryKeys={[['tradingSupplierPriceList', id]]}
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
