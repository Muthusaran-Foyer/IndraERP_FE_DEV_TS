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
  X,
  Edit3,
  Download,
  CheckCircle2,
  Clock,
  ChevronRight,
  Tag,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStoreSupplierPriceListStore } from '@/store/useStoreSupplierPriceListStore';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { useQuery } from '@tanstack/react-query';
import { storeSupplierPriceListService } from '@/services/store/storeServices';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreSupplierPriceListOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { priceLists } = useStoreSupplierPriceListStore();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');

  // Fetch Store Supplier Price List Detail by ID
  const { data: priceListDetailRes, isLoading: isPriceListLoading } = useQuery({
    queryKey: ['storeSupplierPriceListDetail', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await storeSupplierPriceListService.getById(id);
      return res?.data || res;
    },
    enabled: !!id,
  });

  const rawPriceList = priceListDetailRes || priceLists.find(pl => String(pl.id) === String(id) || pl.priceListCode === id);
  const autogenCode = useMemo(
    () =>
      resolveDocumentTransactionCode(
        rawPriceList,
        [rawPriceList?.spl_code, rawPriceList?.priceListCode, rawPriceList?.code],
        id
      ) || rawPriceList?.spl_code || id,
    [rawPriceList, id]
  );

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'supplier_price_list', rawPriceList);

  const priceList = useMemo(() => {
    if (!rawPriceList) return null;

    const supplierRef = rawPriceList.spl_supplier_key;
    const supplierName = typeof supplierRef === 'object' && supplierRef !== null
      ? (supplierRef.com_displayname || supplierRef.com_name || '-')
      : (rawPriceList.supplierName || '-');

    const createdDate = rawPriceList.created_date
      ? (rawPriceList.created_date.includes('T') ? new Date(rawPriceList.created_date).toLocaleDateString('en-GB') : rawPriceList.created_date)
      : (rawPriceList.createdAt || '-');

    let itemsRaw = rawPriceList.sld_idinTblSupplierpricelistStore || rawPriceList.items || [];
    if (!Array.isArray(itemsRaw) && typeof itemsRaw === 'object' && itemsRaw !== null) {
      itemsRaw = [itemsRaw];
    }
    const items = Array.isArray(itemsRaw) ? itemsRaw : [];

    return {
      id: rawPriceList.id || id,
      priceListCode: rawPriceList.spl_code || rawPriceList.priceListCode || '-',
      supplierName,
      supplierRef,
      createdAt: createdDate,
      itemsCount: items.length,
      sld_idinTblSupplierpricelistStore: items,
      items,
      raw: rawPriceList,
    };
  }, [rawPriceList, id]);

  const items = priceList?.sld_idinTblSupplierpricelistStore || priceList?.items || [];

  if (isPriceListLoading && !priceList) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading supplier price list details...</p>
      </div>
    );
  }

  if (!priceList) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Supplier Price List not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/price-list')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Price Lists
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/price-list')}>Supplier Price Lists</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{priceList.priceListCode}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/store/price-list')}
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button
            onClick={() => navigate('/store/price-list')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Supplier Price List
                </span>
                <span className="text-xs text-slate-400">Created on {priceList.createdAt}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {priceList.priceListCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Supplier: <span className="font-semibold text-slate-700 dark:text-slate-350">{priceList.supplierName}</span>
              </p>
            </div>

            <div className="flex items-center gap-6">
              <StatusStamp status={resolveApprovalStatus(rawPriceList)} size="md" />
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Price List Metadata</h3>

                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier Name</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{priceList.supplierName}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Date Created</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">{priceList.createdAt}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Items Count</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{priceList.itemsCount} Items</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Price List Items
                        </h4>
                      </div>
                      <Table>
                        <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                          <TableRow className="dark:border-slate-800">
                            <TableHead className="dark:text-slate-350 font-bold">Article No</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Description</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">Category</TableHead>
                            <TableHead className="text-right dark:text-slate-350 font-bold">Unit Price</TableHead>
                            <TableHead className="dark:text-slate-350 font-bold">UOM</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item: any) => {
                            const articleNo = item.sld_article_no || (typeof item.sld_product_id === 'object' && item.sld_product_id !== null ? (item.sld_product_id.p_code || item.sld_product_id.p_name || String(item.sld_product_id.id)) : (item.sld_product_id ? String(item.sld_product_id) : '-'));
                            const desc = item.sld_description || (typeof item.sld_product_id === 'object' && item.sld_product_id !== null ? item.sld_product_id.p_description : '') || item.category_name || '-';
                            const category = item.category_name || (typeof item.sld_product_id === 'object' && item.sld_product_id !== null ? (item.sld_product_id.category_name || item.sld_product_id.p_category) : '') || '-';
                            const unitPrice = item.sld_unit_price !== undefined && item.sld_unit_price !== null && item.sld_unit_price !== '' ? Number(item.sld_unit_price).toFixed(2) : '-';
                            const uom = item.sld_uom || (typeof item.sld_product_id === 'object' && item.sld_product_id !== null ? item.sld_product_id.p_uom : '') || '-';

                            return (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{articleNo}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{desc}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-bold">{category}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{unitPrice !== '-' ? `$ ${unitPrice}` : '-'}</TableCell>
                                <TableCell className="text-slate-500 dark:text-slate-400 text-xs font-bold">{uom}</TableCell>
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
                  <div className="relative border-l-2 border-slate-100 dark:border-slate-800 ml-4 space-y-8 pl-8">
                    {[
                      { step: 'Price List Created', desc: 'Agreements established', status: 'completed', badge: priceList.priceListCode, date: priceList.createdAt },
                      { step: 'Purchase Orders Raise', desc: 'Reference agreed prices in POs', status: 'active' },
                    ].map((phase, idx) => (
                      <div key={idx} className="relative">
                        <div className={cn(
                          "absolute -left-12 top-0.5 h-7 w-7 rounded-full border-2 flex items-center justify-center shadow-sm",
                          phase.status === 'completed'
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : (phase.status === 'active'
                              ? "bg-background border-primary text-primary animate-pulse"
                              : "bg-background border-slate-200 dark:border-slate-800 text-slate-400")
                        )}
                          style={phase.status === 'active' ? { borderColor: primaryColor, color: primaryColor } : {}}>
                          {phase.status === 'completed' ? (
                            <CheckCircle2 className="h-4 w-4 text-white bg-emerald-500 rounded-full" />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-current" />
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <h4 className={cn(
                              "text-sm font-bold",
                              phase.status === 'completed' ? "text-slate-850 dark:text-slate-250" : (phase.status === 'active' ? "text-primary" : "text-slate-400")
                            )}
                              style={phase.status === 'active' ? { color: primaryColor } : {}}>
                              {phase.step}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{phase.desc}</p>
                          </div>
                          {phase.badge && (
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-bold px-2 py-0.5 rounded text-slate-650 dark:text-slate-350">
                                {phase.badge}
                              </span>
                              {phase.date && <span className="text-xs text-slate-400 font-semibold">{phase.date}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="Tblsupplierpriceliststore"
                    objectId={priceList?.priceListCode}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="supplier_price_list"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeSupplierPriceListDetail', id]]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>
    </div>
  );
}
