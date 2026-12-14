import React, { useState, useRef, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

import {
  FileText,
  Filter,
  TrendingUp,
  Layers,
  Package,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  ShoppingCart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { reportsService, SupplierPOStatusParams } from '@/services/reportsService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProductNode {
  id: string;
  type: 'product';
  supplier: string;
  customer: string;
  customer_order_no: string;
  supplier_sc_no: string;
  product_name: string;
  uom: string;
  po_quantity: number;
  gi_shipped_qty: number;
  balance_quantity: number;
  unit_price: number;
  balance_amount: number;
  supplier_po_no: string;
  supplier_po_date: string;
  customer_order_date: string;
}

interface PONode {
  id: string;
  type: 'po';
  po_number: string;
  po_quantity: number;
  gi_shipped_qty: number;
  received_quantity: number;
  balance_quantity: number;
  balance_amount: number;
  children: ProductNode[];
}

interface SupplierNode {
  id: string;
  type: 'supplier';
  supplier_name: string;
  po_quantity: number;
  gi_shipped_qty: number;
  received_quantity: number;
  balance_quantity: number;
  balance_amount: number;
  unit_price: number;
  children: PONode[];
}

// ─── Formatting helpers ───────────────────────────────────────────────────────
const fmtQty = (val: number) =>
  (val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtAmt = (val: number) =>
  (val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// ─── Label maps ───────────────────────────────────────────────────────────────
const TYPE_LABELS: Record<string, string> = {
  ALL: 'ALL',
  '1': 'AGENCY',
  '2': 'TRADING',
  '3': 'STORE',
};

const DURATION_LABELS: Record<string, string> = {
  all: 'ALL',
  'this-month': 'This Month',
  'last-month': 'Last Month',
  'last-3-months': 'Last 3 Months',
  'last-6-months': 'Last 6 Months',
  'last-9-months': 'Last 9 Months',
  'last-1-year': 'Last 1 Year',
  custom: 'Custom Date',
};

const SortIcon = () => (
  <span className="inline-flex flex-col ml-1 align-middle opacity-50 select-none">
    <ChevronUp className="h-2.5 w-2.5 -mb-0.5" />
    <ChevronDown className="h-2.5 w-2.5" />
  </span>
);

// ─── Component ────────────────────────────────────────────────────────────────
export default function SupplierPOStatusPage() {
  const { primaryColor } = useStore();

  // ── Dynamic dropdowns ──
  const { data: dropdownsData } = useDropdownsQuery();

  const suppliersData = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const arr = Array.isArray(compRes) ? compRes : (compRes as any)?.data || [];
    return arr.map((item: any) => ({
      label:
        item.name || item.com_name || item.com_displayname || item.company_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.compRes]);

  // ── Filter state ──
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [poNumberFilter, setPoNumberFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // ── Applied filter state ──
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
  const [activeSupplier, setActiveSupplier] = useState('ALL');
  const [activePoNumber, setActivePoNumber] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // ── Report query ──
  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: [
      'supplierPOStatusReport',
      activeType, activeSupplier, activePoNumber,
      activeDuration, activeStartDate, activeEndDate,
    ],
    queryFn: async () => {
      let order_type: number | null = null;
      if (activeType === '1') order_type = 1;
      else if (activeType === '2') order_type = 2;
      else if (activeType === '3') order_type = 3;

      let duration: number | null = null;
      if (activeDuration === 'this-month') duration = 1;
      else if (activeDuration === 'last-month') duration = 2;
      else if (activeDuration === 'last-3-months') duration = 3;
      else if (activeDuration === 'last-6-months') duration = 4;
      else if (activeDuration === 'last-9-months') duration = 5;
      else if (activeDuration === 'last-1-year') duration = 6;
      else if (activeDuration === 'custom') duration = 7;

      const payload: SupplierPOStatusParams = {
        order_type: order_type as any,
        supplier: activeSupplier !== 'ALL' ? Number(activeSupplier) : null,
        po_number: activePoNumber !== 'ALL' && activePoNumber.trim() ? activePoNumber.trim() : null,
        duration,
        from_date: activeDuration === 'custom' && activeStartDate ? activeStartDate : null,
        to_date: activeDuration === 'custom' && activeEndDate ? activeEndDate : null,
      };

      return reportsService.getSupplierPOStatusReport(payload);
    },
    enabled: hasApplied,
  });

  const treeData: SupplierNode[] = useMemo(
    () => reportResponse?.data || [],
    [reportResponse],
  );
  const apiSummary = useMemo(() => reportResponse?.summary || null, [reportResponse]);

  // ── Expansion state (Default: closed/collapsed) ──
  const [expandedSuppliers, setExpandedSuppliers] = useState<Set<string>>(new Set());
  const [expandedPOs, setExpandedPOs] = useState<Set<string>>(new Set());

  // Extract unique PO numbers dynamically from the tree data when PO filter is ALL
  const [poOptions, setPoOptions] = useState<{ label: string; value: string }[]>([]);

  React.useEffect(() => {
    if (treeData.length > 0 && activePoNumber === 'ALL') {
      const uniquePOs = new Set<string>();
      treeData.forEach((supp: any) => {
        (supp.children || []).forEach((po: any) => {
          if (po.po_number) {
            uniquePOs.add(po.po_number);
          }
        });
      });
      const options = Array.from(uniquePOs).map(po => ({
        label: po,
        value: po,
      })).sort((a, b) => a.label.localeCompare(b.label));
      setPoOptions(options);
    }
  }, [treeData, activePoNumber]);

  const toggle = (set: Set<string>, key: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    next.has(key) ? next.delete(key) : next.add(key);
    setter(next);
  };

  // ── Apply ──
  const handleApplyFilters = () => {
    setActiveType(typeFilter);
    setActiveSupplier(supplierFilter);
    setActivePoNumber(poNumberFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    setHasApplied(true);
    toast.success('Filters applied');
  };

  const filteredData = treeData;

  // ── Metrics ──
  const metrics = useMemo(() => {
    if (apiSummary) {
      return {
        poCount: Number(apiSummary.po_count) || 0,
        totalQty: fmtQty(Number(apiSummary.po_quantity) || 0),
        receivedQty: fmtQty(Number(apiSummary.received_quantity) || 0),
        balanceAmt: fmtAmt(Number(apiSummary.balance_amount) || 0),
      };
    }
    let totalQty = 0, receivedQty = 0, balanceAmt = 0, poCount = 0;
    filteredData.forEach((supp: any) => {
      totalQty += Number(supp.po_quantity) || 0;
      receivedQty += Number(supp.received_quantity) || 0;
      balanceAmt += Number(supp.balance_amount) || 0;
      poCount += (supp.children || []).length;
    });
    return {
      poCount,
      totalQty: fmtQty(totalQty),
      receivedQty: fmtQty(receivedQty),
      balanceAmt: fmtAmt(balanceAmt),
    };
  }, [apiSummary, filteredData]);

  // ── Horizontal scroll ──
  const tableRef = useRef<HTMLDivElement>(null);
  const scrollTable = (dir: 'left' | 'right') =>
    tableRef.current?.scrollBy({ left: dir === 'right' ? 300 : -300, behavior: 'smooth' });

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-5 text-slate-800 dark:text-slate-100"
    >
      {/* ── Breadcrumb ── */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium px-1 pt-1 select-none">
        <NavLink to="/" className="hover:underline">Indra</NavLink>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <NavLink to="/reports" className="hover:underline">Reports</NavLink>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Supplier PO Status</span>
      </div>

      {/* ── Header Card ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
              Supplier PO Status Report
            </h1>
            <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
              {!hasApplied
                ? 'Select filters and click "Apply" to view report'
                : isLoading
                ? 'Loading…'
                : `${filteredData.length} Supplier${filteredData.length !== 1 ? 's' : ''} Found`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Filters Card ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">

          {/* Type */}
          <div className="space-y-1 min-w-[120px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Type</Label>
            <Select value={typeFilter} onValueChange={v => setTypeFilter(v || '1')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>{TYPE_LABELS[typeFilter] || 'TRADING'}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900">
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Supplier */}
          <div className="space-y-1 min-w-[180px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Supplier</Label>
            <Select value={supplierFilter} onValueChange={v => setSupplierFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {supplierFilter === 'ALL'
                      ? 'ALL'
                      : suppliersData.find((s: any) => s.value === supplierFilter)?.label || supplierFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {suppliersData.map((s: any) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* PO Number */}
          <div className="space-y-1 min-w-[150px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">PO Number</Label>
            <Select value={poNumberFilter} onValueChange={v => setPoNumberFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>{poNumberFilter === 'ALL' ? 'ALL' : poNumberFilter}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {poOptions.map((opt: any) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Duration */}
          <div className="space-y-1 min-w-[150px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Duration</Label>
            <Select value={durationFilter} onValueChange={v => setDurationFilter(v || 'all')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>{DURATION_LABELS[durationFilter] || 'ALL'}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900">
                <SelectItem value="all">ALL</SelectItem>
                <SelectItem value="this-month">This Month</SelectItem>
                <SelectItem value="last-month">Last Month</SelectItem>
                <SelectItem value="last-3-months">Last 3 Months</SelectItem>
                <SelectItem value="last-6-months">Last 6 Months</SelectItem>
                <SelectItem value="last-9-months">Last 9 Months</SelectItem>
                <SelectItem value="last-1-year">Last 1 Year</SelectItem>
                <SelectItem value="custom">Custom Date</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Custom date range */}
          {durationFilter === 'custom' && (
            <>
              <div className="space-y-1 min-w-[130px]">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Start Date</Label>
                <Input
                  type="date"
                  value={startDateFilter}
                  onChange={e => setStartDateFilter(e.target.value)}
                  className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg"
                />
              </div>
              <div className="space-y-1 min-w-[130px]">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">End Date</Label>
                <Input
                  type="date"
                  value={endDateFilter}
                  onChange={e => setEndDateFilter(e.target.value)}
                  className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg"
                />
              </div>
            </>
          )}

          {/* Apply */}
          <Button
            onClick={handleApplyFilters}
            style={{ backgroundColor: primaryColor }}
            className="h-9 px-5 text-white font-extrabold rounded-lg text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm border-0 hover:opacity-90 active:scale-98 transition-all self-end"
          >
            <Filter className="h-3.5 w-3.5" /> Apply
          </Button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total PO Quantity', value: metrics.totalQty, icon: Layers, color: 'indigo' },
          { label: 'Balance Amount', value: metrics.balanceAmt, icon: ShoppingCart, color: 'emerald' },
          { label: 'Active POs', value: String(metrics.poCount), icon: Package, color: 'sky' },
          { label: 'Received Quantity', value: metrics.receivedQty, icon: TrendingUp, color: 'amber' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs group"
          >
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block truncate">{label}</span>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">
                {!hasApplied ? '—' : isLoading ? '…' : value}
              </div>
            </div>
            <div
              className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 duration-300 bg-${color}-50 dark:bg-${color}-950/40 text-${color}-600 dark:text-${color}-400`}
            >
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* ── Table ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Supplier PO Status</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => scrollTable('left')}
              className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
              title="Scroll left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => scrollTable('right')}
              className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
              title="Scroll right"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={tableRef}
          className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[400px] scrollbar-thin"
        >
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1500 }}>
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 select-none">
                {[
                  { label: 'Supplier', align: 'left', w: '9%' },
                  { label: 'Customer', align: 'left', w: '8%' },
                  { label: 'Customer Order No', align: 'left', w: '8%' },
                  { label: 'Sc.No', align: 'left', w: '7%' },
                  { label: 'Product Name', align: 'left', w: '11%' },
                  { label: 'PO Quantity', align: 'right', w: '6%' },
                  { label: 'GI/Shipped Qty', align: 'right', w: '6%' },
                  { label: 'Balance Quantity', align: 'right', w: '7%' },
                  { label: 'Balance Amount', align: 'right', w: '8%' },
                  { label: 'UOM', align: 'center', w: '4%' },
                  { label: 'Unit Price', align: 'right', w: '6%' },
                  { label: 'Supplier PO No.', align: 'left', w: '7%' },
                  { label: 'Supplier PO Date', align: 'left', w: '6%' },
                  { label: 'Customer Order Date', align: 'left', w: '7%' },
                ].map((col, i) => (
                  <th
                    key={i}
                    style={{ width: col.w }}
                    className={cn(
                      'px-3 py-3 text-[10px] text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider whitespace-nowrap',
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                        ? 'text-center'
                        : 'text-left',
                    )}
                  >
                    {col.label}
                    <SortIcon />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!hasApplied ? (
                <tr>
                  <td colSpan={14} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold">
                    Select filters and click "Apply" to view report.
                  </td>
                </tr>
              ) : isLoading ? (
                <>
                  {Array.from({ length: 6 }).map((_, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
                      {Array.from({ length: 14 }).map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-3">
                          <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : isError ? (
                <tr>
                  <td colSpan={14} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                    Failed to load report. Please try again.
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredData.map((supp: any) => {
                  const isSuppExpanded = expandedSuppliers.has(supp.id);
                  return (
                    <React.Fragment key={supp.id}>
                      {/* ─ Level 0: Supplier ─ */}
                      <tr
                        style={{ borderLeft: `3px solid ${primaryColor}` }}
                        className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors font-extrabold text-slate-900 dark:text-white cursor-pointer select-none"
                        onClick={() => toggle(expandedSuppliers, supp.id, setExpandedSuppliers)}
                      >
                        <td className="px-3 py-3 text-left" colSpan={5}>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-slate-500">{isSuppExpanded ? '▼' : '►'}</span>
                            <span className="font-extrabold text-[11px] uppercase">{supp.supplier_name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono">{fmtQty(supp.po_quantity)}</td>
                        <td className="px-3 py-3 text-right font-mono">{fmtQty(supp.gi_shipped_qty ?? supp.received_quantity)}</td>
                        <td className="px-3 py-3 text-right font-mono">{fmtQty(supp.balance_quantity)}</td>
                        <td className="px-3 py-3 text-right font-mono">{fmtAmt(supp.balance_amount)}</td>
                        {[...Array(5)].map((_, i) => <td key={i} className="px-3 py-3" />)}
                      </tr>

                      {isSuppExpanded && (supp.children || []).map((po: any) => {
                        const isPOExpanded = expandedPOs.has(po.id);
                        return (
                          <React.Fragment key={po.id}>
                            {/* ─ Level 1: PO ─ */}
                            <tr
                              className="border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                              onClick={() => toggle(expandedPOs, po.id, setExpandedPOs)}
                            >
                              <td className="px-3 py-2.5 pl-6" colSpan={5}>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[9px] text-slate-400">{isPOExpanded ? '▼' : '►'}</span>
                                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                                  <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                                    PO: {po.po_number}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtQty(po.po_quantity)}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtQty(po.gi_shipped_qty ?? po.received_quantity)}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtQty(po.balance_quantity)}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtAmt(po.balance_amount)}</td>
                              {[...Array(5)].map((_, i) => <td key={i} className="px-3 py-2.5" />)}
                            </tr>

                            {/* ─ Level 2: Products ─ */}
                            {isPOExpanded && (po.children || []).map((prod: any, idx: number) => (
                              <tr
                                key={prod.id || idx}
                                className={cn(
                                  'border-b border-slate-50 dark:border-slate-800/40 hover:bg-blue-50/20 dark:hover:bg-slate-800/10 transition-colors text-slate-600 dark:text-slate-400 text-[11px]',
                                  idx % 2 === 0
                                    ? 'bg-white dark:bg-slate-900'
                                    : 'bg-slate-50/30 dark:bg-slate-900/20',
                                )}
                              >
                                {/* Supplier col – empty at product level */}
                                <td className="px-3 py-2 pl-10" />
                                {/* Customer */}
                                <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                  {prod.customer || '—'}
                                </td>
                                {/* Customer Order No */}
                                <td className="px-3 py-2 font-mono whitespace-nowrap">
                                  {prod.customer_order_no || '—'}
                                </td>
                                {/* Sc.No */}
                                <td className="px-3 py-2 font-mono whitespace-nowrap">
                                  {prod.supplier_sc_no || '—'}
                                </td>
                                {/* Product Name */}
                                <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                  {prod.product_name || '—'}
                                </td>
                                {/* PO Quantity */}
                                <td className="px-3 py-2 text-right font-mono font-semibold">
                                  {fmtQty(prod.po_quantity)}
                                </td>
                                {/* GI/Shipped Qty */}
                                <td className="px-3 py-2 text-right font-mono text-teal-700 dark:text-teal-400">
                                  {fmtQty(prod.gi_shipped_qty ?? prod.received_quantity)}
                                </td>
                                {/* Balance Quantity */}
                                <td className="px-3 py-2 text-right font-mono text-amber-700 dark:text-amber-400 font-semibold">
                                  {fmtQty(prod.balance_quantity)}
                                </td>
                                {/* Balance Amount */}
                                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                                  {fmtAmt(prod.balance_amount)}
                                </td>
                                {/* UOM */}
                                <td className="px-3 py-2 text-center font-mono text-slate-500">
                                  {prod.uom || '—'}
                                </td>
                                {/* Unit Price */}
                                <td className="px-3 py-2 text-right font-mono">
                                  {prod.unit_price != null ? fmtAmt(prod.unit_price) : '—'}
                                </td>
                                {/* Supplier PO No. */}
                                <td className="px-3 py-2 font-mono text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                  {po.po_number || prod.supplier_po_no || '—'}
                                </td>
                                {/* Supplier PO Date */}
                                <td className="px-3 py-2 font-mono whitespace-nowrap">
                                  {prod.supplier_po_date || '—'}
                                </td>
                                {/* Customer Order Date */}
                                <td className="px-3 py-2 font-mono whitespace-nowrap">
                                  {prod.customer_order_date || '—'}
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

