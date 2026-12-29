import React, { useState, useEffect, useMemo } from 'react';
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
  Edit3, 
  ChevronRight,
  Briefcase,
  Mail,
  Loader2,
  Truck,
  Building,
  Building2,
  Receipt,
  History,
  Clock,
  Eye,
  AlertTriangle,
  Percent,
  CreditCard,
  MapPin,
  Phone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { dropdownService } from '@/services/dropdownService';
import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import { EmailCustomerModal } from '@/components/store/EmailCustomerModal';
import { useQuery } from '@tanstack/react-query';
import { storeOrderService } from '@/services/store/storeServices';
import { StoreTransactionWorkflowTimeline } from '@/components/store/StoreTransactionWorkflowTimeline';
import { resolveApprovalStatus, getApprovalStampStyle, StatusStamp } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';

export default function StoreOrderOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'AMENDMENT' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [selectedAmendment, setSelectedAmendment] = useState<any | null>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  useEffect(() => {
    dropdownService
      .getProducts()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        setProducts(Array.isArray(list) ? list : []);
      })
      .catch(console.error);
  }, []);

  const { data: rawOrderData, isLoading: isOrderLoading } = useQuery({
    queryKey: ['storeOrderDetail', id],
    queryFn: async () => {
      if (!id) return null;
      return await storeOrderService.getById(id);
    },
    enabled: !!id
  });

  const { data: customerList } = useQuery({
    queryKey: ['storeOrderCustomers'],
    queryFn: () => dropdownService.getCustomers().catch(() => [])
  });

  const { data: salesPersonList } = useQuery({
    queryKey: ['storeOrderSalesPersons'],
    queryFn: () => dropdownService.getSalesPersons().catch(() => [])
  });

  const { data: currencyList } = useQuery({
    queryKey: ['storeOrderCurrencies'],
    queryFn: () => dropdownService.getCurrencies().catch(() => [])
  });

  const rawOrder = useMemo(() => {
    if (!rawOrderData) return null;
    return Array.isArray(rawOrderData) ? rawOrderData[0] : (rawOrderData?.data || rawOrderData);
  }, [rawOrderData]);

  const autogenCode = useMemo(
    () => resolveDocumentTransactionCode(rawOrder, [rawOrder?.so_code, rawOrder?.order_code, rawOrder?.code], id) || id,
    [rawOrder, id]
  );

  const realOrderId = useMemo(() => {
    return rawOrder?.id || id;
  }, [rawOrder, id]);

  const { data: amendHistoryRes, isLoading: isAmendLoading } = useQuery({
    queryKey: ['storeCustomerOrderAmendHistory', realOrderId],
    queryFn: async () => {
      if (!realOrderId) return null;
      return await storeOrderService.getAmendHistory(realOrderId);
    },
    enabled: !!realOrderId && activeTab === 'AMENDMENT',
  });

  const amendHistoryList = useMemo(() => {
    if (!amendHistoryRes) return [];
    const raw = amendHistoryRes?.data || amendHistoryRes?.results || (Array.isArray(amendHistoryRes) ? amendHistoryRes : []);
    return Array.isArray(raw) ? raw : [];
  }, [amendHistoryRes]);

  const { data: workflowRes, isLoading: isWorkflowLoading } = useQuery({
    queryKey: ['storeOrderTransactionWorkflow', autogenCode],
    queryFn: async () => {
      if (!autogenCode) return null;
      return await storeOrderService.getTransactionWorkflow(autogenCode, 'order');
    },
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('store', autogenCode || id, 'order', rawOrder);

  const order = useMemo(() => {
    if (!rawOrder) return null;

    let customerName = '-';
    if (rawOrder.so_cutomer_id) {
      if (typeof rawOrder.so_cutomer_id === 'object') {
        customerName = rawOrder.so_cutomer_id.com_name || rawOrder.so_cutomer_id.com_displayname || '-';
      } else if (customerList) {
        const comps = Array.isArray(customerList) ? customerList : (customerList.results || []);
        const comp = comps.find((c: any) => String(c.id) === String(rawOrder.so_cutomer_id));
        if (comp) customerName = comp.com_name || comp.com_displayname || '-';
      }
    }

    let supplierName = '-';
    if (rawOrder.so_supplier_id) {
      if (typeof rawOrder.so_supplier_id === 'object') {
        supplierName = rawOrder.so_supplier_id.com_name || rawOrder.so_supplier_id.com_displayname || '-';
      } else if (customerList) {
        const comps = Array.isArray(customerList) ? customerList : (customerList.results || []);
        const comp = comps.find((c: any) => String(c.id) === String(rawOrder.so_supplier_id));
        if (comp) supplierName = comp.com_name || comp.com_displayname || '-';
      }
    }

    const priceType = rawOrder.so_price_type_display || rawOrder.so_price_type_detail?.label || (typeof rawOrder.so_price_type === 'object' ? rawOrder.so_price_type?.label : rawOrder.so_price_type) || '-';

    let salesPersonName = '-';
    if (rawOrder.so_sales_person_id) {
      if (typeof rawOrder.so_sales_person_id === 'object') {
        salesPersonName = rawOrder.so_sales_person_id.display_name || rawOrder.so_sales_person_id.username || '-';
      } else if (salesPersonList) {
        const users = Array.isArray(salesPersonList) ? salesPersonList : (salesPersonList.results || []);
        const user = users.find((u: any) => String(u.id) === String(rawOrder.so_sales_person_id));
        if (user) salesPersonName = user.display_name || user.username || '-';
      }
    } else if (rawOrder.so_approver) {
      salesPersonName = String(rawOrder.so_approver);
    }

    let currency = 'INR';
    const rawCur = rawOrder.so_cus_currency || rawOrder.so_currency || rawOrder.currency || rawOrder.currency_code || rawOrder.currency_id;
    if (rawCur) {
      if (typeof rawCur === 'object') {
        currency = rawCur.currency_code || rawCur.code || rawCur.cc_name || rawCur.name || 'INR';
      } else {
        const curList = Array.isArray(currencyList) ? currencyList : (currencyList?.results || []);
        const matched = curList.find((c: any) => String(c.id) === String(rawCur) || c.currency_code === rawCur || c.code === rawCur || c.name === rawCur);
        if (matched) {
          currency = matched.currency_code || matched.code || matched.name || String(rawCur);
        } else if (isNaN(Number(rawCur))) {
          currency = String(rawCur);
        } else {
          currency = String(rawCur);
        }
      }
    }

    const items = rawOrder.agen_trad_po_idFROMTblMasterOrderStore || rawOrder.line_items || [];
    const totalValue = items.reduce((sum: number, item: any) => {
      const qty = Number(item.quantity || 0);
      const price = Number(item.price || item.selling_price || 0);
      return sum + (qty * price);
    }, 0);

    const statusStr = resolveApprovalStatus(rawOrder);
    const currencySymbol = currency === 'INR' ? '₹' : (currency === 'USD' ? '$' : (currency === 'EUR' ? '€' : currency + ' '));

    return {
      id: String(rawOrder.id || id || ''),
      orderCode: rawOrder.so_code || rawOrder.code || '-',
      orderDate: rawOrder.so_order_date || rawOrder.created_date || null,
      customer: customerName,
      supplier: supplierName,
      priceType,
      salesPerson: salesPersonName,
      custPO: rawOrder.so_cus_pono || '-',
      custPODate: rawOrder.so_cus_po_date || null,
      scNo: rawOrder.so_sup_scno || '-',
      scDate: rawOrder.so_sup_sc_date || null,
      deliveryTerms: rawOrder.so_cus_delivery_terms || '-',
      currency,
      currencySymbol,
      discount: Number(rawOrder.so_discount || 0),
      totalValue,
      remarks: rawOrder.so_remarks || '-',
      status: statusStr,
      is_schedule: !!(rawOrder.is_schedule || rawOrder.is_scheduled),
      items: items,
      raw: rawOrder
    };
  }, [rawOrder, customerList, salesPersonList, currencyList, id]);

  const getProductInfo = (prodId: any) => {
    const isObj = typeof prodId === 'object' && prodId !== null;
    const targetId = isObj ? prodId?.id : prodId;
    const prod = Array.isArray(products)
      ? products.find(p => String(p.id) === String(targetId || ''))
      : undefined;
    return {
      p_article_no: isObj ? (prodId.p_article_no || prodId.p_code) : (prod?.p_article_no || '-'),
      p_code: isObj ? (prodId.p_code || prodId.p_article_no || String(targetId || '-')) : (prod?.p_code || prod?.p_article_no || String(targetId || '-')),
      p_name: isObj ? (prodId.p_name || prodId.p_description) : (prod?.p_name || prod?.p_description || ''),
      p_uom: isObj ? (prodId.p_uom?.uom_name || prodId.uom) : (prod?.p_uom?.uom_name || ''),
    };
  };

  const getStampStyle = (status: string) => getApprovalStampStyle(status);

  if (isOrderLoading && !order) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading store order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-12 text-center text-slate-500 space-y-4">
        <p className="text-base font-bold text-slate-700 dark:text-slate-300">Store Order not found.</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/store/order')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Store Orders
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer" onClick={() => navigate('/store/order')}>Store Orders</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-slate-900 dark:text-white font-medium">{order.orderCode}</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/store/order')} 
          className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
        </Button>
      </div>

      <Card className="overflow-hidden bg-background/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xl rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 relative bg-gradient-to-r from-slate-50/30 via-transparent to-slate-50/10 dark:from-slate-900/30">
          <button 
            onClick={() => navigate('/store/order')}
            className="absolute top-6 right-6 p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-all shadow-sm"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-10">
            <div className="text-left">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs uppercase tracking-wider font-semibold px-2 py-0.5 bg-slate-100 text-slate-660 dark:bg-slate-800 dark:text-slate-300 rounded">
                  Store Order
                </span>
                <span className="text-xs text-slate-400">
                  {order.orderDate ? `Created on ${new Date(order.orderDate).toLocaleDateString('en-GB')}` : ''}
                </span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                {order.orderCode}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm font-semibold">
                Customer: <span className="font-semibold text-slate-700 dark:text-slate-350">{order.customer}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEmailModalOpen(true)}
                className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
              >
                <Mail className="h-4 w-4" /> Send Email
              </Button>
              <StatusStamp status={order.status} size="md" />
            </div>
          </div>

          <div className="flex gap-6 mt-8 border-t border-slate-100 dark:border-slate-800/80 pt-6">
            {(['OVERVIEW', 'TRANSACTION', 'AMENDMENT', 'HISTORY', ...(hasApprovalTab ? (['APPROVAL_STATUS'] as const) : [])] as const).map((tab) => {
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
                      <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Order Metadata</h3>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <User className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Customer</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{order.customer}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Supplier</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{order.supplier}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Receipt className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Price Type</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{order.priceType}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Customer PO / Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {order.custPO} {order.custPODate ? `(${new Date(order.custPODate).toLocaleDateString('en-GB')})` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Sales Contract (SC) / Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                              {order.scNo} {order.scDate ? `(${new Date(order.scDate).toLocaleDateString('en-GB')})` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Order Date</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono">
                              {order.orderDate ? new Date(order.orderDate).toLocaleDateString('en-GB') : '-'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Delivery Terms</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{order.deliveryTerms}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Tag className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-400 font-semibold">Sales Person / Supervisor</p>
                            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{order.salesPerson}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 space-y-6 text-left">
                    <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                      <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
                        <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Order Line Items
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          Total Value: <span className="text-primary text-sm font-extrabold" style={{ color: primaryColor }}>{order.currencySymbol}{order.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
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
                          {order.items.map((item: any) => {
                            const isProdObj = typeof item.product_id === 'object' && item.product_id !== null;
                            const prodInfo = getProductInfo(item.product_id);
                            const articleNo = isProdObj ? (item.product_id.p_article_no || item.product_id.p_code) : (prodInfo.p_article_no || prodInfo.p_code || '-');
                            const desc = isProdObj ? (item.product_id.p_name || item.order_description || item.customer_des || item.product_id.p_description) : (item.order_description || item.customer_des || item.design_detail || prodInfo.p_name || '-');
                            const uom = isProdObj ? (item.product_id.p_uom?.uom_name || item.uom || item.product_id.uom) : (item.uom || prodInfo.p_uom || '-');
                            const qty = Number(item.quantity || 0);
                            const unitPrice = Number(item.price || item.selling_price || 0);
                            const lineTotal = qty * unitPrice;

                            return (
                              <TableRow key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                <TableCell className="font-bold text-slate-900 dark:text-white text-xs font-mono">{articleNo || '-'}</TableCell>
                                <TableCell className="text-slate-650 dark:text-slate-300 text-xs font-medium">{desc || '-'}</TableCell>
                                <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200 text-xs font-mono">{qty.toLocaleString()} {uom || '-'}</TableCell>
                                <TableCell className="text-right text-slate-800 dark:text-slate-200 text-xs font-mono">{order.currencySymbol}{unitPrice.toFixed(2)}</TableCell>
                                <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs font-mono">{order.currencySymbol}{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                              </TableRow>
                            );
                          })}
                          {order.items.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-xs text-slate-400 py-6 italic">No items found</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>

                    <EntityAttachments
                      entityType="store_customer_order"
                      entityId={realOrderId || id}
                      readOnly
                      title="Order Attachments"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'TRANSACTION' && (
                <div className="py-8 max-w-4xl mx-auto text-left">
                  <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Store Order Workflow Timeline</h3>
                  <StoreTransactionWorkflowTimeline workflowData={workflowRes} isLoading={isWorkflowLoading} />
                </div>
              )}

              {activeTab === 'AMENDMENT' && (
                <div className="py-4 w-full space-y-6 text-left">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent p-5 rounded-2xl border border-amber-500/20 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        <History className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                          Amendment History Log
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                            {amendHistoryList.length} {amendHistoryList.length === 1 ? 'Revision' : 'Revisions'}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Complete audit record of changes, quantities, pricing, and reasons between store customer order edits.
                        </p>
                      </div>
                    </div>
                  </div>

                  {isAmendLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 space-y-3">
                      <div className="h-8 w-8 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Loading amendment history...</p>
                    </div>
                  ) : amendHistoryList.length === 0 ? (
                    <div className="bg-white/60 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
                      <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 flex items-center justify-center mx-auto border border-amber-100 dark:border-amber-900/30">
                        <FileText className="h-6 w-6" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Amendment History Found</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                        No previous amendments or revisions have been recorded for this store customer order yet.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {amendHistoryList.map((item: any, idx: number) => {
                        const lines = item.lines || [];
                        const customerName = item.so_cutomer_id?.com_displayname || item.so_cutomer_id?.com_name || '';
                        const supplierName = item.so_supplier_id?.com_displayname || item.so_supplier_id?.com_name || '';
                        const paymentTerm = item.so_cus_payment_term_id?.pt_name || item.so_cus_payment_term_id?.pt_code || '';
                        const formattedDate = item.archived_date ? new Date(item.archived_date).toLocaleString() : '';

                        return (
                          <div
                            key={item.id || idx}
                            className="bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200"
                          >
                            {/* Header section of each Amendment card */}
                            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50/80 via-amber-50/30 to-transparent dark:from-slate-900/80 dark:via-amber-950/20 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="px-3 py-1 rounded-lg bg-amber-500 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5">
                                  <History className="h-3.5 w-3.5" />
                                  Amendment #{item.amendment_no ?? 0}
                                </span>
                                
                                {item.amendment_reason && (
                                  <span className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold text-xs border border-amber-200/80 dark:border-amber-900/50 flex items-center gap-1.5">
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                    Reason: <span className="font-bold">{item.amendment_reason}</span>
                                  </span>
                                )}
                              </div>

                              {formattedDate && (
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                  <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span>Archived: <strong className="text-slate-700 dark:text-slate-300">{formattedDate}</strong></span>
                                </div>
                              )}

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedAmendment(item)}
                                className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/40 dark:hover:text-amber-300 gap-1.5 shadow-sm rounded-lg text-xs font-semibold"
                              >
                                <Eye className="h-3.5 w-3.5 text-amber-500" />
                                Preview
                              </Button>
                            </div>

                            {/* Sub-Header Metadata bar */}
                            <div className="p-4 sm:p-5 grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50/40 dark:bg-slate-950/30 text-xs border-b border-slate-100 dark:border-slate-800/60">
                              <div>
                                <span className="text-slate-400 block font-medium">Order / PO Code</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{item.so_code || ''} {item.so_cus_pono ? `(PO: ${item.so_cus_pono})` : ''}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Customer</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{customerName}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Supplier</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">{supplierName}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Payment & Terms</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{paymentTerm} {item.so_cus_delivery_terms ? `| ${item.so_cus_delivery_terms}` : ''}</span>
                              </div>
                            </div>

                            {/* Line Items Table */}
                            <div className="p-4 sm:p-5 space-y-3">
                              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <FileText className="h-3.5 w-3.5 text-indigo-500" /> Snapshot Line Items ({lines.length})
                              </h5>

                              <div className="rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                                <Table>
                                  <TableHeader className="bg-slate-50 dark:bg-slate-900/60">
                                    <TableRow className="dark:border-slate-800">
                                      <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Article No / Code</TableHead>
                                      <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Product Name</TableHead>
                                      <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Quantity</TableHead>
                                      <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Price / Unit</TableHead>
                                      <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Total</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {lines.map((line: any, lIdx: number) => {
                                      const pObj = line.product_id || {};
                                      const pCode = pObj.p_article_no || pObj.p_code || '';
                                      const pName = pObj.p_name || '';
                                      const qtyNum = parseFloat(line.quantity) || 0;
                                      const priceNum = parseFloat(line.price) || 0;
                                      const total = qtyNum * priceNum;

                                      return (
                                        <TableRow key={line.id || lIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 dark:border-slate-800">
                                          <TableCell className="text-xs font-semibold text-slate-800 dark:text-slate-200">{pCode}</TableCell>
                                          <TableCell className="text-xs text-slate-700 dark:text-slate-300 max-w-[280px] truncate">{pName}</TableCell>
                                          <TableCell className="text-xs font-bold text-slate-800 dark:text-slate-200 text-right">{qtyNum.toLocaleString()} {line.uom || ''}</TableCell>
                                          <TableCell className="text-xs text-slate-700 dark:text-slate-300 text-right">{order.currencySymbol}{priceNum.toFixed(2)}</TableCell>
                                          <TableCell className="text-xs font-extrabold text-slate-900 dark:text-white text-right">{order.currencySymbol}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                                        </TableRow>
                                      );
                                    })}
                                  </TableBody>
                                </Table>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'HISTORY' && (
                <div className="py-2 w-full space-y-6">
                  <AuditLogViewer
                    moduleName="storeapp"
                    modelName="TblMasterOrderStore"
                    objectId={order?.orderCode}
                  />
                </div>
              )}

              {activeTab === 'APPROVAL_STATUS' && (
                <DocumentApprovalStatusTab
                  module="store"
                  transactionId={autogenCode || id || ''}
                  stageType="order"
                  approvalData={approvalData}
                  isLoading={isApprovalLoading}
                  isFetching={isApprovalFetching}
                  onRefresh={refetchApprovalStatus}
                  invalidateQueryKeys={[['storeOrderDetail', id], ['storeOrders']]}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Card>

      {/* Detailed Amendment Record Modal */}
      <AnimatePresence>
        {selectedAmendment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden my-auto"
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md z-10">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/20">
                    <History className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                        Amendment #{selectedAmendment.amendment_no ?? 0}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {selectedAmendment.so_code || ''}
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                      Detailed Amendment Record
                    </h2>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedAmendment(null)}
                  className="rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6 text-slate-700 dark:text-slate-300">
                {/* Top Metadata Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400 block font-medium">Archived Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAmendment.archived_date ? new Date(selectedAmendment.archived_date).toLocaleString() : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Amendment Reason</span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      {selectedAmendment.amendment_reason || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Customer PO No / Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAmendment.so_cus_pono || 'N/A'}
                      {selectedAmendment.so_cus_po_date ? ` (${new Date(selectedAmendment.so_cus_po_date).toLocaleDateString()})` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Order Date</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {selectedAmendment.so_order_date || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Financial & Delivery Parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Tag className="h-3.5 w-3.5 text-primary" /> Delivery Terms
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.so_cus_delivery_terms || 'N/A'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <CreditCard className="h-3.5 w-3.5 text-emerald-500" /> Payment Terms
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.so_cus_payment_term_id?.pt_name || selectedAmendment.so_cus_payment_term_id?.pt_code || 'N/A'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <Percent className="h-3.5 w-3.5 text-blue-500" /> Discount %
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.so_discount ?? 0}%
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1">
                    <span className="text-slate-400 flex items-center gap-1 font-medium">
                      <User className="h-3.5 w-3.5 text-purple-500" /> Sales Person
                    </span>
                    <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                      {selectedAmendment.so_sales_person_id?.username || selectedAmendment.so_sales_person_id?.first_name || 'N/A'}
                    </p>
                  </div>
                </div>

                {/* Customer and Supplier Parties Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                      <Building className="h-4 w-4 text-blue-500" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Customer Details</h4>
                    </div>
                    {selectedAmendment.so_cutomer_id ? (
                      <div className="space-y-2 text-xs">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-sm">
                            {selectedAmendment.so_cutomer_id.com_displayname || selectedAmendment.so_cutomer_id.com_name}
                          </p>
                          <p className="text-slate-400 font-mono text-[11px]">Code: {selectedAmendment.so_cutomer_id.com_code}</p>
                        </div>
                        {(selectedAmendment.so_cutomer_id.com_email || selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone) && (
                          <div className="space-y-1 pt-1 text-slate-600 dark:text-slate-400">
                            {selectedAmendment.so_cutomer_id.com_email && (
                              <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_cutomer_id.com_email}</p>
                            )}
                            {(selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone) && (
                              <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_cutomer_id.com_mobile || selectedAmendment.so_cutomer_id.com_phone}</p>
                            )}
                          </div>
                        )}
                        <div className="pt-1 text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>
                            {[
                              selectedAmendment.so_cutomer_id.com_street,
                              selectedAmendment.so_cutomer_id.com_city,
                              selectedAmendment.so_cutomer_id.com_state,
                              selectedAmendment.so_cutomer_id.com_zip,
                            ].filter(Boolean).join(', ') || 'No address provided'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">Customer details not available</p>
                    )}
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                      <Building className="h-4 w-4 text-emerald-500" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Supplier Details</h4>
                    </div>
                    {selectedAmendment.so_supplier_id ? (
                      <div className="space-y-2 text-xs">
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-sm">
                            {selectedAmendment.so_supplier_id.com_displayname || selectedAmendment.so_supplier_id.com_name}
                          </p>
                          <p className="text-slate-400 font-mono text-[11px]">Code: {selectedAmendment.so_supplier_id.com_code}</p>
                        </div>
                        {(selectedAmendment.so_supplier_id.com_email || selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone) && (
                          <div className="space-y-1 pt-1 text-slate-600 dark:text-slate-400">
                            {selectedAmendment.so_supplier_id.com_email && (
                              <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_supplier_id.com_email}</p>
                            )}
                            {(selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone) && (
                              <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedAmendment.so_supplier_id.com_mobile || selectedAmendment.so_supplier_id.com_phone}</p>
                            )}
                          </div>
                        )}
                        <div className="pt-1 text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span>
                            {[
                              selectedAmendment.so_supplier_id.com_street,
                              selectedAmendment.so_supplier_id.com_city,
                              selectedAmendment.so_supplier_id.com_state,
                              selectedAmendment.so_supplier_id.com_zip,
                            ].filter(Boolean).join(', ') || 'No address provided'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">Supplier details not available</p>
                    )}
                  </div>
                </div>

                {/* Snapshot Line Items Table */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-indigo-500" />
                    Snapshot Line Items ({(selectedAmendment.lines || []).length})
                  </h4>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                    <Table>
                      <TableHeader className="bg-slate-100/80 dark:bg-slate-800/80">
                        <TableRow className="dark:border-slate-800">
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 w-12">#</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Article No</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300">Product Name</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Quantity</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Price</TableHead>
                          <TableHead className="text-xs font-bold text-slate-700 dark:text-slate-300 text-right">Line Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(selectedAmendment.lines || []).map((line: any, idx: number) => {
                          const pObj = line.product_id || {};
                          const pCode = pObj.p_article_no || pObj.p_code || '';
                          const pName = pObj.p_name || '';
                          const qty = parseFloat(line.quantity) || 0;
                          const prc = parseFloat(line.price) || 0;
                          const total = qty * prc;

                          return (
                            <TableRow key={line.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 dark:border-slate-800">
                              <TableCell className="text-xs font-mono text-slate-400">{idx + 1}</TableCell>
                              <TableCell className="text-xs font-bold text-slate-900 dark:text-white font-mono">{pCode}</TableCell>
                              <TableCell className="text-xs text-slate-700 dark:text-slate-300 max-w-[280px] truncate">{pName}</TableCell>
                              <TableCell className="text-xs font-bold text-slate-800 dark:text-slate-200 text-right">{qty.toLocaleString()} {line.uom || ''}</TableCell>
                              <TableCell className="text-xs text-slate-700 dark:text-slate-300 text-right">{order?.currencySymbol || ''}{prc.toFixed(2)}</TableCell>
                              <TableCell className="text-xs font-extrabold text-slate-900 dark:text-white text-right">{order?.currencySymbol || ''}{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>

                    {(() => {
                      const sLines = selectedAmendment.lines || [];
                      const totalQtySum = sLines.reduce((acc: number, l: any) => acc + (parseFloat(l.quantity) || 0), 0);
                      const totalValSum = sLines.reduce((acc: number, l: any) => acc + ((parseFloat(l.quantity) || 0) * (parseFloat(l.price) || 0)), 0);
                      return (
                        <div className="p-4 bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs font-bold">
                          <span className="text-slate-600 dark:text-slate-300">
                            Total Items: <strong className="text-slate-900 dark:text-white">{sLines.length}</strong> | Total Quantity: <strong className="text-slate-900 dark:text-white">{totalQtySum.toLocaleString()}</strong>
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">Amendment Total:</span>
                            <span className="text-primary font-black text-base">
                              {order?.currencySymbol || ''}{totalValSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <Button
                  variant="outline"
                  onClick={() => setSelectedAmendment(null)}
                  className="px-6 rounded-full font-semibold border-slate-200 dark:border-slate-700"
                >
                  Close
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <EmailCustomerModal 
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        orderData={order}
        sourceType="order"
      />
    </div>
  );
}
