import React, { useState, useMemo, useRef } from 'react';
import { 
  FileCheck, 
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

export default function SupplierOpenOrderStatusPage() {
  const { primaryColor } = useStore();
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Filter Form States (TYPE, SALES PERSON, SUPPLIER NAME, DURATION, DATES)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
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
  const [activeSupplier, setActiveSupplier] = useState('ALL');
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

  const { data: suppliersRes } = useQuery({
    queryKey: ['dropdowns', 'suppliers'],
    queryFn: dropdownService.getSuppliers,
    staleTime: 1000 * 60 * 5,
  });

  const salesPersonsData = useMemo(() => {
    const raw = Array.isArray(salesPersonsRes) ? salesPersonsRes : (salesPersonsRes?.data || salesPersonsRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.display_name || item.name || item.username || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [salesPersonsRes]);

  const suppliersData = useMemo(() => {
    const raw = Array.isArray(suppliersRes) ? suppliersRes : (suppliersRes?.data || suppliersRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.com_name || item.company_name || item.name || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [suppliersRes]);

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

  const getSupplierLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = suppliersData.find((s) => s.value === val);
    return found ? found.label : val;
  };

  const getDurationLabel = (val: string) => {
    if (val === '1') return 'THIS MONTH';
    if (val === '2') return 'LAST MONTH';
    if (val === '3') return 'LAST 3 MONTHS';
    if (val === '7') return 'CUSTOM DATE';
    return 'ALL';
  };

  // Query for POST /api/reports/supplier-open-order-status/
  const { data: reportResponse, isLoading } = useQuery({
    queryKey: [
      'supplierOpenOrderStatusReport',
      activeType,
      activeSalesPerson,
      activeSupplier,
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

      if (activeSupplier && activeSupplier !== 'ALL' && activeSupplier !== 'all') {
        const suppId = Number(activeSupplier);
        if (!isNaN(suppId)) payload.supplier_id = suppId;
        const found = suppliersData.find(s => s.value === activeSupplier);
        payload.supplier_name = found ? found.label : activeSupplier;
      }

      if (activeSalesPerson && activeSalesPerson !== 'ALL' && activeSalesPerson !== 'all') {
        const found = salesPersonsData.find(sp => sp.value === activeSalesPerson);
        payload.sales_person_name = found ? found.label : activeSalesPerson;
      }

      return reportsService.getSupplierOpenOrderStatusReport(payload as any);
    },
    enabled: hasApplied,
    retry: 1,
    staleTime: 1000 * 60 * 2,
  });

  const handleApplyFilters = () => {
    setPage(1);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveSupplier(supplierFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    setHasApplied(true);
    toast.success("Supplier open order status filters applied.");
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

          {/* PO NO & DATE */}
          <td className="py-3 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
            <span className="inline-block px-2.5 py-1 rounded text-xs border font-bold bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300">
              {main.po_no || '-'}
            </span>
            {main.po_date && (
              <span className="block text-[10px] text-slate-400 font-mono mt-0.5">{main.po_date}</span>
            )}
          </td>

          {/* SUPPLIER NAME */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-slate-900 dark:text-white">
            {cleanName(main.supplier_name)}
          </td>

          {/* CUSTOMER NAME */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
            {cleanName(main.customer_name)}
          </td>

          {/* PRODUCT / ITEMS */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60">
            <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1" title={main.product}>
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
            {fmtQty(main.balance_qty)}
          </td>

          {/* INVOICE NO & DATE */}
          <td className="py-3 px-3 border-r border-slate-200/80 dark:border-slate-700/60 font-mono text-[11px]">
            {main.invoice_no && main.invoice_no !== '-' ? (
              <>
                <span className="text-slate-900 dark:text-white font-bold">{main.invoice_no}</span>
                {main.inv_date && (
                  <span className="block text-[10px] text-slate-400 font-mono">{main.inv_date}</span>
                )}
              </>
            ) : (
              <span className="text-slate-400 italic">N/A</span>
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
                <td className="py-2.5 px-3" colSpan={5} />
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
                                    Inv Amount: ${fmtAmt(inv.invoice_amount)}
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
            <FileCheck className="h-6 w-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
            Supplier Open Order Status Report
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Comprehensive purchase order hierarchy matrix with shipment, schedule, invoice, and payment tracking.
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

          {/* SUPPLIER NAME */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">SUPPLIER NAME</Label>
            <Select value={supplierFilter} onValueChange={(val) => setSupplierFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getSupplierLabel(supplierFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[280px] max-w-[520px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {suppliersData.map((s) => (
                  <SelectItem key={s.value} value={s.value} className="py-1.5 pr-8 pl-2.5 text-xs">{s.label}</SelectItem>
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
              Supplier Open Order Status Hierarchy Matrix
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
        <div ref={tableContainerRef} className="overflow-x-auto reports-scrollbar">
          <table className="w-full text-left text-xs border-collapse min-w-[1400px]">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-3 w-10 text-center border-r border-slate-200 dark:border-slate-700"></th>
                <th className="py-3 px-3 min-w-[120px] text-center border-r border-slate-200 dark:border-slate-700">
                  PO NO & DATE
                </th>
                <th className="py-3 px-3 min-w-[140px] border-r border-slate-200 dark:border-slate-700">
                  SUPPLIER NAME
                </th>
                <th className="py-3 px-3 min-w-[140px] border-r border-slate-200 dark:border-slate-700">
                  CUSTOMER NAME
                </th>
                <th className="py-3 px-3 min-w-[160px] border-r border-slate-200 dark:border-slate-700">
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
                <th className="py-3 px-3 min-w-[130px] border-r border-slate-200 dark:border-slate-700">
                  INVOICE NO & DATE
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
                        No supplier open order records found matching the selected filters.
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
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-left shadow-xl">
          <DialogHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center shrink-0">
                <FileCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  Supplier Open Order Details ({selectedOrder?.main?.po_no || '-'})
                </span>
                <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  Comprehensive order status, quantity metrics, and purchase order breakdown
                </p>
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-3 text-xs">
            {/* Top Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-0.5">Product Qty</span>
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {fmtQty(selectedOrder?.main?.product_qty)} {selectedOrder?.main?.uom || ''}
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-0.5">Scheduled Qty</span>
                <span className="font-extrabold text-sm text-sky-600 dark:text-sky-400">
                  {fmtQty(selectedOrder?.main?.schedule_qty)} {selectedOrder?.main?.uom || ''}
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-0.5">Shipment Qty</span>
                <span className="font-extrabold text-sm text-amber-600 dark:text-amber-400">
                  {fmtQty(selectedOrder?.main?.shipment_qty)} {selectedOrder?.main?.uom || ''}
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-0.5">Balance Qty</span>
                <span className="font-extrabold text-sm text-rose-600 dark:text-rose-400">
                  {fmtQty(selectedOrder?.main?.balance_qty)} {selectedOrder?.main?.uom || ''}
                </span>
              </div>
            </div>

            {/* Main Information Card */}
            <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-3">
              <h4 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Main Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">PO No &amp; Date</span>
                  <strong className="text-slate-900 dark:text-white font-bold">{selectedOrder?.main?.po_no || '-'}</strong>
                  {selectedOrder?.main?.po_date && <span className="block text-[10px] text-slate-400 font-mono">{selectedOrder.main.po_date}</span>}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block mb-1">Status</span>
                  {renderOrderStatusBadge(selectedOrder?.main?.order_status)}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Business Type</span>
                  <strong className="text-slate-900 dark:text-white font-bold uppercase">{selectedOrder?.main?.business_type || '-'}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Supplier</span>
                  <strong className="text-slate-900 dark:text-white font-semibold text-xs">
                    {cleanName(selectedOrder?.main?.supplier_name)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Customer</span>
                  <strong className="text-slate-900 dark:text-white font-semibold text-xs">
                    {cleanName(selectedOrder?.main?.customer_name)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Product / Item</span>
                  <strong className="text-slate-900 dark:text-white font-semibold text-xs">
                    {selectedOrder?.main?.product || '-'}
                  </strong>
                  {selectedOrder?.main?.items && <span className="block text-[10px] text-indigo-600 dark:text-indigo-400 font-mono">Item: {selectedOrder.main.items}</span>}
                </div>
              </div>
            </div>

            {/* Sub PO Purchase Order Breakdown Card */}
            {selectedOrder?.sub?.po && (
              <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-3">
                <h4 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Purchase Order Breakdown</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Ordered Qty</span>
                    <strong className="text-slate-900 dark:text-white">{fmtQty(selectedOrder.sub.po.ordered_qty)} {selectedOrder.sub.po.uom || selectedOrder?.main?.uom}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Unit Price</span>
                    <strong className="text-slate-900 dark:text-white">${fmtAmt(selectedOrder.sub.po.unit_price)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Total Value</span>
                    <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">${fmtAmt(selectedOrder.sub.po.total_value)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">UOM</span>
                    <strong className="text-slate-900 dark:text-white font-mono">{selectedOrder.sub.po.uom || selectedOrder?.main?.uom || 'KGS'}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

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
