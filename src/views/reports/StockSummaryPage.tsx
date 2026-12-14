import React, { useState, useRef, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

import {
  FileText,
  Filter,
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
import { reportsService, StockSummaryParams } from '@/services/reportsService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface StockSummaryRecord {
  productCode: string;
  productShortName: string;
  uom: string;
  openStockQty: number;
  goodsInwardQty: number;
  soldQty: number;
  stockInHand: number;
  reservedQty: number;
  transferQty: number;
  availableStockQty: number;
  closingStockQty: number;
}

// ─── Formatting helpers ───────────────────────────────────────────────────────
const fmtQty = (val: number) =>
  (val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
export default function StockSummaryPage() {
  const { primaryColor } = useStore();

  // ── Filters State ──
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [subCategoryFilter, setSubCategoryFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // ── Applied Filters State ──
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
  const [activeStore, setActiveStore] = useState('ALL');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeSubCategory, setActiveSubCategory] = useState('ALL');
  const [activeProduct, setActiveProduct] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // ── Dropdown Handlers ──
  const handleCategoryChange = (val: string) => {
    setCategoryFilter(val || 'ALL');
    setSubCategoryFilter('ALL');
    setProductFilter('ALL');
  };

  const handleSubCategoryChange = (val: string) => {
    setSubCategoryFilter(val || 'ALL');
    setProductFilter('ALL');
  };

  // ── Dropdown API Calls ──
  // 1. Stores list
  const { data: storesRes } = useQuery({
    queryKey: ['dropdown-stores-summary'],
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
    queryKey: ['dropdown-categories-summary'],
    queryFn: () => dropdownService.getProductCategoryDropdown(),
    staleTime: 5 * 60 * 1000,
  });
  const categoryOptions = useMemo(() => {
    const arr = Array.isArray(categoriesRes) ? categoriesRes : (categoriesRes as any)?.data || (categoriesRes as any)?.results || [];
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

  // 3. Sub Categories (Product Groups)
  const { data: subCategoriesRes } = useQuery({
    queryKey: ['dropdown-subcategories-summary', categoryFilter],
    queryFn: () => {
      const parentId = categoryFilter === 'ALL' ? '' : categoryFilter;
      return dropdownService.getProductGroupDropdown(parentId);
    },
    staleTime: 5 * 60 * 1000,
  });
  const subCategoryOptions = useMemo(() => {
    const arr = Array.isArray(subCategoriesRes) ? subCategoriesRes : (subCategoriesRes as any)?.data || (subCategoriesRes as any)?.results || [];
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
    queryKey: ['dropdown-products-summary', subCategoryFilter],
    queryFn: () => {
      const subId = subCategoryFilter === 'ALL' ? '' : subCategoryFilter;
      return dropdownService.getProductDropdown(subId);
    },
    staleTime: 5 * 60 * 1000,
  });
  const productOptions = useMemo(() => {
    const arr = Array.isArray(productsRes) ? productsRes : (productsRes as any)?.data || (productsRes as any)?.results || [];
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
      'stockSummaryReport',
      activeType, activeStore, activeCategory, activeSubCategory, activeProduct,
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

      const payload: StockSummaryParams = {
        order_type: order_type as any,
        store_id: activeStore !== 'ALL' ? Number(activeStore) : null,
        category_id: activeCategory !== 'ALL' ? Number(activeCategory) : null,
        subcategory_id: activeSubCategory !== 'ALL' ? Number(activeSubCategory) : null,
        product_id: activeProduct !== 'ALL' ? Number(activeProduct) : null,
        from_date: activeDuration === 'custom' && activeStartDate ? activeStartDate : null,
        to_date: activeDuration === 'custom' && activeEndDate ? activeEndDate : null,
      };

      return reportsService.getStockSummaryReport(payload);
    },
    enabled: hasApplied,
  });

  const rawData: StockSummaryRecord[] = useMemo(() => {
    const list = reportResponse?.data || [];
    return list.map((item: any) => ({
      productCode: item.product_code || item.p_code || '',
      productShortName: item.product_short_name || item.product_name || item.p_name || '',
      uom: item.uom || '',
      openStockQty: Number(item.opening_stock_qty || item.opening_stock) || 0,
      goodsInwardQty: Number(item.goods_inward_qty || item.receipt_qty) || 0,
      soldQty: Number(item.sold_qty) || 0,
      stockInHand: Number(item.stock_in_hand) || 0,
      reservedQty: Number(item.reserved_quantity || item.reserved_qty) || 0,
      transferQty: Number(item.transfer_qty || item.trnsfr_qty) || 0,
      availableStockQty: Number(item.available_stock || item.available_stock_qty) || 0,
      closingStockQty: Number(item.closing_stock_qty || item.closing_stock) || 0,
    }));
  }, [reportResponse]);

  const apiSummary = useMemo(() => reportResponse?.summary || null, [reportResponse]);

  // ── Apply ──
  const handleApplyFilters = () => {
    setActiveType(typeFilter);
    setActiveStore(storeFilter);
    setActiveCategory(categoryFilter);
    setActiveSubCategory(subCategoryFilter);
    setActiveProduct(productFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    setHasApplied(true);
    toast.success('Filters applied');
  };

  const filteredData = rawData;

  // ── Metrics ──
  const metrics = useMemo(() => {
    if (apiSummary) {
      return {
        totalOpen: fmtQty(Number(apiSummary.opening_stock) || 0),
        totalInward: fmtQty(Number(apiSummary.receipt_qty) || 0),
        totalSold: fmtQty(Number(apiSummary.sold_qty) || 0),
        totalClosing: fmtQty(Number(apiSummary.closing_stock) || 0),
      };
    }
    let totalOpen = 0, totalInward = 0, totalSold = 0, totalClosing = 0;
    filteredData.forEach(item => {
      totalOpen += item.openStockQty;
      totalInward += item.goodsInwardQty;
      totalSold += item.soldQty;
      totalClosing += item.closingStockQty;
    });
    return {
      totalOpen: fmtQty(totalOpen),
      totalInward: fmtQty(totalInward),
      totalSold: fmtQty(totalSold),
      totalClosing: fmtQty(totalClosing),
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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Stock Summary</span>
      </div>

      {/* ── Header Card ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
              Stock Summary Report
            </h1>
            <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
              {!hasApplied
                ? 'Select filters and click "Apply" to view report'
                : isLoading
                ? 'Loading…'
                : `${filteredData.length} Product Stock${filteredData.length !== 1 ? 's' : ''} Found`}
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
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {storeOptions.map((s: any) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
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
              value={subCategoryFilter}
              onValueChange={handleSubCategoryChange}
            >
              <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                <SelectValue>
                  <span className="truncate">
                    {subCategoryFilter === 'ALL'
                      ? 'ALL'
                      : subCategoryOptions.find((s: any) => s.value === subCategoryFilter)?.label || subCategoryFilter}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs dark:bg-slate-900 max-h-60 overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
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
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {productOptions.map((p: any) => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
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

          {/* Custom Date Range */}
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
          { label: 'Open Stock Quantity', value: metrics.totalOpen, icon: Layers, color: 'indigo' },
          { label: 'Goods Inward Quantity', value: metrics.totalInward, icon: TrendingUp, color: 'emerald' },
          { label: 'Sold Quantity', value: metrics.totalSold, icon: Package, color: 'sky' },
          { label: 'Closing Stock Quantity', value: metrics.totalClosing, icon: CalendarRange, color: 'amber' },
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

      {/* ── Table Container ── */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll Controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Stock Summary</span>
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
                {[
                  { label: 'Product Code', align: 'left', w: '9%' },
                  { label: 'Product ShortName', align: 'left', w: '18%' },
                  { label: 'UOM', align: 'center', w: '5%' },
                  { label: 'Open Stock Qty', align: 'right', w: '8%' },
                  { label: 'Goods Inward Qty', align: 'right', w: '8%' },
                  { label: 'Sold Qty', align: 'right', w: '7%' },
                  { label: 'Stock InHand', align: 'right', w: '8%' },
                  { label: 'Reserved Quantity', align: 'right', w: '8%' },
                  { label: 'Trnsfr Qty', align: 'right', w: '7%' },
                  { label: 'Available Stock Qty', align: 'right', w: '9%' },
                  { label: 'Closing Stock Qty', align: 'right', w: '9%' },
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
                  <td colSpan={11} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold">
                    Select filters and click "Apply" to view report.
                  </td>
                </tr>
              ) : isLoading ? (
                <>
                  {Array.from({ length: 6 }).map((_, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
                      {Array.from({ length: 11 }).map((_, cIdx) => (
                        <td key={cIdx} className="px-3 py-2.5">
                          <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : isError ? (
                <tr>
                  <td colSpan={11} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                    Failed to load report. Please try again.
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                    No records found for the selected filters.
                  </td>
                </tr>
              ) : (
                filteredData.map((item, idx) => (
                  <tr
                    key={item.productCode || idx}
                    className={cn(
                      'border-b border-slate-100 dark:border-slate-800/60 hover:bg-blue-50/20 dark:hover:bg-slate-850/20 transition-colors text-[11px]',
                      idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/30 dark:bg-slate-900/10',
                    )}
                  >
                    <td className="px-3 py-2.5 font-mono text-slate-900 dark:text-white font-extrabold">
                      {item.productCode || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-200">
                      {item.productShortName || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-slate-500">
                      {item.uom || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {fmtQty(item.openStockQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {fmtQty(item.goodsInwardQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {fmtQty(item.soldQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-extrabold text-slate-900 dark:text-white">
                      {fmtQty(item.stockInHand)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {fmtQty(item.reservedQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      {fmtQty(item.transferQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                      {fmtQty(item.availableStockQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-extrabold text-indigo-700 dark:text-indigo-455">
                      {fmtQty(item.closingStockQty)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
