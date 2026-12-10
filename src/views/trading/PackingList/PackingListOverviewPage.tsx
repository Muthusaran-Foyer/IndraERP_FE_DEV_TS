import { AuditLogViewer } from '@/components/ui/AuditLogViewer';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { apiClient } from '@/lib/api-client';
import { tradingPackingListService } from '@/services/trading/tradingPackingListService';
import { format } from 'date-fns';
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
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbSeparator, BreadcrumbPage } from '@/components/ui/breadcrumb';



import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { TradingTransactionWorkflowTimeline } from '@/components/trading/TradingTransactionWorkflowTimeline';
import { resolveTradingApprovalStatus, getTradingApprovalStampStyle } from '@/utils/approvalStatusUtils';
import { DocumentApprovalStatusTab, useDocumentApprovalStatus } from '@/components/approvals/DocumentApprovalStatusTab';
import { resolveDocumentTransactionCode } from '@/utils/agencyTransactionUtils';


const extractSingleItem = (response: any) => {
  const data = response?.data !== undefined ? response.data : response;
  if (data && typeof data === 'object' && Array.isArray(data.results)) {
    return data.results[0] || null;
  }
  if (Array.isArray(data)) {
    return data[0] || null;
  }
  return data;
};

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

export default function TradingPackingListOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'TRANSACTION' | 'HISTORY' | 'APPROVAL_STATUS'>('OVERVIEW');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const autogenCode = React.useMemo(
    () => resolveDocumentTransactionCode(data, [data?.pl_code, data?.packing_list_code, data?.code], id),
    [data, id]
  );

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['tradingPackingListWorkflow', autogenCode],
    queryFn: () => tradingPackingListService.getPackingListWorkflow(autogenCode!),
    enabled: !!autogenCode && activeTab === 'TRANSACTION',
  });

  const {
    approvalData,
    isLoading: isApprovalLoading,
    isFetching: isApprovalFetching,
    hasApprovalTab,
    refetch: refetchApprovalStatus,
  } = useDocumentApprovalStatus('trading', autogenCode || id, 'packing_list', data);

  const { data: prodData, isLoading: isLoadingProducts } = useQuery({
    queryKey: ['productsAll'],
    queryFn: () => dropdownService.getProductsWithoutPagination()
  });
  const fullProducts = Array.isArray(prodData) ? prodData : prodData?.data || [];



  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        let response: any = await tradingPackingListService.getPackingListById(id!);
        let extracted = extractSingleItem(response);

        if (!extracted) {
          response = await tradingPackingListService.getPackingListAdditional(id!);
          extracted = extractSingleItem(response);
        }

        if (!extracted) {
          response = await tradingPackingListService.searchPackingList(id!);
          extracted = extractSingleItem(response);
        }

        setData(extracted);
      } catch (error) {
        console.error("Failed to fetch details", error);
      } finally {
        setLoading(false);
      }
    };
    if (id) {
      fetchData();
    }
  }, [id]);

  const formatDateSafe = (dateStr: any) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr);
      return format(d, 'yyyy-MM-dd');
    } catch (e) {
      return String(dateStr);
    }
  };

  const getCustomerName = (cust: any) => {
    if (typeof cust === 'object' && cust !== null) {
      return cust.com_displayname || cust.com_name || cust.com_code || cust.name || cust.id || 'N/A';
    }
    return cust || 'N/A';
  };
  const getOrderNo = (order: any) => {
    if (typeof order === 'object' && order !== null) {
      return order.so_code || order.code || order.order_no || order.id || 'N/A';
    }
    return order || 'N/A';
  };

  const packingList = {
    id: data?.id || id,
    code: data?.pl_code || data?.code || 'N/A',
    customerName: getCustomerName(data?.pl_customer_name) !== 'N/A' ? getCustomerName(data?.pl_customer_name) : getCustomerName(data?.pl_customer_id),
    date: formatDateSafe(data?.pl_date || data?.date),
    remarks: data?.pl_remarks || data?.remarks || '',
    orderNo: getOrderNo(data?.pl_order_no) !== 'N/A' ? getOrderNo(data?.pl_order_no) : getOrderNo(data?.orderNo),
    shipmentCode: (data?.pl_shipment_code || data?.shipmentCode || '')?.toString().trim() || 'N/A',
    status: resolveTradingApprovalStatus(data),
    items: data?.PD_PIDinTblPackingListTrading || data?.PD_PIDinTblPackingListStore || data?.items || data?.pd_items || data?.packing_list_details || data?.details || []
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500 font-medium">Loading...</div>;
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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/packing-list">Packing Lists</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>View Packing List</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2 mt-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Packing List Details
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('/trading/packing-list')}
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
                    Packing List
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">Date: {packingList.date}</span>
                </div>
                <h1 className="text-2xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-2">
                  {packingList.code}
                </h1>
                <div className="text-slate-500 dark:text-slate-400 mt-1 text-sm space-y-0.5">
                  <p>Customer: <span className="font-semibold text-slate-700 dark:text-slate-300">{packingList.customerName}</span></p>
                </div>
              </div>

              <div className="flex items-center gap-6 mt-6 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105 group-hover:rotate-[-5deg]",
                    getTradingApprovalStampStyle(packingList.status)
                  )}>
                    {packingList.status}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate(`/trading/packing-list/edit/${packingList.id}`)}
                    className="gap-2 border-slate-200 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-4 w-4" /> Edit Packing List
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
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Packing List Details</h3>

                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <User className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Customer Name</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{packingList.customerName}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Order No</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{packingList.orderNo}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Shipment Code</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{packingList.shipmentCode}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-400">Date Generated</p>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{packingList.date}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-2 space-y-6 text-left">
                      <div className="border border-slate-100 dark:border-slate-800/80 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-950">
                        <div className="p-4 bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800/80">
                          <h4 className="text-sm font-bold text-slate-850 dark:text-slate-100 flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Packed Articles
                          </h4>
                        </div>
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader className="bg-slate-50/30 dark:bg-slate-900/40">
                              <TableRow className="dark:border-slate-800">
                                <TableHead className="dark:text-slate-350">Item Code</TableHead>
                                <TableHead className="dark:text-slate-350 min-w-[200px]">Description</TableHead>
                                <TableHead className="text-right dark:text-slate-350">Packages</TableHead>
                                <TableHead className="text-right dark:text-slate-350">Net Wt. (kg)</TableHead>
                                <TableHead className="text-right dark:text-slate-350">Gross Wt. (kg)</TableHead>
                                <TableHead className="text-right dark:text-slate-350">Quantity</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {packingList.items.map((item: any, idx: number) => (
                                <TableRow key={item.id || idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-900/20 dark:border-slate-800">
                                  <TableCell className="font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                                    {(() => {
                                      const rawCode = item.pd_article_no || item.pld_product_id?.p_code || item.p_code || item.article_no || item.item_code || item.articleNo;
                                      if (rawCode && !isNaN(Number(rawCode))) {
                                        const prod = fullProducts.find((p: any) => String(p.id) === String(rawCode));
                                        if (prod) {
                                          return prod.p_code || prod.pr_code || prod.name || rawCode;
                                        }
                                      }
                                      return rawCode || 'N/A';
                                    })()}
                                  </TableCell>
                                  <TableCell className="text-slate-650 dark:text-slate-300 text-xs min-w-[200px] break-words whitespace-normal">
                                    {item.pd_design_no || item.pd_remarks || item.pld_description || item.p_description || item.description || item.remarks || 'N/A'}
                                  </TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">
                                    {item.pd_packing_units ?? item.pd_no_of_cones ?? item.pld_quantity ?? item.no_of_cones ?? item.packages ?? 0}
                                  </TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">
                                    {item.pd_nwtin_kgs ?? item.net_wt ?? item.netWt ?? 0}
                                  </TableCell>
                                  <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200 text-xs">
                                    {item.pd_gwtin_kgs ?? item.gross_wt ?? item.grossWt ?? 0}
                                  </TableCell>
                                  <TableCell className="text-right font-bold text-slate-900 dark:text-white text-xs">
                                    {item.pd_no_of_pieces ?? item.pd_total_meters ?? item.quantity ?? item.qty ?? 0}
                                  </TableCell>
                                </TableRow>
                              ))}
                              {packingList.items.length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={6} className="text-center text-xs text-slate-400 py-6 italic">
                                    No packed items found
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </div>

                      {packingList.remarks && (
                        <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Remarks / Notes</h4>
                          <p className="text-xs text-slate-600 dark:text-slate-350 leading-relaxed">
                            {packingList.remarks}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'TRANSACTION' && (
                  <div className="py-8 max-w-4xl mx-auto text-left">
                    <h3 className="text-lg font-bold text-slate-850 dark:text-slate-100 mb-8">Trading Workflow Lifecycle</h3>
                    <TradingTransactionWorkflowTimeline workflowData={workflowData} isLoading={isLoadingWorkflow || loading} />
                  </div>
                )}

                {activeTab === 'HISTORY' && (
                  <div className="py-2 w-full space-y-6">
                    <AuditLogViewer
                      moduleName="tradingapp"
                      modelName="Tblpackinglisttrading"
                      objectId={String(data?.id || id)}
                      showControls={false}
                      showModuleColumn={false}
                    />
                  </div>
                )}

                {activeTab === 'APPROVAL_STATUS' && (
                  <DocumentApprovalStatusTab
                    module="trading"
                    transactionId={autogenCode || id || ''}
                    stageType="packing_list"
                    approvalData={approvalData}
                    isLoading={isApprovalLoading}
                    isFetching={isApprovalFetching}
                    onRefresh={refetchApprovalStatus}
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
