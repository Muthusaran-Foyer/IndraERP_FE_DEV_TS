import React, { useState, useRef, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

import {
  Search,
  Download,
  Printer,
  FileText,
  Filter,
  RotateCcw,
  TrendingUp,
  Layers,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { reportsService, CommissionReceiptDetailsParams } from '@/services/reportsService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface CommissionReceiptItemRow {
  invNoDate: string;
  invAmount: number;
  commPercent: string;
  commAmount: number;
  commReceivedAmount: number;
  commReceivedDate: string;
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
  commReceivedAmount: number;
  items: CommissionReceiptItemRow[];
}

interface SupplierRow {
  name: string;
  invAmount: number;
  commAmount: number;
  commReceivedAmount: number;
  customers: CustomerRow[];
}

interface SalesPersonRow {
  name: string;
  invAmount: number;
  commAmount: number;
  commReceivedAmount: number;
  suppliers: SupplierRow[];
}

// ─── Currency conversion ──────────────────────────────────────────────────────
const EUR_TO_INR = 90;
const convertAmt = (amount: number, fromCurrency: string, toCurrency: 'INR' | 'EUR'): number => {
  const from = (fromCurrency || 'EUR').toUpperCase();
  if (from === toCurrency) return amount;
  if (from === 'EUR' && toCurrency === 'INR') return amount * EUR_TO_INR;
  if (from === 'INR' && toCurrency === 'EUR') return amount / EUR_TO_INR;
  return amount; // unknown currency → pass through
};

// ─── Tree normalizer ──────────────────────────────────────────────────────────
const normalizeTree = (apiData: any[], displayCurrency: 'INR' | 'EUR'): SalesPersonRow[] => {
  if (!Array.isArray(apiData)) return [];

  return apiData.map((spNode: any) => {
    const spChildren = spNode.children || [];
    let suppliers: SupplierRow[] = [];

    const buildItems = (records: any[]): CommissionReceiptItemRow[] =>
      records.map((r: any) => {
        const rawCurrency = r.currency || 'EUR';
        const invAmt = Number(r.invoice_amount) || 0;
        const commAmt = Number(r.commission_amount) || 0;
        const commReceived = Number(r.commission_received) || 0;
        const percentVal = invAmt ? ((commAmt / invAmt) * 100).toFixed(2) : '0.00';

        return {
          invNoDate: [r.invoice_no || '', r.invoice_date || ''].filter(Boolean).join(' | '),
          invAmount: convertAmt(invAmt, rawCurrency, displayCurrency),
          commPercent: `${r.commission_percent !== undefined ? r.commission_percent : percentVal}%`,
          commAmount: convertAmt(commAmt, rawCurrency, displayCurrency),
          commReceivedAmount: convertAmt(commReceived, rawCurrency, displayCurrency),
          commReceivedDate: r.commission_received_date || r.cr_date || '',
          debitNoteNo: r.debit_note_no || r.debit_note_code || '',
          debitNoteDate: r.debit_note_date || '',
          customerPo: r.customer_po || '',
          shipmentNo: r.schipment_no || r.shipment_code || '',
          scDate: r.sc_date || '',
          invDate: r.invoice_date || '',
          currency: rawCurrency,
        };
      });

    if (spNode.type === 'salesperson') {
      // Detect tree shape: child.type tells us supplier or customer
      const firstChild = spChildren[0];
      if (firstChild && firstChild.type === 'customer') {
        // Store path: SP → Customer → Record
        const custRows: CustomerRow[] = spChildren.map((custNode: any) => {
          const items = buildItems(custNode.children || []);
          const invAmt = items.reduce((s, i) => s + i.invAmount, 0);
          const commAmt = items.reduce((s, i) => s + i.commAmount, 0);
          const commRec = items.reduce((s, i) => s + i.commReceivedAmount, 0);
          return {
            name: custNode.customer_name || 'Unknown Customer',
            invAmount: invAmt,
            commAmount: commAmt,
            commReceivedAmount: commRec,
            items,
          };
        });
        suppliers = [{
          name: '—',
          invAmount: custRows.reduce((s, c) => s + c.invAmount, 0),
          commAmount: custRows.reduce((s, c) => s + c.commAmount, 0),
          commReceivedAmount: custRows.reduce((s, c) => s + c.commReceivedAmount, 0),
          customers: custRows,
        }];
      } else {
        // Agency / Trading: SP → Supplier → Customer → Record
        suppliers = spChildren.map((suppNode: any) => {
          const customers: CustomerRow[] = (suppNode.children || []).map((custNode: any) => {
            const items = buildItems(custNode.children || []);
            const invAmt = items.reduce((s, i) => s + i.invAmount, 0);
            const commAmt = items.reduce((s, i) => s + i.commAmount, 0);
            const commRec = items.reduce((s, i) => s + i.commReceivedAmount, 0);
            return {
              name: custNode.customer_name || 'Unknown Customer',
              invAmount: invAmt,
              commAmount: commAmt,
              commReceivedAmount: commRec,
              items,
            };
          });
          return {
            name: suppNode.supplier_name || 'Unknown Supplier',
            invAmount: customers.reduce((s, c) => s + c.invAmount, 0),
            commAmount: customers.reduce((s, c) => s + c.commAmount, 0),
            commReceivedAmount: customers.reduce((s, c) => s + c.commReceivedAmount, 0),
            customers,
          };
        });
      }
    }

    const spInv = suppliers.reduce((s, sup) => s + sup.invAmount, 0);
    const spComm = suppliers.reduce((s, sup) => s + sup.commAmount, 0);
    const spRec = suppliers.reduce((s, sup) => s + sup.commReceivedAmount, 0);

    return {
      name: spNode.salesperson_name || 'Unknown Sales Person',
      invAmount: spInv,
      commAmount: spComm,
      commReceivedAmount: spRec,
      suppliers,
    };
  });
};

// ─── Format helpers ───────────────────────────────────────────────────────────
const fmt = (val: number, currency: 'INR' | 'EUR') => {
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const SortIcon = () => (
  <span className="inline-flex flex-col ml-1 align-middle opacity-50">
    <ChevronUp className="h-2.5 w-2.5 -mb-0.5" />
    <ChevronDown className="h-2.5 w-2.5" />
  </span>
);

// ─── Label resolver helpers ──────────────────────────────────────────────────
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

// ─── Component ────────────────────────────────────────────────────────────────
export default function CommissionReceiptPage() {
  const { primaryColor } = useStore();

  // Currency toggle
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('EUR');

  // ── Dropdown data (same pattern as all other report pages) ──
  const { data: dropdownsData } = useDropdownsQuery();

  const salesPersonsData = useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const arr = Array.isArray(spRes) ? spRes : (spRes as any)?.data || [];
    return arr.map((item: any) => ({
      label: item.display_name || item.username || item.name || item.first_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.spRes]);

  const customersData = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const arr = Array.isArray(compRes) ? compRes : (compRes as any)?.data || [];
    return arr.map((item: any) => ({
      label: item.name || item.com_name || item.com_displayname || item.company_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.compRes]);

  const suppliersData = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const arr = Array.isArray(compRes) ? compRes : (compRes as any)?.data || [];
    return arr.map((item: any) => ({
      label: item.name || item.com_name || item.com_displayname || item.company_name || String(item.id),
      value: String(item.id),
    }));
  }, [dropdownsData?.compRes]);

  // ── Filter state (Default Type set to '1' for AGENCY) ──
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Applied filter state (default Type is AGENCY '1')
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
  const [activeSupplier, setActiveSupplier] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // ── Dynamic columns layout definition ──
  const columns = useMemo(() => {
    if (activeType === '2') { // TRADING
      return [
        { label: 'Sales Person', align: 'left', w: '12%' },
        { label: 'Supplier', align: 'left', w: '12%' },
        { label: 'Customer Name', align: 'left', w: '12%' },
        { label: 'InvNo & InvDate', align: 'left', w: '16%' },
        { label: `Inv. Amount (${displayCurrency})`, align: 'right', w: '12%' },
        { label: 'Customer PO', align: 'left', w: '12%' },
        { label: 'SC Date', align: 'left', w: '12%' },
        { label: 'InvDate', align: 'left', w: '12%' },
      ];
    }
    return [
      { label: 'Sales Person', align: 'left', w: '9%' },
      { label: 'Supplier', align: 'left', w: '9%' },
      { label: 'Customer Name', align: 'left', w: '9%' },
      { label: 'InvNo & InvDate', align: 'left', w: '11%' },
      { label: `Inv. Amount (${displayCurrency})`, align: 'right', w: '8%' },
      { label: 'Commission %', align: 'center', w: '6%' },
      { label: `Commission Amount (${displayCurrency})`, align: 'right', w: '8%' },
      { label: `Commission Received Amount (${displayCurrency})`, align: 'right', w: '8%' },
      { label: 'Commission Received Date', align: 'left', w: '7%' },
      { label: 'Debit Note No', align: 'left', w: '7%' },
      { label: 'Debit Note Date', align: 'left', w: '6%' },
      { label: 'Customer PO', align: 'left', w: '7%' },
      { label: 'Schipment No', align: 'left', w: '6%' },
      { label: 'SC Date', align: 'left', w: '5%' },
      { label: 'InvDate', align: 'left', w: '5%' },
    ];
  }, [activeType, displayCurrency]);

  // ── Report query ──
  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: [
      'commissionReceiptDetailsReport',
      activeType, activeSalesPerson, activeCustomer, activeSupplier,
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

      const payload = {
        order_type: order_type as any,
        register_type: 1,
        salesperson: activeSalesPerson !== 'ALL' ? Number(activeSalesPerson) : null,
        customer: activeCustomer !== 'ALL' ? Number(activeCustomer) : null,
        supplier: activeSupplier !== 'ALL' ? Number(activeSupplier) : null,
        duration,
        from_date: activeDuration === 'custom' && activeStartDate ? activeStartDate : null,
        to_date: activeDuration === 'custom' && activeEndDate ? activeEndDate : null,
      };

      return reportsService.getCommissionReceiptDetailsReport(payload as CommissionReceiptDetailsParams);
    },
    enabled: hasApplied,
  });

  const rawTreeData = useMemo(() => reportResponse?.data || [], [reportResponse]);
  const apiSummary = useMemo(() => reportResponse?.summary || null, [reportResponse]);

  const treeData = useMemo(
    () => normalizeTree(rawTreeData, displayCurrency),
    [rawTreeData, displayCurrency],
  );

  // ── Expansion state (Default closed) ──
  const [expandedSPs, setExpandedSPs] = useState<Set<string>>(new Set());
  const [expandedSupps, setExpandedSupps] = useState<Set<string>>(new Set());
  const [expandedCusts, setExpandedCusts] = useState<Set<string>>(new Set());

  const toggleSP = (name: string) => setExpandedSPs(prev => {
    const s = new Set(prev);
    s.has(name) ? s.delete(name) : s.add(name);
    return s;
  });
  const toggleSupp = (key: string) => setExpandedSupps(prev => {
    const s = new Set(prev);
    s.has(key) ? s.delete(key) : s.add(key);
    return s;
  });
  const toggleCust = (key: string) => setExpandedCusts(prev => {
    const s = new Set(prev);
    s.has(key) ? s.delete(key) : s.add(key);
    return s;
  });

  // ── Apply ──
  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied');
  };

  const filteredData = treeData;

  // ── Metrics (prefer API summary if available) ──
  const metrics = useMemo(() => {
    if (apiSummary) {
      const invAmt = convertAmt(Number(apiSummary.total_invoice_amount) || 0, 'EUR', displayCurrency);
      const commAmt = convertAmt(Number(apiSummary.total_commission_amount) || 0, 'EUR', displayCurrency);
      const recAmt = convertAmt(Number(apiSummary.total_commission_received) || 0, 'EUR', displayCurrency);
      return {
        totalInv: fmt(invAmt, displayCurrency),
        totalComm: fmt(commAmt, displayCurrency),
        totalReceived: fmt(recAmt, displayCurrency),
        totalRecords: apiSummary.total_records ?? treeData.length,
      };
    }
    let totalInv = 0, totalComm = 0, totalReceived = 0;
    filteredData.forEach(sp => {
      sp.suppliers.forEach(supp => {
        supp.customers.forEach(cust => {
          cust.items.forEach(item => {
            totalInv += item.invAmount;
            totalComm += item.commAmount;
            totalReceived += item.commReceivedAmount;
          });
        });
      });
    });
    return {
      totalInv: fmt(totalInv, displayCurrency),
      totalComm: fmt(totalComm, displayCurrency),
      totalReceived: fmt(totalReceived, displayCurrency),
      totalRecords: filteredData.length,
    };
  }, [apiSummary, filteredData, displayCurrency]);

  // ── Horizontal scroll ──
  const tableRef = useRef<HTMLDivElement>(null);
  const scrollTable = (dir: 'left' | 'right') => {
    tableRef.current?.scrollBy({ left: dir === 'right' ? 300 : -300, behavior: 'smooth' });
  };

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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Commission Receipt Details</span>
      </div>

      {/* ── Header Card ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
              Commission Receipt Details Report
            </h1>
            <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
              {isLoading ? 'Loading…' : `${filteredData.length} Sales Person${filteredData.length !== 1 ? 's' : ''} • ${metrics.totalRecords} Record${metrics.totalRecords !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Filters Card (compact, no image) ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">

          {/* Type */}
          <div className="space-y-1 min-w-[120px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Type</Label>
            <Select value={typeFilter} onValueChange={v => setTypeFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  {TYPE_LABELS[typeFilter] || 'ALL'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Sales Person */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Sales Person</Label>
            <Select value={salesPersonFilter} onValueChange={v => setSalesPersonFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {salesPersonFilter === 'ALL'
                      ? 'ALL'
                      : salesPersonsData.find((s: any) => s.value === salesPersonFilter)?.label || salesPersonFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {salesPersonsData.map((sp: any) => (
                  <SelectItem key={sp.value} value={sp.value}>{sp.label}</SelectItem>
                ))}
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
                      : customersData.find((c: any) => c.value === customerFilter)?.label || customerFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {customersData.map((c: any) => (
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

          {/* Duration */}
          <div className="space-y-1 min-w-[150px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Duration</Label>
            <Select value={durationFilter} onValueChange={v => setDurationFilter(v || 'all')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  {DURATION_LABELS[durationFilter] || 'ALL'}
                </SelectValue>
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
                <Input type="date" value={startDateFilter} onChange={e => setStartDateFilter(e.target.value)}
                  className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg" />
              </div>
              <div className="space-y-1 min-w-[130px]">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">End Date</Label>
                <Input type="date" value={endDateFilter} onChange={e => setEndDateFilter(e.target.value)}
                  className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg" />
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
          { label: 'Invoice Amount', value: `${metrics.totalInv} ${displayCurrency}`, icon: Layers, color: 'indigo' },
          { label: 'Commission Amount', value: `${metrics.totalComm} ${displayCurrency}`, icon: TrendingUp, color: 'emerald' },
          { label: 'Commission Received', value: `${metrics.totalReceived} ${displayCurrency}`, icon: CalendarRange, color: 'sky' },
          { label: 'Total Records', value: String(metrics.totalRecords), icon: Users, color: 'amber' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs group">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest block">{label}</span>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{isLoading ? '…' : value}</div>
            </div>
            <div className={`h-10 w-10 rounded-full flex items-center justify-center bg-${color}-50 dark:bg-${color}-950/40 text-${color}-600 dark:text-${color}-400 transition-transform group-hover:scale-110 duration-300`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* ── Table with horizontal scroll control ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll buttons row */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Commission Receipt Details</span>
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
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: activeType === '2' ? 1000 : 1500 }}>
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 select-none">
                {columns.map((col, i) => (
                  <th
                    key={i}
                    style={{ width: col.w }}
                    className={cn(
                      'px-3 py-3 text-[10px] text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider whitespace-nowrap',
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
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
                  <td colSpan={columns.length} className="px-4 py-16 text-center text-slate-400 text-xs font-semibold">
                    <div className="flex flex-col items-center gap-2">
                      <Filter className="h-8 w-8 text-slate-300 mx-auto" />
                      <p>Select filters and click "Apply" to view report</p>
                    </div>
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
                  <td colSpan={columns.length} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                    Failed to load report. Please try again.
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredData.map((sp, spIdx) => {
                  const spKey = sp.name || String(spIdx);
                  const isSpExpanded = expandedSPs.has(spKey);
                  return (
                    <React.Fragment key={spKey}>
                      {/* ─ Level 0: Sales Person ─ */}
                      <tr
                        style={{ borderLeft: `3px solid ${primaryColor}` }}
                        className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors font-bold text-slate-900 dark:text-white cursor-pointer select-none"
                        onClick={() => toggleSP(spKey)}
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
                        <td className="px-3 py-3 text-right font-mono font-extrabold">{fmt(sp.invAmount, displayCurrency)}</td>
                        {activeType === '2' ? (
                          <>
                            <td className="px-3 py-3" />
                            <td className="px-3 py-3" />
                            <td className="px-3 py-3" />
                          </>
                        ) : (
                          <>
                            <td className="px-3 py-3 text-center">—</td>
                            <td className="px-3 py-3 text-right font-mono font-extrabold">{fmt(sp.commAmount, displayCurrency)}</td>
                            <td className="px-3 py-3 text-right font-mono font-extrabold">{fmt(sp.commReceivedAmount, displayCurrency)}</td>
                            {[...Array(7)].map((_, i) => <td key={i} className="px-3 py-3" />)}
                          </>
                        )}
                      </tr>

                      {isSpExpanded && sp.suppliers.map((supp, suppIdx) => {
                        const suppKey = `${spKey}::${supp.name || suppIdx}`;
                        const isSuppExpanded = expandedSupps.has(suppKey);
                        const showSuppRow = supp.name !== '—';

                        return (
                          <React.Fragment key={suppKey}>
                            {/* ─ Level 1: Supplier ─ */}
                            {showSuppRow && (
                              <tr
                                className="border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors font-semibold text-slate-700 dark:text-slate-350 cursor-pointer select-none"
                                onClick={() => toggleSupp(suppKey)}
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
                                <td className="px-3 py-2.5 text-right font-mono font-bold">{fmt(supp.invAmount, displayCurrency)}</td>
                                {activeType === '2' ? (
                                  <>
                                    <td className="px-3 py-2.5" />
                                    <td className="px-3 py-2.5" />
                                    <td className="px-3 py-2.5" />
                                  </>
                                ) : (
                                  <>
                                    <td className="px-3 py-2.5 text-center">—</td>
                                    <td className="px-3 py-2.5 text-right font-mono font-bold">{fmt(supp.commAmount, displayCurrency)}</td>
                                    <td className="px-3 py-2.5 text-right font-mono font-bold">{fmt(supp.commReceivedAmount, displayCurrency)}</td>
                                    {[...Array(7)].map((_, i) => <td key={i} className="px-3 py-2.5" />)}
                                  </>
                                )}
                              </tr>
                            )}

                            {/* ─ Level 2: Customers ─ */}
                            {(showSuppRow ? isSuppExpanded : isSpExpanded) && supp.customers.map((cust, custIdx) => {
                              const custKey = `${suppKey}::${cust.name || custIdx}`;
                              const isCustExpanded = expandedCusts.has(custKey);

                              return (
                                <React.Fragment key={custKey}>
                                  <tr
                                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/15 transition-colors text-slate-700 dark:text-slate-355 font-semibold cursor-pointer select-none"
                                    onClick={() => toggleCust(custKey)}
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
                                    <td className="px-3 py-2 text-right font-mono">{fmt(cust.invAmount, displayCurrency)}</td>
                                    {activeType === '2' ? (
                                      <>
                                        <td className="px-3 py-2" />
                                        <td className="px-3 py-2" />
                                        <td className="px-3 py-2" />
                                      </>
                                    ) : (
                                      <>
                                        <td className="px-3 py-2 text-center">—</td>
                                        <td className="px-3 py-2 text-right font-mono">{fmt(cust.commAmount, displayCurrency)}</td>
                                        <td className="px-3 py-2 text-right font-mono">{fmt(cust.commReceivedAmount, displayCurrency)}</td>
                                        {[...Array(7)].map((_, i) => <td key={i} className="px-3 py-2" />)}
                                      </>
                                    )}
                                  </tr>

                                  {/* ─ Level 3: Records ─ */}
                                  {isCustExpanded && cust.items.map((item, idx) => (
                                    <tr
                                      key={idx}
                                      className={cn(
                                        'border-b border-slate-50 dark:border-slate-800/40 hover:bg-blue-50/20 dark:hover:bg-slate-800/10 transition-colors text-slate-600 dark:text-slate-400 text-[11px]',
                                        idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/30 dark:bg-slate-900/20',
                                      )}
                                    >
                                      {activeType === '2' ? (
                                        <>
                                          <td className="px-3 py-2" />
                                          <td className="px-3 py-2 pl-8" />
                                          <td className="px-3 py-2 pl-8" />
                                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                            {item.invNoDate || '—'}
                                          </td>
                                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                                            {fmt(item.invAmount, displayCurrency)}
                                          </td>
                                          <td className="px-3 py-2 font-semibold whitespace-nowrap">
                                            {item.customerPo || '—'}
                                          </td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">
                                            {item.scDate || '—'}
                                          </td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">
                                            {item.invDate || '—'}
                                          </td>
                                        </>
                                      ) : (
                                        <>
                                          <td className="px-3 py-2" />
                                          <td className="px-3 py-2 pl-8" />
                                          <td className="px-3 py-2 pl-8" />
                                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{item.invNoDate || '—'}</td>
                                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">{fmt(item.invAmount, displayCurrency)}</td>
                                          <td className="px-3 py-2 text-center font-mono">{item.commPercent}</td>
                                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">{fmt(item.commAmount, displayCurrency)}</td>
                                          <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">{fmt(item.commReceivedAmount, displayCurrency)}</td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">{item.commReceivedDate || '—'}</td>
                                          <td className="px-3 py-2 font-mono text-indigo-650 dark:text-indigo-400 whitespace-nowrap">{item.debitNoteNo || '—'}</td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">{item.debitNoteDate || '—'}</td>
                                          <td className="px-3 py-2 font-semibold whitespace-nowrap">{item.customerPo || '—'}</td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">{item.shipmentNo || '—'}</td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">{item.scDate || '—'}</td>
                                          <td className="px-3 py-2 font-mono whitespace-nowrap">{item.invDate || '—'}</td>
                                        </>
                                      )}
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