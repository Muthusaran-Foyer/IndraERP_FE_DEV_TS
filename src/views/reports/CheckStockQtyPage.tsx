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
import { dropdownService } from '@/services/dropdownService';
import { reportsService, CheckStockQtyOfItemParams } from '@/services/reportsService';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface TransactionNode {
  type: 'transaction';
  transaction_type: string;
  transaction_no: string;
  transaction_date: string;
  transaction_qty: number;
}

interface SummaryNode {
  type: 'summary';
  label: string;
  value: number;
}

interface ProductNode {
  type: 'product';
  product_code: string;
  product_name: string;
  opening_stock: number;
  children: (TransactionNode | SummaryNode)[];
}

// ─── Formatting helpers ───────────────────────────────────────────────────────
const fmtQty = (val: number) =>
  (val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
export default function CheckStockQtyPage() {
  const { primaryColor } = useStore();

  // ── Currency Toggle ──
  const [displayCurrency, setDisplayCurrency] = useState<'EUR' | 'INR'>('EUR');

  // ── Filters State ──
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // ── Applied Filters State ──
  const [activeStore, setActiveStore] = useState('ALL');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeGroup, setActiveGroup] = useState('ALL');
  const [activeProduct, setActiveProduct] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // ── Dependent Dropdown Triggers ──
  const handleCategoryChange = (val: string) => {
    setCategoryFilter(val || 'ALL');
    setGroupFilter('ALL');
    setProductFilter('ALL');
  };

  const handleGroupChange = (val: string) => {
    setGroupFilter(val || 'ALL');
    setProductFilter('ALL');
  };

  // ── Dropdown API Calls ──
  // 1. Stores list
  const { data: storesRes } = useQuery({
    queryKey: ['dropdown-stores-checkstock'],
    queryFn: () => dropdownService.getStores(),
    staleTime: 5 * 60 * 1000,
  });
  const storeOptions = useMemo(() => {
    const arr = Array.isArray(storesRes) ? storesRes : (storesRes as any)?.data || (storesRes as any)?.results || [];
    return arr.map((item: any) => ({
      label: item.sm_name ? `${item.sm_name} (${item.sm_code || ''})` : String(item.id),
      value: String(item.id),
    }));
  }, [storesRes]);

  // 2. Categories
  const { data: categoriesRes } = useQuery({
    queryKey: ['dropdown-categories-checkstock'],
    queryFn: () => dropdownService.getProductCategoryDropdown(),
    staleTime: 5 * 60 * 1000,
  });
  const categoryOptions = useMemo(() => {
    const arr = Array.isArray(categoriesRes) ? categoriesRes : (categoriesRes as any)?.data || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('category') || k.toLowerCase().includes('code')
      );
      return {
        label: item.cat_name || item.category_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [categoriesRes]);

  // 3. Product Sub Category (Groups)
  const { data: subCategoriesRes } = useQuery({
    queryKey: ['dropdown-subcategories-checkstock', categoryFilter],
    queryFn: () => {
      const parentId = categoryFilter === 'ALL' ? '' : categoryFilter;
      return dropdownService.getProductGroupDropdown(parentId);
    },
    staleTime: 5 * 60 * 1000,
  });
  const subCategoryOptions = useMemo(() => {
    const arr = Array.isArray(subCategoriesRes) ? subCategoriesRes : (subCategoriesRes as any)?.data || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('group') || k.toLowerCase().includes('sub') || k.toLowerCase().includes('code')
      );
      return {
        label: item.pg_name || item.group_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [subCategoriesRes]);

  // 4. Products list
  const { data: productsRes } = useQuery({
    queryKey: ['dropdown-products-checkstock', groupFilter],
    queryFn: () => {
      const subId = groupFilter === 'ALL' ? '' : groupFilter;
      return dropdownService.getProductDropdown(subId);
    },
    staleTime: 5 * 60 * 1000,
  });
  const productOptions = useMemo(() => {
    const arr = Array.isArray(productsRes) ? productsRes : (productsRes as any)?.data || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('product') || k.toLowerCase().includes('code')
      );
      return {
        label: item.product_name || item.p_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [productsRes]);

  // ── Fetch Report Data ──
  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: [
      'checkStockQtyOfItemReport',
      activeStore, activeCategory, activeGroup, activeProduct,
      activeDuration, activeStartDate, activeEndDate,
    ],
    queryFn: async () => {
      const payload: CheckStockQtyOfItemParams = {
        store_id: activeStore !== 'ALL' ? Number(activeStore) : null,
        category_id: activeCategory !== 'ALL' ? Number(activeCategory) : null,
        group_id: activeGroup !== 'ALL' ? Number(activeGroup) : null,
        product_id: activeProduct !== 'ALL' ? Number(activeProduct) : null,
      };

      return reportsService.getCheckStockQtyOfItemReport(payload);
    },
    enabled: hasApplied,
  });

  const treeData: ProductNode[] = useMemo(() => reportResponse?.data || [], [reportResponse]);

  // ── Expansion state (Default closed) ──
  const [expandedProducts, setExpandedProducts] = useState<Set<string>>(new Set());

  const toggleProduct = (code: string) => {
    const next = new Set(expandedProducts);
    next.has(code) ? next.delete(code) : next.add(code);
    setExpandedProducts(next);
  };

  // ── Apply ──
  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveStore(storeFilter);
    setActiveCategory(categoryFilter);
    setActiveGroup(groupFilter);
    setActiveProduct(productFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied');
  };

  const filteredData = treeData;

  // ── Metrics ──
  const metrics = useMemo(() => {
    let totalClosingStock = 0;
    let totalReceipts = 0;
    let totalSold = 0;
    const distinctProducts = filteredData.length;

    filteredData.forEach(prod => {
      const closing = (prod.children || []).find((c: any) => c.type === 'summary' && c.label === 'Closing Stock') as any;
      const receipts = (prod.children || []).find((c: any) => c.type === 'summary' && c.label === 'Total Receipts') as any;
      const sold = (prod.children || []).find((c: any) => c.type === 'summary' && c.label === 'Total Sold') as any;

      if (closing) totalClosingStock += Number(closing.value) || 0;
      if (receipts) totalReceipts += Number(receipts.value) || 0;
      if (sold) totalSold += Number(sold.value) || 0;
    });

    return {
      totalClosingStock: fmtQty(totalClosingStock),
      totalReceipts: fmtQty(totalReceipts),
      totalSold: fmtQty(totalSold),
      distinctProducts,
    };
  }, [filteredData]);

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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Check Stock Qty</span>
      </div>

      {/* ── Header Card ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
              Check Stock Qty Report
            </h1>
            <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
              {isLoading
                ? 'Loading…'
                : `${filteredData.length} Product${filteredData.length !== 1 ? 's' : ''} Found`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Filters Card ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">

          {/* Product Category */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Product Category</Label>
            <Select value={categoryFilter} onValueChange={handleCategoryChange}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {categoryFilter === 'ALL'
                      ? 'ALL'
                      : categoryOptions.find((c: any) => c.value === categoryFilter)?.label || categoryFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                <SelectItem value="ALL">ALL</SelectItem>
                {categoryOptions.map((c: any) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Product Sub Category */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Product Sub Category</Label>
            <Select
              value={groupFilter}
              onValueChange={handleGroupChange}
            >
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {groupFilter === 'ALL'
                      ? 'ALL'
                      : subCategoryOptions.find((s: any) => s.value === groupFilter)?.label || groupFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                <SelectItem value="ALL">ALL</SelectItem>
                {subCategoryOptions.map((s: any) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Product */}
          <div className="space-y-1 min-w-[170px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Product</Label>
            <Select
              value={productFilter}
              onValueChange={v => setProductFilter(v || 'ALL')}
            >
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {productFilter === 'ALL'
                      ? 'ALL'
                      : productOptions.find((p: any) => p.value === productFilter)?.label || productFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                <SelectItem value="ALL">ALL</SelectItem>
                {productOptions.map((p: any) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Store */}
          <div className="space-y-1 min-w-[160px]">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Store</Label>
            <Select value={storeFilter} onValueChange={v => setStoreFilter(v || 'ALL')}>
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {storeFilter === 'ALL'
                      ? 'ALL'
                      : storeOptions.find((s: any) => s.value === storeFilter)?.label || storeFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                <SelectItem value="ALL">ALL</SelectItem>
                {storeOptions.map((s: any) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Duration */}
          <div className="space-y-1 min-w-[140px]">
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
          { label: 'Total Closing Stock', value: metrics.totalClosingStock, icon: Layers, color: 'indigo' },
          { label: 'Total Receipts', value: metrics.totalReceipts, icon: TrendingUp, color: 'emerald' },
          { label: 'Total Sold', value: metrics.totalSold, icon: Package, color: 'sky' },
          { label: 'Distinct Products', value: String(metrics.distinctProducts), icon: CalendarRange, color: 'amber' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs group"
          >
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block truncate">{label}</span>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">
                {isLoading ? '…' : value}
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

      {/* ── Table Container ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll Controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Stock Qty Details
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
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1600 }}>
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 select-none">
                {[
                  { label: 'Product Code', align: 'left', w: '12%' },
                  { label: 'Product Name', align: 'left', w: '25%' },
                  { label: 'Opening Stock', align: 'right', w: '11%' },
                  { label: 'Trn Type', align: 'left', w: '16%' },
                  { label: 'Trn No', align: 'left', w: '14%' },
                  { label: 'Trn Date', align: 'left', w: '11%' },
                  { label: 'Trn Qty', align: 'right', w: '11%' },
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
                  <td colSpan={7} className="px-4 py-16 text-center text-slate-400 text-xs font-semibold">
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
                      {Array.from({ length: 7 }).map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-3">
                          <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                    Failed to load report. Please try again.
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredData.map(prod => {
                  const isExpanded = expandedProducts.has(prod.product_code);
                  return (
                    <React.Fragment key={prod.product_code}>
                      {/* ─ Level 0 Row: Product Header ─ */}
                      <tr
                        style={{ borderLeft: `3px solid ${primaryColor}` }}
                        className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 hover:bg-slate-100/60 dark:hover:bg-slate-800/30 transition-colors font-extrabold text-slate-900 dark:text-white cursor-pointer select-none"
                        onClick={() => toggleProduct(prod.product_code)}
                      >
                        <td className="px-3 py-3 font-mono text-[11px] font-extrabold">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-slate-500">{isExpanded ? '▼' : '►'}</span>
                            <span>{prod.product_code || '—'}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-850 dark:text-slate-200">
                          {prod.product_name}
                        </td>
                        <td className="px-3 py-3 text-right font-mono">
                          {fmtQty(prod.opening_stock)}
                        </td>
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3" />
                        <td className="px-3 py-3" />
                      </tr>

                      {/* ─ Level 1: Transactions and Summaries ─ */}
                      {isExpanded && (prod.children || []).map((child: any, childIdx: number) => {
                        if (child.type === 'transaction') {
                          const displayType = child.transaction_type === 'GI' ? 'Goods Inward' :
                                              child.transaction_type === 'TR' ? 'Item Transfer' :
                                              child.transaction_type === 'INV' ? 'Dispatch Invoice' :
                                              child.transaction_type === 'SCN' ? 'Sales Return (SCN)' :
                                              child.transaction_type;

                          return (
                            <tr
                              key={`${prod.product_code}-tx-${childIdx}`}
                              className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-blue-50/10 dark:hover:bg-slate-800/10 transition-colors text-slate-600 dark:text-slate-400 text-[11px]"
                            >
                              <td className="px-3 py-2 pl-6" />
                              <td className="px-3 py-2 text-slate-455 font-medium italic">• Transaction</td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300">
                                {displayType}
                              </td>
                              <td className="px-3 py-2 font-mono text-indigo-650 dark:text-indigo-400 whitespace-nowrap">
                                {child.transaction_no || '—'}
                              </td>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">
                                {child.transaction_date || '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-slate-700 dark:text-slate-350">
                                {fmtQty(child.transaction_qty)}
                              </td>
                            </tr>
                          );
                        } else if (child.type === 'summary') {
                          const isClosing = child.label === 'Closing Stock';
                          return (
                            <tr
                              key={`${prod.product_code}-sum-${childIdx}`}
                              className={cn(
                                'border-b border-slate-100 dark:border-slate-800 text-[11px]',
                                isClosing
                                  ? 'bg-slate-50/40 dark:bg-slate-900/40 font-extrabold text-slate-950 dark:text-white'
                                  : 'bg-slate-50/20 dark:bg-slate-900/20 font-bold text-slate-600 dark:text-slate-400'
                              )}
                            >
                              <td className="px-3 py-2 pl-6" />
                              <td className="px-3 py-2 text-slate-455 font-semibold italic">- Summary</td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2 font-bold uppercase tracking-wider">{child.label}</td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2" />
                              <td
                                className={cn(
                                  'px-3 py-2 text-right font-mono font-extrabold',
                                  isClosing ? 'text-emerald-700 dark:text-emerald-450 text-[12px]' : 'text-slate-800 dark:text-slate-200'
                                )}
                              >
                                {fmtQty(child.value)}
                              </td>
                            </tr>
                          );
                        }
                        return null;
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
