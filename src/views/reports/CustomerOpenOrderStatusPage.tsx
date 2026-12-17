import React, { useState, useMemo, useRef } from 'react';
import { 
  Users, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Eye, 
  Filter,
  Loader2,
  Package,
  Truck,
  Calendar,
  FileText,
  CreditCard,
  Layers,
  Scale
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { 
  reportsService, 
  OpenOrderStatusItem,
  OpenOrderStatusMain,
  OpenOrderStatusSub,
  OpenOrderStatusSummary
} from '@/services/reportsService';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// Helper formatting functions
const fmtQty = (val?: number | null) =>
  (val ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

const fmtAmt = (val?: number | null) =>
  (val ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const cleanName = (val?: string) => {
  if (!val) return '-';
  const cleaned = val.replace(/\s*\/\/\s*DETAILS NOT AVAILABLE/gi, '').trim();
  return cleaned || '-';
};

export default function CustomerOpenOrderStatusPage() {
  const { primaryColor } = useStore();
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Filter Form States (TYPE, SALES PERSON, CUSTOMER NAME, DURATION, DATES)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('ALL');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Active Applied Filter States for API Query
  const [activeType, setActiveType] = useState(defaultReportType);

  React.useEffect(() => {
    if (!canAll && (typeFilter === 'ALL' || activeType === 'ALL')) {
      setTypeFilter(defaultReportType);
      setActiveType(defaultReportType);
    } else if (!canTrading && (typeFilter === '2' || activeType === '2')) {
      setTypeFilter('3');
      setActiveType('3');
    } else if (!canStore && (typeFilter === '3' || activeType === '3')) {
      setTypeFilter('2');
      setActiveType('2');
    }
  }, [canAll, canTrading, canStore, defaultReportType, typeFilter, activeType]);
  const [activeSalesPerson, setActiveSalesPerson] = useState('ALL');
  const [activeCustomer, setActiveCustomer] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('ALL');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Expansion & Modal States
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [expandedSchedules, setExpandedSchedules] = useState<Record<string, boolean>>({});
  const [expandedShipments, setExpandedShipments] = useState<Record<string, boolean>>({});
  const [expandedInvoices, setExpandedInvoices] = useState<Record<string, boolean>>({});
  const [selectedOrder, setSelectedOrder] = useState<OpenOrderStatusItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Dropdown Queries
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['dropdowns', 'salesPersons'],
    queryFn: dropdownService.getSalesPersons,
    staleTime: 1000 * 60 * 5,
  });

  const { data: customersRes } = useQuery({
    queryKey: ['dropdowns', 'customers'],
    queryFn: dropdownService.getCustomers,
    staleTime: 1000 * 60 * 5,
  });

  const salesPersonsData = useMemo(() => {
    const raw = Array.isArray(salesPersonsRes) ? salesPersonsRes : (salesPersonsRes?.data || salesPersonsRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.display_name || item.name || item.username || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [salesPersonsRes]);

  const customersData = useMemo(() => {
    const raw = Array.isArray(customersRes) ? customersRes : (customersRes?.data || customersRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.com_name || item.company_name || item.name || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [customersRes]);

  // Label resolvers for dropdown triggers
  const getTypeLabel = (val: string) => {
    if (val === '1') return 'AGENCY';
    if (val === '2') return 'TRADING';
    if (val === '3') return 'STORE';
    return 'ALL';
  };

  const getSalesPersonLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = salesPersonsData.find((sp) => sp.value === val);
    return found ? found.label : val;
  };

  const getCustomerLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = customersData.find((c) => c.value === val);
    return found ? found.label : val;
  };

  const getDurationLabel = (val: string) => {
    if (val === '1') return 'THIS MONTH';
    if (val === '2') return 'LAST MONTH';
    if (val === '3') return 'LAST 3 MONTHS';
    if (val === '7') return 'CUSTOM DATE';
    return 'ALL';
  };

  // Query for POST /api/reports/customer-open-order-status/
  const { data: reportResponse, isLoading } = useQuery({
    queryKey: [
      'customerOpenOrderStatusReport',
      activeType,
      activeSalesPerson,
      activeCustomer,
      activeDuration,
      activeStartDate,
      activeEndDate,
      page,
      pageSize
    ],
    queryFn: async () => {
      const payload: Record<string, any> = {
        duration: activeDuration === 'ALL' || !activeDuration ? 'all' : activeDuration.toLowerCase(),
        business_type: activeType === '2' || activeType === 'trading'
          ? 'trading'
          : activeType === '3' || activeType === 'store'
            ? 'store'
            : 'all',
        order_status: 'OPEN',
        page: page,
        page_size: pageSize
      };

      if (activeDuration === '7') {
        if (activeStartDate) payload.from_date = activeStartDate;
        if (activeEndDate) payload.to_date = activeEndDate;
      }

      if (activeCustomer && activeCustomer !== 'ALL' && activeCustomer !== 'all') {
        const custId = Number(activeCustomer);
        if (!isNaN(custId)) payload.customer_id = custId;
        const found = customersData.find(c => c.value === activeCustomer);
        payload.customer_name = found ? found.label : activeCustomer;
      }

      if (activeSalesPerson && activeSalesPerson !== 'ALL' && activeSalesPerson !== 'all') {
        const found = salesPersonsData.find(sp => sp.value === activeSalesPerson);
        payload.sales_person_name = found ? found.label : activeSalesPerson;
      }

      return reportsService.getCustomerOpenOrderStatusReport(payload as any);
    },
    enabled: hasApplied,
    retry: 1,
    staleTime: 1000 * 60 * 2,
  });

  const handleApplyFilters = () => {
    setPage(1);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveCustomer(customerFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    setHasApplied(true);
    toast.success("Customer open order status filters applied.");
  };

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const amount = direction === 'left' ? -350 : 350;
      tableContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  const toggleRowExpand = (rowId: string) => {
    setExpandedRows(prev => ({
      ...prev,
      [rowId]: !prev[rowId]
    }));
  };

  const toggleScheduleExpand = (key: string) => {
    setExpandedSchedules(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const toggleShipmentExpand = (key: string) => {
    setExpandedShipments(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const toggleInvoiceExpand = (key: string) => {
    setExpandedInvoices(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  // Summary Metrics from API
  const apiSummary: OpenOrderStatusSummary | null = useMemo(() => {
    return (reportResponse?.summary as any) || (reportResponse?.data?.summary as any) || null;
  }, [reportResponse]);

  const apiPagination = useMemo(() => {
    return reportResponse?.pagination || reportResponse?.data?.pagination || null;
  }, [reportResponse]);

  // Normalized items mapping to { main, sub } format
  const reportRows: OpenOrderStatusItem[] = useMemo(() => {
    const rawData = Array.isArray(reportResponse?.results)
      ? reportResponse.results
      : Array.isArray(reportResponse?.data?.results)
        ? reportResponse.data.results
        : Array.isArray(reportResponse?.data)
          ? reportResponse.data
          : (Array.isArray(reportResponse) ? reportResponse : []);

    return rawData.map((item: any, idx: number) => {
      if (item && item.main) {
        return item as OpenOrderStatusItem;
      }

      // Fallback normalizer for flat items
      return {
        main: {
          po_no: item.po_no || item.sub_po || item.po_number || `PO-${idx + 1}`,
          po_date: item.po_date || item.ertex_etd || '-',
          invoice_no: item.invoice_no || item.inv_no || '-',
          inv_date: item.inv_date || item.invoice_date || '-',
          product: item.product || item.product_name || '-',
          items: item.items || item.item_code || '-',
          product_qty: Number(item.product_qty ?? item.quantity ?? 0),
          schedule_qty: Number(item.schedule_qty ?? item.quantity ?? 0),
          shipment_qty: Number(item.shipment_qty ?? item.quantity ?? 0),
          balance_qty: Number(item.balance_qty ?? 0),
          uom: String(item.uom || 'KGS'),
          customer_name: item.customer_name || '-',
          supplier_name: item.supplier_name || '-',
          business_type: item.business_type || 'TRADING',
          order_status: item.order_status || (item.is_pending ? 'OPEN' : 'CLOSED')
        },
        sub: item.sub || {
          po: {
            po_id: idx + 1,
            po_no: item.po_no || item.sub_po || `PO-${idx + 1}`,
            po_date: item.po_date || item.ertex_etd || '-',
            ordered_qty: Number(item.product_qty ?? item.quantity ?? 0),
            unit_price: Number(item.unit_price ?? 0),
            total_value: Number(item.total_value ?? item.value ?? item.value_eur ?? 0),
            uom: String(item.uom || 'KGS')
          },
          shipments: []
        }
      };
    });
  }, [reportResponse]);

  const renderOrderStatusBadge = (status?: string) => {
    const s = (status || '').toUpperCase().trim();
    if (s === 'CLOSED' || s === 'COMPLETED' || s === 'SHIPPED' || s === 'BILLED' || s === 'RECEIVED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
          {s}
        </span>
      );
    }
    if (s === 'OPEN' || s === 'PENDING' || s === 'SCHEDULED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40">
          {s}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/40">
        {s || '-'}
      </span>
    );
  };

  // Render Beautiful Multi-Level Tree Rows inside Table Body
  const renderTreeRows = (row: OpenOrderStatusItem, idx: number) => {
    const rowId = `row-${idx}`;
    const isExpanded = !!expandedRows[rowId];
    const main = row.main || {} as OpenOrderStatusMain;
    const sub = row.sub;

    return (
      <React.Fragment key={rowId}>
        {/* ── LEVEL 0: MAIN PO ROW ── */}
        <tr
          style={{ borderLeft: `4px solid ${primaryColor}` }}
          className="bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors font-medium border-b border-slate-200 dark:border-slate-800"
        >
          {/* Tree Toggle Column */}
          <td className="py-3 px-2 text-center border-r border-slate-200/80 dark:border-slate-700/60">
            <button
              onClick={() => toggleRowExpand(rowId)}
              className="p-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-slate-500 cursor-pointer"
              title={isExpanded ? "Collapse Tree" : "Expand Tree"}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </td>

          {/* CUSTOMER PO NO & DATE */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
            <span className="inline-block px-2.5 py-1 rounded text-xs border font-bold bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 whitespace-nowrap">
              {(main as any).customer_po_no && (main as any).customer_po_no !== 'N/A' ? (main as any).customer_po_no : (main.po_no || '-')}
            </span>
            {main.po_date && (
              <span className="block text-[10px] text-slate-400 font-mono mt-0.5">{main.po_date}</span>
            )}
          </td>

          {/* OUR PO NO */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
            {(main as any).supplier_po_no && (main as any).supplier_po_no !== 'N/A' ? (
              <span className="inline-block px-2 py-0.5 rounded text-[11px] border font-mono font-bold bg-slate-50 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 whitespace-nowrap">
                {(main as any).supplier_po_no}
              </span>
            ) : (
              <span className="text-slate-400 text-[11px]">-</span>
            )}
          </td>

          {/* CUSTOMER NAME */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-slate-900 dark:text-white max-w-[190px]">
            <div className="truncate" title={cleanName(main.customer_name)}>
              {cleanName(main.customer_name)}
            </div>
          </td>

          {/* SUPPLIER NAME */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 max-w-[190px]">
            <div className="truncate" title={cleanName(main.supplier_name)}>
              {cleanName(main.supplier_name)}
            </div>
          </td>

          {/* PRODUCT / ITEMS */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 max-w-[230px]">
            <div className="font-semibold text-slate-800 dark:text-slate-200 truncate" title={main.product}>
              {main.product || '-'}
            </div>
            {main.items && (
              <span className="inline-block text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                Item: {main.items}
              </span>
            )}
          </td>

          {/* UOM */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {main.uom || 'KGS'}
          </td>

          {/* PRODUCT QTY */}
          <td className="py-3 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
            {fmtQty(main.product_qty)}
          </td>

          {/* SCHEDULE QTY */}
          <td className="py-3 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-sky-700 dark:text-sky-400">
            {fmtQty(main.schedule_qty)}
          </td>

          {/* SHIPMENT QTY */}
          <td className="py-3 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-amber-700 dark:text-amber-400">
            {fmtQty(main.shipment_qty)}
          </td>

          {/* BALANCE QTY */}
          <td className="py-3 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-black text-rose-600 dark:text-rose-400">
            <div>{fmtQty(main.balance_qty)}</div>
            {Number(main.product_qty || 0) > 0 && (
              <div className="mt-1 h-1 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{
                    width: `${Math.min(100, Math.round((Number(main.shipment_qty || 0) / Number(main.product_qty)) * 100))}%`
                  }}
                />
              </div>
            )}
          </td>

          {/* BUSINESS TYPE */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 uppercase font-bold text-[11px] text-slate-600 dark:text-slate-300">
            {main.business_type || 'TRADING'}
          </td>

          {/* ORDER STATUS */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
            {renderOrderStatusBadge(main.order_status)}
          </td>

          {/* ACTION */}
          <td className="py-3 px-3 text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedOrder(row);
                setIsModalOpen(true);
              }}
              className="h-7 px-2 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/50"
            >
              <Eye className="w-3.5 h-3.5 mr-1" />
              Details
            </Button>
          </td>
        </tr>

        {/* ── EXPANDED HIERARCHY TREE NODES (INTERACTIVE DRILL DOWN: PO -> SCHEDULE -> SHIPMENT -> INVOICE -> PAYMENT) ── */}
        {isExpanded && sub && (
          <>
            {/* LEVEL 1: SUB PO ROW */}
            {sub.po && (
              <tr className="bg-indigo-50/40 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/40 text-xs font-semibold">
                <td className="py-2.5 px-3 pl-8 text-indigo-600 dark:text-indigo-400" colSpan={3}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-400 font-bold">├─</span>
                    <Package className="w-3.5 h-3.5 text-indigo-500" />
                    <span className="font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Sub PO: {sub.po.po_no}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">Date: {sub.po.po_date}</span>
                  </div>
                </td>
                <td className="py-2.5 px-3" colSpan={2}>
                  <span className="text-slate-500 font-normal">Ordered: </span>
                  <strong className="text-slate-900 dark:text-white">{fmtQty(sub.po.ordered_qty)} {sub.po.uom || main.uom}</strong>
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                  {sub.po.uom || main.uom}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                  ${fmtAmt(sub.po.unit_price)} / unit
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-indigo-600 dark:text-indigo-400" colSpan={2}>
                  Val: ${fmtAmt(sub.po.total_value)}
                </td>
                <td className="py-2.5 px-3" colSpan={4} />
              </tr>
            )}

            {/* LEVEL 2: SCHEDULES (CLICK TO TOGGLE SHIPMENTS) */}
            {sub.schedules && sub.schedules.length > 0 ? (
              sub.schedules.map((sch, schIdx) => {
                const schKey = `sch-${idx}-${sch.schedule_id || schIdx}`;
                const isSchExpanded = !!expandedSchedules[schKey];
                const hasShipments = sch.shipments && sch.shipments.length > 0;

                return (
                  <React.Fragment key={schKey}>
                    {/* SCHEDULE ROW */}
                    <tr className="bg-sky-50/50 dark:bg-sky-950/30 hover:bg-sky-100/70 dark:hover:bg-sky-900/40 transition-colors border-b border-sky-100 dark:border-sky-900/30 text-[11px]">
                      <td className="py-2 px-3 pl-12" colSpan={4}>
                        <div className="flex items-center gap-2">
                          {hasShipments ? (
                            <button
                              onClick={() => toggleScheduleExpand(schKey)}
                              className="p-0.5 rounded hover:bg-sky-200 dark:hover:bg-sky-800 text-sky-700 dark:text-sky-300 transition-colors cursor-pointer"
                              title={isSchExpanded ? "Collapse Shipments" : "Expand Shipments"}
                            >
                              {isSchExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                          ) : (
                            <span className="w-3.5 inline-block" />
                          )}
                          <span className="font-mono text-slate-400">│ &nbsp; ├─</span>
                          <Calendar className="w-3.5 h-3.5 text-sky-500" />
                          <span
                            onClick={() => hasShipments && toggleScheduleExpand(schKey)}
                            className={cn("font-bold font-mono text-slate-800 dark:text-slate-200", hasShipments && "cursor-pointer hover:underline")}
                          >
                            Schedule: {sch.schedule_no}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">Scheduled Date: {sch.scheduled_date}</span>
                          {hasShipments && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-300 border border-sky-300/40">
                              {sch.shipments!.length} Shipment{sch.shipments!.length > 1 ? 's' : ''} {isSchExpanded ? '▲' : '▼'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-sky-600 dark:text-sky-400" colSpan={4}>
                        Scheduled Qty: {fmtQty(sch.scheduled_qty)}
                      </td>
                      <td className="py-2 px-3 text-center" colSpan={2}>
                        {renderOrderStatusBadge(sch.status || 'SCHEDULED')}
                      </td>
                      <td className="py-2 px-3" colSpan={4} />
                    </tr>

                    {/* LEVEL 3: SHIPMENTS (SHOWN ONLY IF SCHEDULE IS EXPANDED) */}
                    {isSchExpanded && sch.shipments && sch.shipments.map((shipment, sIdx) => {
                      const shipKey = `ship-${idx}-${schIdx}-${shipment.shipment_id || sIdx}`;
                      const isShipExpanded = !!expandedShipments[shipKey];
                      const hasInvoices = shipment.invoices && shipment.invoices.length > 0;

                      return (
                        <React.Fragment key={shipKey}>
                          {/* SHIPMENT ROW */}
                          <tr className="bg-emerald-50/40 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors border-b border-emerald-100 dark:border-emerald-900/30 text-xs">
                            <td className="py-2.5 px-3 pl-16" colSpan={4}>
                              <div className="flex items-center gap-2">
                                {hasInvoices ? (
                                  <button
                                    onClick={() => toggleShipmentExpand(shipKey)}
                                    className="p-0.5 rounded hover:bg-emerald-200 dark:hover:bg-emerald-800 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                                    title={isShipExpanded ? "Collapse Invoices" : "Expand Invoices"}
                                  >
                                    {isShipExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                  </button>
                                ) : (
                                  <span className="w-3.5 inline-block" />
                                )}
                                <span className="font-mono text-slate-400 font-bold">│ &nbsp; │ &nbsp; ├─</span>
                                <Truck className="w-3.5 h-3.5 text-emerald-600" />
                                <span
                                  onClick={() => hasInvoices && toggleShipmentExpand(shipKey)}
                                  className={cn("font-bold text-slate-900 dark:text-white font-mono", hasInvoices && "cursor-pointer hover:underline")}
                                >
                                  Shipment #{shipment.shipment_no}
                                </span>
                                <span className="text-[10px] text-slate-500 font-mono">Date: {shipment.shipment_date}</span>
                                {hasInvoices && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300/40">
                                    {shipment.invoices!.length} Invoice{shipment.invoices!.length > 1 ? 's' : ''} {isShipExpanded ? '▲' : '▼'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-[11px]" colSpan={2}>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span>Container: <strong className="font-mono text-slate-900 dark:text-white">{shipment.container_no || 'N/A'}</strong></span>
                                {hasInvoices && shipment.invoices!.map((inv: any, iIdx: number) => (
                                  <span
                                    key={inv.invoice_id || iIdx}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold border border-amber-300/50"
                                  >
                                    Inv: {inv.invoice_no} ({fmtQty(inv.invoice_qty ?? shipment.shipped_qty)})
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400" colSpan={3}>
                              Shipped: {fmtQty(shipment.shipped_qty)}
                            </td>
                            <td className="py-2.5 px-3 text-center" colSpan={2}>
                              {renderOrderStatusBadge(shipment.status || 'SHIPPED')}
                            </td>
                            <td className="py-2.5 px-3" colSpan={3} />
                          </tr>

                          {/* LEVEL 4: INVOICES (SHOWN ONLY IF SHIPMENT IS EXPANDED) */}
                          {isShipExpanded && shipment.invoices && shipment.invoices.map((inv, invIdx) => {
                            const invKey = `inv-${idx}-${schIdx}-${sIdx}-${inv.invoice_id || invIdx}`;
                            const isInvExpanded = !!expandedInvoices[invKey];
                            const hasPayments = inv.payments && inv.payments.length > 0;

                            return (
                              <React.Fragment key={invKey}>
                                {/* INVOICE ROW */}
                                <tr className="bg-amber-50/40 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 transition-colors border-b border-amber-100 dark:border-amber-900/30 text-[11px]">
                                  <td className="py-2 px-3 pl-20" colSpan={4}>
                                    <div className="flex items-center gap-2">
                                      {hasPayments ? (
                                        <button
                                          onClick={() => toggleInvoiceExpand(invKey)}
                                          className="p-0.5 rounded hover:bg-amber-200 dark:hover:bg-amber-800 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                                          title={isInvExpanded ? "Collapse Payments" : "Expand Payments"}
                                        >
                                          {isInvExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                        </button>
                                      ) : (
                                        <span className="w-3.5 inline-block" />
                                      )}
                                      <span className="font-mono text-slate-400">│ &nbsp; │ &nbsp; │ &nbsp; ├─</span>
                                      <FileText className="w-3.5 h-3.5 text-amber-500" />
                                      <span
                                        onClick={() => hasPayments && toggleInvoiceExpand(invKey)}
                                        className={cn("font-bold font-mono text-slate-800 dark:text-slate-200", hasPayments && "cursor-pointer hover:underline")}
                                      >
                                        Invoice: #{inv.invoice_no}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-mono">Invoice Date: {inv.invoice_date}</span>
                                      {hasPayments && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300 border border-purple-300/40">
                                          {inv.payments!.length} Payment{inv.payments!.length > 1 ? 's' : ''} {isInvExpanded ? '▲' : '▼'}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-extrabold text-emerald-600 dark:text-emerald-400" colSpan={4}>
                                    Inv Qty: {fmtQty((inv as any).invoice_qty ?? shipment.shipped_qty)} &bull; Inv Amt: ${fmtAmt(inv.invoice_amount)}
                                  </td>
                                  <td className="py-2 px-3 text-center" colSpan={2}>
                                    {renderOrderStatusBadge(inv.status || 'BILLED')}
                                  </td>
                                  <td className="py-2 px-3" colSpan={4} />
                                </tr>

                                {/* LEVEL 5: PAYMENTS (SHOWN ONLY IF INVOICE IS EXPANDED) */}
                                {isInvExpanded && inv.payments && inv.payments.map((pmt, pmtIdx) => (
                                  <tr key={pmt.payment_id || pmtIdx} className="bg-purple-50/30 dark:bg-purple-950/30 border-b border-purple-100 dark:border-purple-900/20 text-[11px]">
                                    <td className="py-1.5 px-3 pl-24" colSpan={4}>
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono text-slate-400">│ &nbsp; │ &nbsp; │ &nbsp; │ &nbsp; └─</span>
                                        <CreditCard className="w-3 h-3 text-purple-500" />
                                        <span className="font-bold font-mono text-slate-700 dark:text-slate-300">
                                          Payment: {pmt.payment_no}
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-mono">Payment Date: {pmt.payment_date}</span>
                                      </div>
                                    </td>
                                    <td className="py-1.5 px-3 text-right font-mono font-bold text-purple-700 dark:text-purple-300" colSpan={4}>
                                      Paid Amount: ${fmtAmt(pmt.paid_amount)}
                                    </td>
                                    <td className="py-1.5 px-3 text-center" colSpan={2}>
                                      {renderOrderStatusBadge(pmt.payment_status || 'RECEIVED')}
                                    </td>
                                    <td className="py-1.5 px-3" colSpan={4} />
                                  </tr>
                                ))}
                              </React.Fragment>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                );
              })
            ) : (
              /* LEGACY FALLBACK FOR FLAT SHIPMENTS DIRECTLY UNDER SUB */
              sub.shipments && sub.shipments.map((shipment, sIdx) => {
                const shipKey = `flat-ship-${idx}-${shipment.shipment_id || sIdx}`;
                const isShipExpanded = !!expandedShipments[shipKey];
                const hasInvoices = shipment.invoices && shipment.invoices.length > 0;

                return (
                  <React.Fragment key={shipKey}>
                    <tr className="bg-emerald-50/40 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition-colors border-b border-emerald-100 dark:border-emerald-900/30 text-xs">
                      <td className="py-2.5 px-3 pl-12" colSpan={4}>
                        <div className="flex items-center gap-2">
                          {hasInvoices ? (
                            <button
                              onClick={() => toggleShipmentExpand(shipKey)}
                              className="p-0.5 rounded hover:bg-emerald-200 dark:hover:bg-emerald-800 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                              title={isShipExpanded ? "Collapse Invoices" : "Expand Invoices"}
                            >
                              {isShipExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                          ) : (
                            <span className="w-3.5 inline-block" />
                          )}
                          <span className="font-mono text-slate-400 font-bold">│ &nbsp; ├─</span>
                          <Truck className="w-3.5 h-3.5 text-emerald-600" />
                          <span
                            onClick={() => hasInvoices && toggleShipmentExpand(shipKey)}
                            className={cn("font-bold text-slate-900 dark:text-white font-mono", hasInvoices && "cursor-pointer hover:underline")}
                          >
                            Shipment #{shipment.shipment_no}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">Date: {shipment.shipment_date}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 text-[11px]" colSpan={2}>
                        Container: <strong className="font-mono text-slate-900 dark:text-white">{shipment.container_no || 'N/A'}</strong> | Liner: <strong>{shipment.vessel_liner || 'N/A'}</strong>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400" colSpan={3}>
                        Shipped: {fmtQty(shipment.shipped_qty)}
                      </td>
                      <td className="py-2.5 px-3 text-center" colSpan={2}>
                        {renderOrderStatusBadge(shipment.status || 'SHIPPED')}
                      </td>
                      <td className="py-2.5 px-3" colSpan={3} />
                    </tr>

                    {isShipExpanded && shipment.invoices && shipment.invoices.map((inv, invIdx) => {
                      const invKey = `flat-inv-${idx}-${sIdx}-${inv.invoice_id || invIdx}`;
                      const isInvExpanded = !!expandedInvoices[invKey];
                      const hasPayments = inv.payments && inv.payments.length > 0;

                      return (
                        <React.Fragment key={invKey}>
                          <tr className="bg-amber-50/40 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 transition-colors border-b border-amber-100 dark:border-amber-900/30 text-[11px]">
                            <td className="py-2 px-3 pl-16" colSpan={4}>
                              <div className="flex items-center gap-2">
                                {hasPayments ? (
                                  <button
                                    onClick={() => toggleInvoiceExpand(invKey)}
                                    className="p-0.5 rounded hover:bg-amber-200 dark:hover:bg-amber-800 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
                                    title={isInvExpanded ? "Collapse Payments" : "Expand Payments"}
                                  >
                                    {isInvExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                  </button>
                                ) : (
                                  <span className="w-3.5 inline-block" />
                                )}
                                <span className="font-mono text-slate-400">│ &nbsp; │ &nbsp; ├─</span>
                                <FileText className="w-3.5 h-3.5 text-amber-500" />
                                <span
                                  onClick={() => hasPayments && toggleInvoiceExpand(invKey)}
                                  className={cn("font-bold font-mono text-slate-800 dark:text-slate-200", hasPayments && "cursor-pointer hover:underline")}
                                >
                                  Invoice: #{inv.invoice_no}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">Invoice Date: {inv.invoice_date}</span>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-extrabold text-emerald-600 dark:text-emerald-400" colSpan={4}>
                              Inv Amount: ${fmtAmt(inv.invoice_amount)}
                            </td>
                            <td className="py-2 px-3 text-center" colSpan={2}>
                              {renderOrderStatusBadge(inv.status || 'BILLED')}
                            </td>
                            <td className="py-2 px-3" colSpan={4} />
                          </tr>

                          {isInvExpanded && inv.payments && inv.payments.map((pmt, pmtIdx) => (
                            <tr key={pmt.payment_id || pmtIdx} className="bg-purple-50/30 dark:bg-purple-950/30 border-b border-purple-100 dark:border-purple-900/20 text-[11px]">
                              <td className="py-1.5 px-3 pl-20" colSpan={4}>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-slate-400">│ &nbsp; │ &nbsp; │ &nbsp; └─</span>
                                  <CreditCard className="w-3 h-3 text-purple-500" />
                                  <span className="font-bold font-mono text-slate-700 dark:text-slate-300">
                                    Payment: {pmt.payment_no}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">Payment Date: {pmt.payment_date}</span>
                                </div>
                              </td>
                              <td className="py-1.5 px-3 text-right font-mono font-bold text-purple-700 dark:text-purple-300" colSpan={4}>
                                Paid Amount: ${fmtAmt(pmt.paid_amount)}
                              </td>
                              <td className="py-1.5 px-3 text-center" colSpan={2}>
                                {renderOrderStatusBadge(pmt.payment_status || 'RECEIVED')}
                              </td>
                              <td className="py-1.5 px-3" colSpan={4} />
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                );
              })
            )}
          </>
        )}
      </React.Fragment>
    );
  };

  return (
    <div className="flex flex-col gap-5 w-full pb-10 text-left">
      {/* 1. Header Section */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Customer Open Order Status Report
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Comprehensive customer open sales order hierarchy matrix with shipment, schedule, invoice, and payment tracking.
          </p>
        </div>
      </div>

      {/* 2. Summary KPI Metrics Cards Header */}
      {hasApplied && apiSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Total Records</span>
              <Layers className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {apiSummary.total_records?.toLocaleString('en-US') || 0}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Product Qty</span>
              <Package className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {fmtQty(apiSummary.total_product_quantity)}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Scheduled Qty</span>
              <Clock className="w-4 h-4 text-sky-500" />
            </div>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {fmtQty(apiSummary.total_scheduled_quantity)}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Shipment Qty</span>
              <Truck className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {fmtQty(apiSummary.total_shipment_quantity)}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Balance Qty</span>
              <Scale className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-lg font-black text-slate-900 dark:text-white">
              {fmtQty(apiSummary.total_balance_quantity)}
            </p>
          </div>
        </div>
      )}

      {/* 3. Standard ERP Filter Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-end gap-4 sm:gap-5">
          {/* TYPE */}
          <div className="space-y-1.5 w-full sm:w-[130px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">TYPE</Label>
            <Select value={typeFilter} onValueChange={(val) => setTypeFilter(val || '1')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="TRADING">{getTypeLabel(typeFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* SALES PERSON */}
          <div className="space-y-1.5 w-full sm:w-[170px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">SALES PERSON</Label>
            <Select value={salesPersonFilter} onValueChange={(val) => setSalesPersonFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getSalesPersonLabel(salesPersonFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[240px] max-w-[480px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {salesPersonsData.map((sp) => (
                  <SelectItem key={sp.value} value={sp.value} className="py-1.5 pr-8 pl-2.5 text-xs">{sp.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* CUSTOMER NAME */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">CUSTOMER NAME</Label>
            <Select value={customerFilter} onValueChange={(val) => setCustomerFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getCustomerLabel(customerFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[280px] max-w-[520px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {customersData.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="py-1.5 pr-8 pl-2.5 text-xs">{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* DURATION */}
          <div className="space-y-1.5 w-full sm:w-[160px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">DURATION</Label>
            <Select value={durationFilter} onValueChange={(val) => setDurationFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getDurationLabel(durationFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                <SelectItem value="1">THIS MONTH</SelectItem>
                <SelectItem value="2">LAST MONTH</SelectItem>
                <SelectItem value="3">LAST 3 MONTHS</SelectItem>
                <SelectItem value="7">CUSTOM DATE</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Custom Date Inputs */}
          {durationFilter === '7' && (
            <>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Start Date</Label>
                <Input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="h-9.5 text-xs font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl"
                />
              </div>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">End Date</Label>
                <Input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="h-9.5 text-xs font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl"
                />
              </div>
            </>
          )}

          {/* APPLY FILTERS BUTTON */}
          <div className="pt-2 sm:pt-0">
            <Button
              onClick={handleApplyFilters}
              disabled={isLoading}
              className="h-9.5 px-5 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-xs gap-2"
              style={{ backgroundColor: primaryColor }}
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Filter className="w-3.5 h-3.5" />}
              APPLY FILTERS
            </Button>
          </div>
        </div>
      </div>

      {/* 4. Main Data Hierarchy Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col">
        {/* Table Toolbar */}
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide uppercase">
              Customer Open Order Status Hierarchy Matrix
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              ({reportRows.length} records)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => scrollTable('left')}
              title="Scroll Table Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => scrollTable('right')}
              title="Scroll Table Right"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable Table Area */}
        <div ref={tableContainerRef} className="overflow-auto max-h-[580px] reports-scrollbar">
          <table className="w-full text-left text-xs border-collapse min-w-[1520px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-3 w-10 text-center border-r border-slate-200 dark:border-slate-700"></th>
                <th className="py-3 px-3 min-w-[140px] text-center border-r border-slate-200 dark:border-slate-700">
                  CUSTOMER PO NO & DATE
                </th>
                <th className="py-3 px-3 min-w-[120px] text-center border-r border-slate-200 dark:border-slate-700">
                  OUR PO NO
                </th>
                <th className="py-3 px-3 min-w-[150px] border-r border-slate-200 dark:border-slate-700">
                  CUSTOMER NAME
                </th>
                <th className="py-3 px-3 min-w-[150px] border-r border-slate-200 dark:border-slate-700">
                  SUPPLIER NAME
                </th>
                <th className="py-3 px-3 min-w-[180px] border-r border-slate-200 dark:border-slate-700">
                  PRODUCT / ITEMS
                </th>
                <th className="py-3 px-3 min-w-[70px] text-center border-r border-slate-200 dark:border-slate-700">
                  UOM
                </th>
                <th className="py-3 px-3 min-w-[100px] text-right border-r border-slate-200 dark:border-slate-700">
                  PRODUCT QTY
                </th>
                <th className="py-3 px-3 min-w-[100px] text-right border-r border-slate-200 dark:border-slate-700">
                  SCHEDULE QTY
                </th>
                <th className="py-3 px-3 min-w-[100px] text-right border-r border-slate-200 dark:border-slate-700">
                  SHIPMENT QTY
                </th>
                <th className="py-3 px-3 min-w-[100px] text-right border-r border-slate-200 dark:border-slate-700">
                  BALANCE QTY
                </th>
                <th className="py-3 px-3 min-w-[100px] text-center border-r border-slate-200 dark:border-slate-700">
                  BUSINESS TYPE
                </th>
                <th className="py-3 px-3 min-w-[110px] text-center border-r border-slate-200 dark:border-slate-700">
                  ORDER STATUS
                </th>
                <th className="py-3 px-3 min-w-[90px] text-center">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {!hasApplied ? (
                <tr>
                  <td colSpan={14} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Filter className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-1" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Select filters and click "Apply" to view report
                      </p>
                    </div>
                  </td>
                </tr>
              ) : isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="border-b border-slate-100 dark:border-slate-800">
                    {Array.from({ length: 14 }).map((_, cIdx) => (
                      <td key={cIdx} className="px-3 py-3">
                        <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : reportRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        No customer open order records found matching the selected filters.
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        Please adjust your filter options or date range and click Apply Filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                reportRows.map((row, idx) => renderTreeRows(row, idx))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary & Pagination */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-4">
            <span className="font-semibold">
              Showing <strong className="text-slate-900 dark:text-white">{reportRows.length}</strong> Open Orders
            </span>
            {apiSummary && (
              <div className="hidden sm:flex items-center gap-4 text-[11px] font-mono border-l border-slate-200 dark:border-slate-700 pl-4">
                <span>Total Product Qty: <strong>{fmtQty(apiSummary.total_product_quantity)}</strong></span>
                <span>Total Balance Qty: <strong>{fmtQty(apiSummary.total_balance_quantity)}</strong></span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* Page Size Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">Rows:</span>
              <Select value={String(pageSize)} onValueChange={(val) => { setPageSize(Number(val)); setPage(1); }}>
                <SelectTrigger className="h-7 w-[65px] text-[11px] font-bold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-md">
                  <SelectValue placeholder="5" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Page Navigation */}
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px] rounded-md font-bold"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Prev
              </Button>
              <span className="px-2 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200">
                Page {page}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px] rounded-md font-bold"
                onClick={() => setPage((p) => p + 1)}
                disabled={(apiPagination ? !apiPagination.has_next : reportRows.length < pageSize) || isLoading}
              >
                Next <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* DETAILS MODAL */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-left shadow-xl">
          {(() => {
            const m: any = selectedOrder?.main || {};
            const s: any = selectedOrder?.sub || {};
            const schedules: any[] = Array.isArray(s.schedules) ? s.schedules : [];
            const invoiceQty = schedules.reduce((acc, sch) => {
              const ships: any[] = Array.isArray(sch.shipments) ? sch.shipments : [];
              return acc + ships.reduce((sAcc, sh) => {
                const hasInv = Array.isArray(sh.invoices) && sh.invoices.some((inv: any) => inv.invoice_no && inv.invoice_no !== 'N/A');
                return sAcc + (hasInv ? Number(sh.shipped_qty || 0) : 0);
              }, 0);
            }, 0) || (m.invoice_no && m.invoice_no !== 'N/A' && m.invoice_no !== '-' ? Number(m.shipment_qty || 0) : 0);

            const custPoNo = m.customer_po_no && m.customer_po_no !== 'N/A' ? m.customer_po_no : (m.po_no || '-');
            const ourPoNo = m.supplier_po_no && m.supplier_po_no !== 'N/A' ? m.supplier_po_no : (s.po?.supplier_po_no || '-');
            const uomLabel = s.po?.uom || m.uom || '';

            return (
              <>
                <DialogHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2.5 pr-6">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <span className="text-base font-extrabold text-slate-900 dark:text-white">
                          Customer Open Order Details ({custPoNo})
                        </span>
                        <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          Comprehensive order status, quantity metrics, and item breakdown
                        </p>
                      </div>
                    </div>
                    {renderOrderStatusBadge(m.order_status)}
                  </DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-4 py-3 text-xs">
                  {/* Top Metric Cards: Order Qty, Schedule Qty, Shipment Qty, Invoice Qty, Balance Qty */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                      <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-0.5">Order Qty</span>
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {fmtQty(m.product_qty)} {uomLabel}
                      </span>
                    </div>
                    <div className="bg-sky-50/60 dark:bg-sky-950/30 p-3 rounded-xl border border-sky-200/70 dark:border-sky-800/60">
                      <span className="text-[10px] font-extrabold uppercase text-sky-600/80 dark:text-sky-400 block mb-0.5">Schedule Qty</span>
                      <span className="font-extrabold text-sm text-sky-700 dark:text-sky-300">
                        {fmtQty(m.schedule_qty)} {uomLabel}
                      </span>
                    </div>
                    <div className="bg-amber-50/60 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-200/70 dark:border-amber-800/60">
                      <span className="text-[10px] font-extrabold uppercase text-amber-600/80 dark:text-amber-400 block mb-0.5">Shipment Qty</span>
                      <span className="font-extrabold text-sm text-amber-700 dark:text-amber-300">
                        {fmtQty(m.shipment_qty)} {uomLabel}
                      </span>
                    </div>
                    <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-200/70 dark:border-emerald-800/60">
                      <span className="text-[10px] font-extrabold uppercase text-emerald-600/80 dark:text-emerald-400 block mb-0.5">Invoice Qty</span>
                      <span className="font-extrabold text-sm text-emerald-700 dark:text-emerald-300">
                        {fmtQty(invoiceQty)} {uomLabel}
                      </span>
                    </div>
                    <div className="bg-rose-50/60 dark:bg-rose-950/30 p-3 rounded-xl border border-rose-200/70 dark:border-rose-800/60">
                      <span className="text-[10px] font-extrabold uppercase text-rose-600/80 dark:text-rose-400 block mb-0.5">Balance Qty</span>
                      <span className="font-extrabold text-sm text-rose-600 dark:text-rose-400">
                        {fmtQty(m.balance_qty)} {uomLabel}
                      </span>
                    </div>
                  </div>

                  {/* Main Information Card */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-3">
                    <h4 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Main Information</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-slate-600 dark:text-slate-300">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Customer PO No &amp; Date</span>
                        <strong className="text-slate-900 dark:text-white font-bold">{custPoNo}</strong>
                        {m.po_date && <span className="block text-[10px] text-slate-400 font-mono">{m.po_date}</span>}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Our PO No</span>
                        <strong className="text-indigo-700 dark:text-indigo-300 font-mono font-bold">{ourPoNo}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Invoice No &amp; Date</span>
                        <strong className="text-slate-900 dark:text-white font-mono">{m.invoice_no || 'N/A'}</strong>
                        {m.inv_date && m.inv_date !== 'N/A' && <span className="block text-[10px] text-slate-400 font-mono">{m.inv_date}</span>}
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Business Type</span>
                        <strong className="text-slate-900 dark:text-white font-bold uppercase">{m.business_type || '-'}</strong>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Customer</span>
                        <strong className="text-slate-900 dark:text-white font-semibold text-xs">
                          {cleanName(m.customer_name)}
                        </strong>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Supplier</span>
                        <strong className="text-slate-900 dark:text-white font-semibold text-xs">
                          {cleanName(m.supplier_name)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Item Details Table */}
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
                      <h4 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Item Details</h4>
                    </div>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                          <th className="py-2.5 px-3 w-10 text-center">#</th>
                          <th className="py-2.5 px-3">Item Description</th>
                          <th className="py-2.5 px-3 w-28">Item Code</th>
                          <th className="py-2.5 px-3 w-24 text-right">Qty</th>
                          <th className="py-2.5 px-3 w-20 text-center">UOM</th>
                          <th className="py-2.5 px-3 w-24 text-right">Price</th>
                          <th className="py-2.5 px-3 w-28 text-right">Total Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b last:border-b-0 border-slate-100 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-3 text-center font-mono text-slate-400">1</td>
                          <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white leading-relaxed">
                            {m.product || '-'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                            {m.items || '-'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {fmtQty(s.po?.ordered_qty ?? m.product_qty)}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200/70 dark:border-indigo-800">
                              {uomLabel || 'KGS'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                            ${fmtAmt(s.po?.unit_price ?? 0)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                            ${fmtAmt(s.po?.total_value ?? 0)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}

          <DialogFooter className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <Button
              onClick={() => setIsModalOpen(false)}
              size="sm"
              className="text-white text-xs font-semibold px-5 rounded-xl"
              style={{ backgroundColor: primaryColor }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
