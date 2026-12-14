import React, { useState, useRef, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

import {
  FileText,
  Filter,
  TrendingUp,
  Layers,
  Users,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Package,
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
import { reportsService, PendingCommissionDetailsParams } from '@/services/reportsService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// ─── Types ────────────────────────────────────────────────────────────────────

interface PendingCommissionItemRow {
  invNoDate: string;
  invAmount: number;
  commPercent: string;
  commAmount: number;
  debitNoteNo: string;
  debitNoteDate: string;
  customerPo: string;
  shipmentNo: string;
  scDate: string;
  invDate: string;
  currency: string;
}

interface CustomerRow {
  name: string;
  invAmount: number;
  commAmount: number;
  items: PendingCommissionItemRow[];
}

interface SupplierRow {
  name: string;
  invAmount: number;
  commAmount: number;
  customers: CustomerRow[];
}

interface SalesPersonRow {
  id?: number | string;
  name: string;
  invAmount: number;
  commAmount: number;
  suppliers: SupplierRow[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtAmt = (val: number) =>
  val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ─── Tree normalizer ──────────────────────────────────────────────────────────
const normalizeTree = (apiData: any[]): SalesPersonRow[] => {
  if (!Array.isArray(apiData)) return [];

  return apiData.map((spNode: any) => {
    const suppliers: SupplierRow[] = (spNode.children || []).map((suppNode: any) => {
      const customers: CustomerRow[] = (suppNode.children || []).map((custNode: any) => {
        const items: PendingCommissionItemRow[] = (custNode.children || []).map((r: any) => {
          const rawCurrency = r.currency || 'EUR';
          const invAmt = Number(r.invoice_amount) || 0;
          const commAmt = Number(r.pending_commission ?? r.commission_amount) || 0;
          const pct =
            r.commission_percent !== undefined
              ? `${r.commission_percent}%`
              : invAmt
              ? `${((commAmt / invAmt) * 100).toFixed(2)}%`
              : '0.00%';

          return {
            invNoDate: [r.invoice_no || '', r.invoice_date || ''].filter(Boolean).join(' & '),
            invAmount: invAmt,
            commPercent: pct,
            commAmount: commAmt,
            debitNoteNo: r.debit_note_no || r.debit_note_code || '',
            debitNoteDate: r.debit_note_date || '',
            customerPo: r.customer_po || '',
            shipmentNo: r.schipment_no || r.shipment_code || '',
            scDate: r.supplier_sc_date || r.sc_date || '',
            invDate: r.invoice_date || '',
            currency: rawCurrency,
          };
        });

        const invSum = items.reduce((s, i) => s + i.invAmount, 0);
        const commSum = items.reduce((s, i) => s + i.commAmount, 0);
        return {
          name: custNode.customer_name || 'Unknown Customer',
          invAmount: invSum,
          commAmount: commSum,
          items,
        };
      });

      const invSum = customers.reduce((s, c) => s + c.invAmount, 0);
      const commSum = customers.reduce((s, c) => s + c.commAmount, 0);
      return {
        name: suppNode.supplier_name || 'Unknown Supplier',
        invAmount: invSum,
        commAmount: commSum,
        customers,
      };
    });

    const invSum = suppliers.reduce((s, sup) => s + sup.invAmount, 0);
    const commSum = suppliers.reduce((s, sup) => s + sup.commAmount, 0);
    return {
      id: spNode.id,
      name: spNode.salesperson_name || 'Unknown Sales Person',
      invAmount: invSum,
      commAmount: commSum,
      suppliers,
    };
  });
};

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
export default function PendingCommissionPage() {
  const { primaryColor } = useStore();

  // ── Dynamic dropdowns (unified pattern) ──
  const { data: dropdownsData } = useDropdownsQuery();

  const salesPersonsData = useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const arr = Array.isArray(spRes) ? spRes : (spRes as any)?.data || [];
    return arr.map((item: any) => ({
      label:
        item.display_name || item.username || item.name || item.first_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.spRes]);

  const companiesData = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const arr = Array.isArray(compRes) ? compRes : (compRes as any)?.data || [];
    return arr.map((item: any) => ({
      label:
        item.name || item.com_name || item.com_displayname || item.company_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.compRes]);

  // ── Filter state (Default Type set to '1' for AGENCY) ──
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // ── Applied filter state (default Type is AGENCY '1') ──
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
  const [activeCustomer, setActiveCustomer] = useState('ALL');
  const [activeSupplier, setActiveSupplier] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // ── Static headers ──
  const columns = useMemo(() => {
    return [
      { label: 'Sales Person', align: 'left', w: '9%' },
      { label: 'Supplier', align: 'left', w: '9%' },
      { label: 'Customer', align: 'left', w: '9%' },
      { label: 'Inv No & Inv Date', align: 'left', w: '11%' },
      { label: 'Invoice Amount', align: 'right', w: '8%' },
      { label: 'Comm %', align: 'center', w: '5%' },
      { label: 'Commission Amount', align: 'right', w: '8%' },
      { label: 'Debit No', align: 'left', w: '7%' },
      { label: 'Debit Date', align: 'left', w: '6%' },
      { label: 'Customer PO Number', align: 'left', w: '9%' },
      { label: 'Shipment No', align: 'left', w: '7%' },
      { label: 'SC Date', align: 'left', w: '6%' },
      { label: 'Inv Date', align: 'left', w: '6%' },
    ];
  }, []);

  // ── Report query ──
  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: [
      'pendingCommissionDetailsReport',
      activeType, activeCustomer, activeSupplier,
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

      const payload: PendingCommissionDetailsParams = {
        order_type: order_type as any,
        customer: activeCustomer !== 'ALL' ? Number(activeCustomer) : null,
        supplier: activeSupplier !== 'ALL' ? Number(activeSupplier) : null,
      };

      return reportsService.getPendingCommissionDetailsReport(payload);
    },
    enabled: hasApplied,
  });

  const rawTreeData = useMemo(() => reportResponse?.data || [], [reportResponse]);
  const apiSummary = useMemo(() => reportResponse?.summary || null, [reportResponse]);

  const treeData = useMemo(
    () => normalizeTree(rawTreeData),
    [rawTreeData],
  );

  // ── Expansion state (Default closed) ──
  const [expandedSPs, setExpandedSPs] = useState<Set<string>>(new Set());
  const [expandedSupps, setExpandedSupps] = useState<Set<string>>(new Set());
  const [expandedCusts, setExpandedCusts] = useState<Set<string>>(new Set());

  const toggle = (set: Set<string>, key: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    next.has(key) ? next.delete(key) : next.add(key);
    setter(next);
  };

  // ── Apply ──
  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied');
  };

  // ── Metrics ──
  const metrics = useMemo(() => {
    if (apiSummary) {
      const invAmt = Number(apiSummary.total_invoice_amount) || 0;
      const commAmt = Number(apiSummary.total_pending_commission ?? apiSummary.total_commission_amount) || 0;
      return {
        totalInv: fmtAmt(invAmt),
        totalComm: fmtAmt(commAmt),
        uniqueCustomers: apiSummary.total_customers ?? 0,
        uniqueSuppliers: apiSummary.total_suppliers ?? 0,
      };
    }
    let totalInv = 0;
    let totalComm = 0;
    const custSet = new Set<string>();
    const suppSet = new Set<string>();
    treeData.forEach(sp => {
      sp.suppliers.forEach(supp => {
        suppSet.add(supp.name);
        supp.customers.forEach(cust => {
          custSet.add(cust.name);
          cust.items.forEach(item => {
            totalInv += item.invAmount;
            totalComm += item.commAmount;
          });
        });
      });
    });
    return {
      totalInv: fmtAmt(totalInv),
      totalComm: fmtAmt(totalComm),
      uniqueCustomers: custSet.size,
      uniqueSuppliers: suppSet.size,
    };
  }, [apiSummary, treeData]);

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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Pending Commission Details</span>
      </div>

      {/* ── Header Card ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
              Pending Commission Details Report
            </h1>
            <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
              {!hasApplied
                ? 'Select filters and click "Apply"'
                : isLoading
                ? 'Loading…'
                : `${treeData.length} Sales Person${treeData.length !== 1 ? 's' : ''} Found`}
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
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Customer */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Customer</Label>
            <Select value={customerFilter} onValueChange={v => setCustomerFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {customerFilter === 'ALL'
                      ? 'ALL'
                      : companiesData.find((c: any) => c.value === customerFilter)?.label || customerFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {companiesData.map((c: any) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Supplier */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Supplier</Label>
            <Select value={supplierFilter} onValueChange={v => setSupplierFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {supplierFilter === 'ALL'
                      ? 'ALL'
                      : companiesData.find((s: any) => s.value === supplierFilter)?.label || supplierFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {companiesData.map((s: any) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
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
          { label: 'Invoice Amount', value: metrics.totalInv, icon: Layers, color: 'indigo' },
          { label: 'Commission Amount', value: metrics.totalComm, icon: TrendingUp, color: 'emerald' },
          { label: 'Unique Customers', value: String(metrics.uniqueCustomers), icon: Users, color: 'sky' },
          { label: 'Unique Suppliers', value: String(metrics.uniqueSuppliers), icon: Package, color: 'amber' },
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

      {/* ── Table with scroll controls ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Pending Commission Details
          </span>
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
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1300 }}>
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 select-none">
                {columns.map((col, i) => (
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
                  <td colSpan={13} className="px-4 py-20 text-center text-slate-400 text-xs font-medium">
                    Select filters and click "Apply" to view report.
                  </td>
                </tr>
              ) : isLoading ? (
                <>
                  {Array.from({ length: 6 }).map((_, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
                      {Array.from({ length: columns.length }).map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-3">
                          <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : isError ? (
                <tr>
                  <td colSpan={13} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                    Failed to load report. Please try again.
                  </td>
                </tr>
              ) : treeData.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                treeData.map(sp => {
                  const spKey = sp.name;
                  const isSpExpanded = expandedSPs.has(spKey);
                  return (
                    <React.Fragment key={spKey}>
                      {/* ─ Level 0: Sales Person ─ */}
                      <tr
                        style={{ borderLeft: `3px solid ${primaryColor}` }}
                        className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors font-extrabold text-slate-900 dark:text-white cursor-pointer select-none"
                        onClick={() => toggle(expandedSPs, spKey, setExpandedSPs)}
                      >
                        <td className="px-3 py-3 text-left">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-slate-500">{isSpExpanded ? '▼' : '►'}</span>
                            <span className="font-extrabold text-[11px]">{sp.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3 text-right font-mono">{fmtAmt(sp.invAmount)}</td>
                        <td className="px-3 py-3 text-center">—</td>
                        <td className="px-3 py-3 text-right font-mono">{fmtAmt(sp.commAmount)}</td>
                        {[...Array(6)].map((_, i) => <td key={i} className="px-3 py-3" />)}
                      </tr>

                      {isSpExpanded && sp.suppliers.map(supp => {
                        const suppKey = `${spKey}::${supp.name}`;
                        const isSuppExpanded = expandedSupps.has(suppKey);
                        return (
                          <React.Fragment key={suppKey}>
                            {/* ─ Level 1: Supplier ─ */}
                            <tr
                              className="border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors font-semibold text-slate-700 dark:text-slate-350 cursor-pointer select-none"
                              onClick={() => toggle(expandedSupps, suppKey, setExpandedSupps)}
                            >
                              <td className="px-3 py-2.5 pl-6" />
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[9px] text-slate-400">{isSuppExpanded ? '▼' : '►'}</span>
                                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
                                  <span>{supp.name}</span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5" />
                              <td className="px-3 py-2.5" />
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtAmt(supp.invAmount)}</td>
                              <td className="px-3 py-2.5 text-center">—</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmtAmt(supp.commAmount)}</td>
                              {[...Array(6)].map((_, i) => <td key={i} className="px-3 py-2.5" />)}
                            </tr>

                            {isSuppExpanded && supp.customers.map(cust => {
                              const custKey = `${suppKey}::${cust.name}`;
                              const isCustExpanded = expandedCusts.has(custKey);
                              return (
                                <React.Fragment key={custKey}>
                                  {/* ─ Level 2: Customer ─ */}
                                  <tr
                                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/15 transition-colors text-slate-700 dark:text-slate-355 font-semibold cursor-pointer select-none"
                                    onClick={() => toggle(expandedCusts, custKey, setExpandedCusts)}
                                  >
                                    <td className="px-3 py-2 pl-6" />
                                    <td className="px-3 py-2 pl-8" />
                                    <td className="px-3 py-2">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[9px] text-slate-400">{isCustExpanded ? '▼' : '►'}</span>
                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                                        <span>{cust.name}</span>
                                      </div>
                                    </td>
                                    <td className="px-3 py-2" />
                                    <td className="px-3 py-2 text-right font-mono">{fmtAmt(cust.invAmount)}</td>
                                    <td className="px-3 py-2 text-center">—</td>
                                    <td className="px-3 py-2 text-right font-mono">{fmtAmt(cust.commAmount)}</td>
                                    {[...Array(6)].map((_, i) => <td key={i} className="px-3 py-2" />)}
                                  </tr>

                                  {/* ─ Level 3: Records ─ */}
                                  {isCustExpanded && cust.items.map((item, idx) => (
                                    <tr
                                      key={idx}
                                      className={cn(
                                        'border-b border-slate-50 dark:border-slate-800/40 hover:bg-blue-50/20 dark:hover:bg-slate-800/10 transition-colors text-slate-600 dark:text-slate-400 text-[11px]',
                                        idx % 2 === 0
                                          ? 'bg-white dark:bg-slate-900'
                                          : 'bg-slate-50/30 dark:bg-slate-900/20',
                                      )}
                                    >
                                      <td className="px-3 py-2" />
                                      <td className="px-3 py-2 pl-8" />
                                      <td className="px-3 py-2 pl-8" />
                                      <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                        {item.invNoDate || '—'}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                                        {fmtAmt(item.invAmount)}
                                      </td>
                                      <td className="px-3 py-2 text-center font-mono">
                                        {item.commPercent}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                        {fmtAmt(item.commAmount)}
                                      </td>
                                      <td className="px-3 py-2 font-mono text-indigo-650 dark:text-indigo-400 whitespace-nowrap">
                                        {item.debitNoteNo || '—'}
                                      </td>
                                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                                        {item.debitNoteDate || '—'}
                                      </td>
                                      <td className="px-3 py-2 font-semibold whitespace-nowrap">
                                        {item.customerPo || '—'}
                                      </td>
                                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                                        {item.shipmentNo || '—'}
                                      </td>
                                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                                        {item.scDate || '—'}
                                      </td>
                                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                                        {item.invDate || '—'}
                                      </td>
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
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}