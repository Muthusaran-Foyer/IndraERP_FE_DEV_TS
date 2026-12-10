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
  ArrowLeft,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion, AnimatePresence } from 'motion/react';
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
import { reportsService, ArticleReportParams, ArticleReportDetailsParams } from '@/services/reportsService';

// ─── Formatting helpers ───────────────────────────────────────────────────────
const fmt = (val: number) =>
  (val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const EUR_TO_INR = 90;
const convertAmt = (amount: number, fromCurrency: string, toCurrency: 'INR' | 'EUR'): number => {
  const from = (fromCurrency || 'EUR').toUpperCase();
  if (from === toCurrency) return amount;
  if (from === 'EUR' && toCurrency === 'INR') return amount * EUR_TO_INR;
  if (from === 'INR' && toCurrency === 'EUR') return amount / EUR_TO_INR;
  return amount;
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

const getDatesForDuration = (duration: string, customStart: string, customEnd: string) => {
  const today = new Date();
  const format = (d: Date) => d.toISOString().slice(0, 10);

  switch (duration) {
    case 'this-month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start: format(start), end: format(today) };
    }
    case 'last-month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: format(start), end: format(end) };
    }
    case 'last-3-months': {
      const start = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate());
      return { start: format(start), end: format(today) };
    }
    case 'last-6-months': {
      const start = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate());
      return { start: format(start), end: format(today) };
    }
    case 'last-9-months': {
      const start = new Date(today.getFullYear(), today.getMonth() - 9, today.getDate());
      return { start: format(start), end: format(today) };
    }
    case 'last-1-year': {
      const start = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
      return { start: format(start), end: format(today) };
    }
    case 'custom': {
      return { start: customStart || '2026-01-01', end: customEnd || '2026-07-01' };
    }
    default: { // 'all'
      return { start: '2020-01-01', end: '2030-01-01' };
    }
  }
};

const SortIcon = () => (
  <span className="inline-flex flex-col ml-1 align-middle opacity-50 select-none">
    <ChevronUp className="h-2.5 w-2.5 -mb-0.5" />
    <ChevronDown className="h-2.5 w-2.5" />
  </span>
);

export default function ArticleReportPage() {
  const { primaryColor } = useStore();

  // ── Currency & Navigation State ──
  const [displayCurrency, setDisplayCurrency] = useState<'EUR' | 'INR'>('EUR');
  const [selectedArticle, setSelectedArticle] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState('order_list');

  // ── Local Filter State ──
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [subCategoryFilter, setSubCategoryFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // ── Applied Filter State ──
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [activeSubCategory, setActiveSubCategory] = useState('ALL');
  const [activeProduct, setActiveProduct] = useState('ALL');
  const [activeStore, setActiveStore] = useState('ALL');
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

  // ── Dropdown Queries ──
  // 1. Stores
  const { data: storesRes } = useQuery({
    queryKey: ['dropdown-stores-articles'],
    queryFn: () => dropdownService.getStores(),
  });
  const storeOptions = useMemo(() => {
    const arr = Array.isArray(storesRes) ? storesRes : (storesRes as any)?.data || (storesRes as any)?.results || [];
    return arr.map((item: any) => ({
      label: item.sm_name ? String(item.sm_name) : String(item.id),
      value: String(item.id),
    }));
  }, [storesRes]);

  // 2. Categories
  const { data: categoriesRes } = useQuery({
    queryKey: ['dropdown-categories-articles'],
    queryFn: () => dropdownService.getProductCategoryDropdown(),
  });
  const categoryOptions = useMemo(() => {
    const arr = Array.isArray(categoriesRes) ? categoriesRes : (categoriesRes as any)?.data || (categoriesRes as any)?.results || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('category')
      );
      return {
        label: item.cat_name || item.category_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [categoriesRes]);

  // 3. Subcategories
  const { data: subCategoriesRes } = useQuery({
    queryKey: ['dropdown-subcategories-articles', categoryFilter],
    queryFn: () => {
      const parentId = categoryFilter === 'ALL' ? '' : categoryFilter;
      return dropdownService.getProductGroupDropdown(parentId);
    },
  });
  const subCategoryOptions = useMemo(() => {
    const arr = Array.isArray(subCategoriesRes) ? subCategoriesRes : (subCategoriesRes as any)?.data || (subCategoriesRes as any)?.results || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('group')
      );
      return {
        label: item.pg_name || item.group_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [subCategoriesRes]);

  // 4. Products
  const { data: productsRes } = useQuery({
    queryKey: ['dropdown-products-articles', subCategoryFilter],
    queryFn: () => {
      const subId = subCategoryFilter === 'ALL' ? '' : subCategoryFilter;
      return dropdownService.getProductDropdown(subId);
    },
  });
  const productOptions = useMemo(() => {
    const arr = Array.isArray(productsRes) ? productsRes : (productsRes as any)?.data || (productsRes as any)?.results || [];
    return arr.map((item: any) => {
      const fallbackKey = Object.keys(item).find(
        k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('product')
      );
      return {
        label: item.product_name || item.p_name || item.name || (fallbackKey ? item[fallbackKey] : String(item.id)),
        value: String(item.id),
      };
    });
  }, [productsRes]);

  // 5. Lookup map
  const { data: allProductsRes } = useQuery({
    queryKey: ['allProductsLookupList'],
    queryFn: () => dropdownService.getProductDropdown(''),
  });
  const productLookupMap = useMemo(() => {
    const arr = Array.isArray(allProductsRes) ? allProductsRes : (allProductsRes as any)?.data || (allProductsRes as any)?.results || [];
    const map = new Map<string, number>();
    arr.forEach((p: any) => {
      const name = String(p.product_name || p.p_name || p.name || '').trim().toLowerCase();
      if (name) map.set(name, p.id);
      const code = String(p.product_code || p.p_code || '').trim().toLowerCase();
      if (code) map.set(code, p.id);
      const articleNo = String(p.p_article_no || '').trim().toLowerCase();
      if (articleNo) map.set(articleNo, p.id);
    });
    return map;
  }, [allProductsRes]);

  // ── Report Query ──
  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: [
      'articleReport',
      activeStore, activeCategory, activeSubCategory, activeProduct,
      activeDuration, activeStartDate, activeEndDate,
    ],
    queryFn: async () => {
      const dateRange = getDatesForDuration(activeDuration, activeStartDate, activeEndDate);

      const payload: any = {
        from_date: dateRange.start || '2020-01-01',
        to_date: dateRange.end || '2030-01-01',
      };

      if (activeStore !== 'ALL' && activeStore !== 'all' && activeStore) {
        payload.store_id = Number(activeStore);
      }
      if (activeCategory !== 'ALL' && activeCategory) {
        payload.category_id = Number(activeCategory);
      }
      if (activeSubCategory !== 'ALL' && activeSubCategory) {
        payload.group_id = Number(activeSubCategory);
      }
      if (activeProduct !== 'ALL' && activeProduct) {
        payload.product_id = Number(activeProduct);
      }

      return reportsService.getArticleReport(payload);
    },
    enabled: hasApplied,
  });

  const rawData = useMemo(() => {
    const list = Array.isArray(reportResponse)
      ? reportResponse
      : reportResponse?.data || reportResponse?.results || reportResponse?.data?.data || [];
    return list.map((item: any) => ({
      id: item.product_id ?? item.id ?? item.product ?? null,
      product_id: item.product_id ?? item.id ?? item.product ?? null,
      articleNo: item.article_no || item.p_article_no || '',
      articleName: item.article_name || item.p_name || item.name || '',
      stock: Number(item.opening_stock ?? item.stock) || 0,
      availableStock: Number(item.available_stock) || 0,
      closingStock: Number(item.closing_stock) || 0,
      orderedQty: Number(item.ordered_qty) || 0,
      pendingOrderQty: Number(item.pending_order_qty ?? item.PendingOrderQty) || 0,
      stockInHand: Number(item.stock_in_hand) || 0,
      reservedOrderQty: Number(item.reserved_qty ?? item.reserved_order_qty) || 0,
      units: item.unit || item.units || 'PCS',
    }));
  }, [reportResponse]);

  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveStore(storeFilter);
    setActiveCategory(categoryFilter);
    setActiveSubCategory(subCategoryFilter);
    setActiveProduct(productFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied successfully');
  };

  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return rawData;
    const term = searchTerm.toLowerCase().trim();
    return rawData.filter((item: any) =>
      item.articleNo.toLowerCase().includes(term) ||
      item.articleName.toLowerCase().includes(term)
    );
  }, [rawData, searchTerm]);

  const handleExportOverviewCSV = () => {
    if (!filteredData.length) {
      toast.error('No data to export');
      return;
    }
    const headers = [
      'Article No',
      'Article Name',
      'Opening Stock',
      'Available Stock',
      'Closing Stock',
      'Ordered Qty',
      'Pending Order Qty',
      'Stock In Hand',
      'Reserved Order Qty',
      'Units'
    ];
    const rows = filteredData.map(r => [
      `"${r.articleNo.replace(/"/g, '""')}"`,
      `"${r.articleName.replace(/"/g, '""')}"`,
      r.stock,
      r.availableStock,
      r.closingStock,
      r.orderedQty,
      r.pendingOrderQty,
      r.stockInHand,
      r.reservedOrderQty,
      `"${r.units}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `article_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Overview report exported');
  };

  const handleExportDetailsCSV = () => {
    if (!selectedArticle) return;
    let headers: string[] = [];
    let rows: any[] = [];
    const filename = `article_${selectedArticle.articleNo}_${activeTab}`;

    if (activeTab === 'order_list') {
      headers = ['Date', 'Customer Code', 'Customer Name', 'Quantity', 'Type', 'Order No', 'Invoice No', 'Currency', 'Unit Price', 'Amount'];
      rows = detailsData.order_list.map((r: any) => [
        `"${r.order_date || r.date || ''}"`,
        `"${r.customer_code || ''}"`,
        `"${(r.customer_name || '').replace(/"/g, '""')}"`,
        r.ordered_quantity ?? r.quantity ?? 0,
        `"${r.type || r.source_module || ''}"`,
        `"${r.order_number || r.document_no || ''}"`,
        `"${r.invoice_number || ''}"`,
        `"${r.currency || ''}"`,
        r.unit_price ?? 0,
        r.amount ?? 0
      ]);
    } else if (activeTab === 'customer_summary') {
      headers = ['Customer ID', 'Customer Name', 'Total Qty'];
      rows = detailsData.customer_summary.map((r: any) => [
        `"${r.customer_code || r.customer_id || r.CustomerId || ''}"`,
        `"${(r.customer_name || '').replace(/"/g, '""')}"`,
        r.total_qty ?? r.ordered_quantity ?? r['Total Qty'] ?? 0
      ]);
    } else if (activeTab === 'stock_ledger') {
      headers = ['Date', 'Document Number', 'Customer / Supplier', 'Type', 'Quantity', 'Pending Qty', 'Running Stock'];
      rows = detailsData.stock_ledger.map((r: any) => [
        `"${r.transaction_date || r.date || ''}"`,
        `"${r.document_number || r.code || ''}"`,
        `"${(r.customer_supplier || r.customer || '').replace(/"/g, '""')}"`,
        `"${r.transaction_type || ''}"`,
        r.quantity ?? r.transaction_qty ?? 0,
        r.pending_qty ?? 0,
        r.running_stock ?? r.stock ?? 0
      ]);
    } else if (activeTab === 'supplier_list') {
      headers = ['Supplier Name', 'Supplier No', 'Order No', 'Order Qty', 'Pending Qty', 'Received Qty', 'Delivery Date', 'Units', 'Purchase Price'];
      rows = detailsData.supplier_list.map((r: any) => [
        `"${(r.supplier_name || r['Supplier Name'] || '').replace(/"/g, '""')}"`,
        `"${r.supplier_code || r['Supplier No'] || ''}"`,
        `"${r.order_number || r['Order No'] || ''}"`,
        r.ordered_quantity ?? r['Order Qty'] ?? 0,
        r.pending_quantity ?? r['Pending Qty'] ?? 0,
        r.received_quantity ?? r['Received Qty'] ?? 0,
        `"${r.delivery_date || r['Delivery time'] || ''}"`,
        `"${r.uom || r.Units || selectedArticle.units || ''}"`,
        r.purchase_price ?? r['Purchasing price'] ?? 0
      ]);
    } else if (activeTab === 'reservation_list') {
      headers = ['Date', 'Schedule No', 'Reserved Qty', 'Schedule Date', 'User'];
      rows = detailsData.reservation_list.map((r: any) => [
        `"${r.schedule_date || r.Date || ''}"`,
        `"${r.schedule_no || r.ScheduleNo || ''}"`,
        r.reserved_quantity ?? r.ReservedQty ?? 0,
        `"${r.scheduled_date || r.Scheduledate || ''}"`,
        `"${r.user || r.User || ''}"`
      ]);
    }

    if (!rows.length) {
      toast.error('No data in current tab to export');
      return;
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Details tab exported');
  };

  const metrics = useMemo(() => {
    let totalOpening = 0, totalReserved = 0, totalClosing = 0;
    filteredData.forEach(item => {
      totalOpening += item.stock;
      totalReserved += item.reservedOrderQty;
      totalClosing += item.closingStock;
    });
    return {
      totalProducts: filteredData.length,
      totalOpening,
      totalReserved,
      totalClosing,
    };
  }, [filteredData]);

  // ── Details View Query ──
  const selectedArticleId = useMemo(() => {
    if (!selectedArticle) return null;
    const directId = selectedArticle.product_id ?? selectedArticle.id;
    if (directId !== undefined && directId !== null && directId !== '') return Number(directId);
    const no = String(selectedArticle.articleNo).trim().toLowerCase();
    const name = String(selectedArticle.articleName).trim().toLowerCase();
    return productLookupMap.get(no) || productLookupMap.get(name) || null;
  }, [selectedArticle, productLookupMap]);

  const { data: detailsResponse, isLoading: isDetailsLoading } = useQuery({
    queryKey: [
      'articleReportDetails',
      selectedArticleId, activeStartDate, activeEndDate, activeDuration
    ],
    queryFn: async () => {
      if (!selectedArticleId) return null;
      const dateRange = getDatesForDuration(activeDuration, activeStartDate, activeEndDate);

      const payload: any = {
        product_id: Number(selectedArticleId),
        from_date: dateRange.start || '2020-01-01',
        to_date: dateRange.end || '2030-01-01',
      };
      return reportsService.getArticleReportDetails(payload);
    },
    enabled: !!selectedArticle && !!selectedArticleId,
  });

  const detailsData = useMemo(() => {
    const res = detailsResponse?.data || detailsResponse || {};
    return {
      order_list: Array.isArray(res.order_list) ? res.order_list : [],
      customer_summary: Array.isArray(res.customer_summary) ? res.customer_summary : [],
      stock_ledger: Array.isArray(res.stock_ledger) ? res.stock_ledger : [],
      supplier_list: Array.isArray(res.supplier_list) ? res.supplier_list : [],
      reservation_list: Array.isArray(res.reservation_list) ? res.reservation_list : [],
    };
  }, [detailsResponse]);

  // Table Scroll Controls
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
      <AnimatePresence mode="wait">
        {!selectedArticle ? (
          // ─── LIST VIEW (Article Report Overview) ───
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-5 text-left"
          >
            {/* Breadcrumbs */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium px-1 pt-1 select-none">
              <NavLink to="/" className="hover:underline">Indra</NavLink>
              <ChevronRight className="h-3 w-3 text-slate-300" />
              <NavLink to="/reports" className="hover:underline">Reports</NavLink>
              <ChevronRight className="h-3 w-3 text-slate-300" />
              <span className="text-slate-900 dark:text-slate-200 font-semibold">Article Report</span>
            </div>

            {/* Header Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <FileText className="h-5 w-5 shrink-0" style={{ color: primaryColor }} />
                    Article Report
                  </h1>
                  <p className="text-[10px] font-bold tracking-widest mt-0.5 uppercase" style={{ color: primaryColor }}>
                    {isLoading ? 'Loading…' : `${filteredData.length} Article(s) Found`}
                  </p>
                </div>
              </div>
            </div>

            {/* Filters Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <div className="flex flex-wrap items-end gap-3">
                {/* Store Location */}
                <div className="space-y-1 min-w-[150px]">
                  <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Store</Label>
                  <Select value={storeFilter} onValueChange={v => setStoreFilter(v || 'ALL')}>
                    <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                      <SelectValue placeholder="ALL" />
                    </SelectTrigger>
                    <SelectContent className="font-semibold text-xs max-h-60 overflow-y-auto">
                      <SelectItem value="ALL">ALL</SelectItem>
                      {storeOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Category */}
                <div className="space-y-1 min-w-[150px]">
                  <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Category</Label>
                  <Select value={categoryFilter} onValueChange={handleCategoryChange}>
                    <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                      <SelectValue placeholder="ALL" />
                    </SelectTrigger>
                    <SelectContent className="font-semibold text-xs max-h-60 overflow-y-auto">
                      <SelectItem value="ALL">ALL</SelectItem>
                      {categoryOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Subcategory */}
                <div className="space-y-1 min-w-[150px]">
                  <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Sub Category</Label>
                  <Select value={subCategoryFilter} onValueChange={handleSubCategoryChange}>
                    <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                      <SelectValue placeholder="ALL" />
                    </SelectTrigger>
                    <SelectContent className="font-semibold text-xs max-h-60 overflow-y-auto">
                      <SelectItem value="ALL">ALL</SelectItem>
                      {subCategoryOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Product */}
                <div className="space-y-1 min-w-[150px]">
                  <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Product</Label>
                  <Select value={productFilter} onValueChange={v => setProductFilter(v || 'ALL')}>
                    <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                      <SelectValue placeholder="ALL" />
                    </SelectTrigger>
                    <SelectContent className="font-semibold text-xs max-h-60 overflow-y-auto">
                      <SelectItem value="ALL">ALL</SelectItem>
                      {productOptions.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Duration */}
                <div className="space-y-1 min-w-[140px]">
                  <Label className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider">Duration</Label>
                  <Select value={durationFilter} onValueChange={v => setDurationFilter(v || 'all')}>
                    <SelectTrigger className="h-9 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-lg w-full">
                      <SelectValue placeholder="ALL" />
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

                {/* Custom Start & End dates */}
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

                {/* Apply Button */}
                <Button
                  onClick={handleApplyFilters}
                  style={{ backgroundColor: primaryColor }}
                  className="h-9 px-5 text-white font-extrabold rounded-lg text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm border-0 hover:opacity-90 active:scale-98 transition-all"
                >
                  <Filter className="h-3.5 w-3.5" /> Apply
                </Button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Products', value: String(metrics.totalProducts), icon: Package, color: 'indigo' },
                { label: 'Total Opening Stock', value: fmt(metrics.totalOpening), icon: Layers, color: 'emerald' },
                { label: 'Total Reserved Qty', value: fmt(metrics.totalReserved), icon: CalendarRange, color: 'sky' },
                { label: 'Total Closing Stock', value: fmt(metrics.totalClosing), icon: TrendingUp, color: 'amber' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs group">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block truncate">{label}</span>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{!hasApplied ? '—' : isLoading ? '…' : value}</div>
                  </div>
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:scale-110 bg-${color}-50 dark:bg-${color}-955/40 text-${color}-600 dark:text-${color}-400`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              ))}
            </div>


            {/* Main Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Article List</span>
                  <div className="relative w-64">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      type="text"
                      placeholder="Search article no or name..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      className="h-8 pl-8 pr-3 text-xs bg-white dark:bg-slate-800 rounded-lg border-slate-200 dark:border-slate-700 font-medium"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportOverviewCSV}
                    className="h-7 px-2.5 text-[11px] font-semibold gap-1.5 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-500" /> Export CSV
                  </Button>
                  <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-0.5" />
                  <button
                    onClick={() => scrollTable('left')}
                    className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => scrollTable('right')}
                    className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div ref={tableRef} className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[400px] scrollbar-thin">
                <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1200 }}>
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 select-none">
                      {[
                        { label: 'Article No', w: '10%' },
                        { label: 'Article Name', w: '18%' },
                        { label: 'Opening Stock', w: '9%', align: 'right' },
                        { label: 'Available Stock', w: '9%', align: 'right' },
                        { label: 'Closing Stock', w: '9%', align: 'right' },
                        { label: 'Ordered Qty', w: '9%', align: 'right' },
                        { label: 'Pending Order Qty', w: '10%', align: 'right' },
                        { label: 'Stock In Hand', w: '9%', align: 'right' },
                        { label: 'Reserved Order Qty', w: '10%', align: 'right' },
                        { label: 'Units', w: '7%', align: 'center' },
                      ].map((col, i) => (
                        <th
                          key={i}
                          style={{ width: col.w }}
                          className={cn(
                            'px-3 py-3 text-[10px] text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider whitespace-nowrap',
                            col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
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
                        <td colSpan={10} className="px-4 py-16 text-center text-slate-400 text-xs font-semibold">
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
                            {Array.from({ length: 10 }).map((_, cIdx) => (
                              <td key={cIdx} className="px-3 py-3">
                                <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </>
                    ) : isError ? (
                      <tr>
                        <td colSpan={10} className="px-4 py-16 text-center text-red-500 text-xs font-medium">
                          Failed to load report. Please try again.
                        </td>
                      </tr>
                    ) : filteredData.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-4 py-16 text-center text-slate-400 text-xs font-medium">
                          No records found matching current criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredData.map((item, idx) => (
                        <tr
                          key={item.articleNo || idx}
                          onClick={() => {
                            setSelectedArticle(item);
                            setActiveTab('order_list');
                          }}
                          className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-blue-50/20 dark:hover:bg-slate-800/10 cursor-pointer transition-colors text-slate-700 dark:text-slate-300 font-medium"
                        >
                          <td className="px-3 py-3 font-mono font-bold text-slate-900 dark:text-white">{item.articleNo}</td>
                          <td className="px-3 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{item.articleName}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold">{fmt(item.stock)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold">{fmt(item.availableStock)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold">{fmt(item.closingStock)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold">{fmt(item.orderedQty)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-teal-650 dark:text-teal-400">{fmt(item.pendingOrderQty)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold">{fmt(item.stockInHand)}</td>
                          <td className="px-3 py-3 text-right font-mono font-semibold text-indigo-650 dark:text-indigo-400">{fmt(item.reservedOrderQty)}</td>
                          <td className="px-3 py-3 text-center font-bold text-slate-500">{item.units}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        ) : (
          // ─── DETAILS VIEW (Next New Page Transition) ───
          <motion.div
            key="details"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-5 text-left"
          >
            {/* Navigation back header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium px-1 select-none">
                <NavLink to="/" className="hover:underline">Indra</NavLink>
                <ChevronRight className="h-3 w-3 text-slate-300" />
                <NavLink to="/reports" className="hover:underline">Reports</NavLink>
                <ChevronRight className="h-3 w-3 text-slate-300" />
                <button onClick={() => setSelectedArticle(null)} className="hover:underline bg-transparent border-0 p-0 text-slate-500 cursor-pointer">
                  Article Report
                </button>
                <ChevronRight className="h-3 w-3 text-slate-300" />
                <span className="text-slate-900 dark:text-slate-200 font-semibold">{selectedArticle.articleName}</span>
              </div>

              {/* EUR / INR Toggle */}
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 text-[10px] font-extrabold uppercase tracking-wider gap-0.5">
                {(['EUR', 'INR'] as const).map(c => (
                  <button
                    key={c}
                    onClick={() => setDisplayCurrency(c)}
                    className={cn(
                      'px-3 py-1.5 rounded-md transition-all cursor-pointer select-none',
                      displayCurrency === c
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200',
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Back button and title */}
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => setSelectedArticle(null)}
                className="h-10 w-10 p-0 rounded-full flex items-center justify-center border-slate-200 shadow-xs cursor-pointer hover:bg-slate-50"
              >
                <ArrowLeft className="h-5 w-5 text-slate-600" />
              </Button>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  Article Details: {selectedArticle.articleName}
                </h1>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                  Article Code: {selectedArticle.articleNo} • Units: {selectedArticle.units}
                </p>
              </div>
            </div>

            {/* Premium Article Metadata Banner Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-xs grid grid-cols-2 md:grid-cols-5 gap-4">
              {[
                { label: 'Opening Stock', val: fmt(selectedArticle.stock) },
                { label: 'Available Stock', val: fmt(selectedArticle.availableStock) },
                { label: 'Closing Stock', val: fmt(selectedArticle.closingStock) },
                { label: 'Ordered Quantity', val: fmt(selectedArticle.orderedQty) },
                { label: 'Pending Order Qty', val: fmt(selectedArticle.pendingOrderQty), highlight: 'teal' },
                { label: 'Stock In Hand', val: fmt(selectedArticle.stockInHand) },
                { label: 'Reserved Qty', val: fmt(selectedArticle.reservedOrderQty), highlight: 'indigo' },
                { label: 'Units', val: selectedArticle.units },
              ].map((item, idx) => (
                <div key={idx} className="bg-slate-55/50 dark:bg-slate-800/30 rounded-xl p-3 border border-slate-100/50 dark:border-slate-800/50">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">{item.label}</span>
                  <span className={cn(
                    "text-sm font-extrabold font-mono mt-1 block text-slate-800 dark:text-slate-100",
                    item.highlight === 'teal' && 'text-teal-650 dark:text-teal-400',
                    item.highlight === 'indigo' && 'text-indigo-650 dark:text-indigo-400',
                  )}>
                    {item.val}
                  </span>
                </div>
              ))}
            </div>

            {/* Tabs Controller */}
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl max-w-2xl">
              {[
                { id: 'order_list', label: 'Orders' },
                { id: 'customer_summary', label: 'Customers' },
                { id: 'stock_ledger', label: 'Goods Inward & Dispatches' },
                { id: 'supplier_list', label: 'Suppliers' },
                { id: 'reservation_list', label: 'Reservations' },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={cn(
                    'flex-1 text-[10px] font-extrabold rounded-lg uppercase tracking-wider py-2.5 transition-all border-0 cursor-pointer select-none whitespace-nowrap px-3 text-center',
                    activeTab === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'bg-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab contents with scroll controls */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-sans">
                  Tab details
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportDetailsCSV}
                    className="h-7 px-2.5 text-[11px] font-semibold gap-1.5 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-500" /> Export CSV
                  </Button>
                  <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-0.5" />
                  <button
                    onClick={() => scrollTable('left')}
                    className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => scrollTable('right')}
                    className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div ref={tableRef} className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[400px] scrollbar-thin">
                {isDetailsLoading ? (
                  <div className="p-4 space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Orders Tab */}
                    {activeTab === 'order_list' && (
                      <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 900 }}>
                        <thead>
                          <tr className="bg-slate-55 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-left select-none uppercase font-extrabold tracking-wider">
                            <th className="px-3 py-3">Date</th>
                            <th className="px-3 py-3">Customer Code</th>
                            <th className="px-3 py-3">Customer Name</th>
                            <th className="px-3 py-3 text-right">Quantity</th>
                            <th className="px-3 py-3">Type</th>
                            <th className="px-3 py-3">Document No</th>
                            <th className="px-3 py-3">Invoice Number</th>
                            <th className="px-3 py-3">Currency</th>
                            <th className="px-3 py-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsData.order_list.map((row: any, idx: number) => {
                            const rawCurrency = row.currency || 'EUR';
                            const rawAmt = Number(row.amount) || 0;
                            const convertedAmtVal = convertAmt(rawAmt, rawCurrency, displayCurrency);

                            return (
                              <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/20 font-medium">
                                <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.order_date || '—'}</td>
                                <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.customer_code || '—'}</td>
                                <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{row.customer_name || '—'}</td>
                                <td className="px-3 py-2.5 text-right font-mono">{fmt(row.ordered_quantity)}</td>
                                <td className="px-3 py-2.5 text-slate-500 font-bold uppercase">{row.source_module || '—'}</td>
                                <td className="px-3 py-2.5 font-mono text-indigo-650 dark:text-indigo-400">{row.order_number || '—'}</td>
                                <td className="px-3 py-2.5 font-mono">{row.invoice_number || '—'}</td>
                                <td className="px-3 py-2.5 font-bold uppercase">{displayCurrency}</td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-955 dark:text-slate-50">{fmt(convertedAmtVal)}</td>
                              </tr>
                            );
                          })}
                          {detailsData.order_list.length === 0 && (
                            <tr>
                              <td colSpan={9} className="py-12 text-center text-slate-400 font-semibold">No order items found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Customers Tab */}
                    {activeTab === 'customer_summary' && (
                      <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 600 }}>
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-left select-none uppercase font-extrabold tracking-wider">
                            <th className="px-3 py-3">CustomerId</th>
                            <th className="px-3 py-3">Customer Name</th>
                            <th className="px-3 py-3 text-right">Total Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsData.customer_summary.map((row: any, idx: number) => (
                            <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/20 font-medium">
                              <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.customer_code || '—'}</td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{row.customer_name || '—'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmt(row.ordered_quantity)}</td>
                            </tr>
                          ))}
                          {detailsData.customer_summary.length === 0 && (
                            <tr>
                              <td colSpan={3} className="py-12 text-center text-slate-400 font-semibold">No customer records found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Goods Inward & Dispatches Tab */}
                    {activeTab === 'stock_ledger' && (
                      <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 700 }}>
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-left select-none uppercase font-extrabold tracking-wider">
                            <th className="px-3 py-3">Date</th>
                            <th className="px-3 py-3">Code</th>
                            <th className="px-3 py-3">Customer</th>
                            <th className="px-3 py-3 text-right">Quantity</th>
                            <th className="px-3 py-3 text-right">Pending Qty</th>
                            <th className="px-3 py-3 text-right">Stock</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsData.stock_ledger.map((row: any, idx: number) => (
                            <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/20 font-medium">
                              <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.transaction_date || '—'}</td>
                              <td className="px-3 py-2.5 font-mono text-indigo-650 dark:text-indigo-400">{row.document_number || '—'}</td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{row.customer_supplier || '—'}</td>
                              <td className="px-3 py-2.5 text-right font-mono">{fmt(row.quantity)}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">{fmt(row.pending_qty)}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-955 dark:text-slate-50">{fmt(row.running_stock)}</td>
                            </tr>
                          ))}
                          {detailsData.stock_ledger.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">No transactions found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Suppliers Tab */}
                    {activeTab === 'supplier_list' && (
                      <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 950 }}>
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-left select-none uppercase font-extrabold tracking-wider">
                            <th className="px-3 py-3">Supplier Name</th>
                            <th className="px-3 py-3">Supplier No</th>
                            <th className="px-3 py-3">Order No</th>
                            <th className="px-3 py-3 text-right">Order Qty</th>
                            <th className="px-3 py-3 text-right">Pending Qty</th>
                            <th className="px-3 py-3 text-right">Received Qty</th>
                            <th className="px-3 py-3">Delivery time</th>
                            <th className="px-3 py-3">Units</th>
                            <th className="px-3 py-3 text-right">Purchasing price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsData.supplier_list.map((row: any, idx: number) => {
                            const priceVal = convertAmt(row.total_amount || 0, 'EUR', displayCurrency);

                            return (
                              <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/20 font-medium">
                                <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{row.supplier_name || '—'}</td>
                                <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.supplier_code || '—'}</td>
                                <td className="px-3 py-2.5 font-mono text-indigo-650 dark:text-indigo-400">{row.order_number || '—'}</td>
                                <td className="px-3 py-2.5 text-right font-mono">{fmt(row.ordered_quantity ?? row['Order Qty'] ?? 0)}</td>
                                <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">{fmt(row.pending_quantity ?? row['Pending Qty'] ?? 0)}</td>
                                <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">{fmt(row.received_quantity ?? row['Received Qty'] ?? 0)}</td>
                                <td className="px-3 py-2.5 text-slate-500 font-mono">{row.delivery_date || row['Delivery time'] || '—'}</td>
                                <td className="px-3 py-2.5 uppercase text-slate-400 font-bold">{row.uom || row.Units || selectedArticle?.units || '—'}</td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-50">{fmt(priceVal)}</td>
                              </tr>
                            );
                          })}
                          {detailsData.supplier_list.length === 0 && (
                            <tr>
                              <td colSpan={9} className="py-12 text-center text-slate-400 font-semibold">No suppliers found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}

                    {/* Reservations Tab */}
                    {activeTab === 'reservation_list' && (
                      <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 650 }}>
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-left select-none uppercase font-extrabold tracking-wider">
                            <th className="px-3 py-3">Date</th>
                            <th className="px-3 py-3">Schedule No</th>
                            <th className="px-3 py-3 text-right">Reserved Qty</th>
                            <th className="px-3 py-3">Schedule date</th>
                            <th className="px-3 py-3">User</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailsData.reservation_list.map((row: any, idx: number) => (
                            <tr key={idx} className="border-b border-slate-50 dark:border-slate-800/40 hover:bg-slate-50/20 font-medium">
                              <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">{row.reservation_date || row.date || '—'}</td>
                              <td className="px-3 py-2.5 font-mono text-indigo-650 dark:text-indigo-400">{row.schedule_no || '—'}</td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold">{fmt(row.booking_qty)}</td>
                              <td className="px-3 py-2.5 font-mono">{row.schedule_date || '—'}</td>
                              <td className="px-3 py-2.5 text-slate-500 font-semibold">{row.user || '—'}</td>
                            </tr>
                          ))}
                          {detailsData.reservation_list.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-12 text-center text-slate-400 font-semibold">No reservations found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
