import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, ScatterChart, Scatter, ZAxis, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { 
  TrendingUp, 
  Package, 
  DollarSign, 
  RefreshCw, 
  RotateCcw,
  Search, 
  ShieldAlert, 
  AlertTriangle, 
  Calendar, 
  BarChart3, 
  Eye, 
  Activity,
  Boxes,
  Filter,
  Layers,
  ArrowUpDown,
  Home,
  ChevronRight,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const DEFAULT_EUR_TO_INR = 90;

const EMPTY_PRODUCT_DATA: ProductAnalyticsResponse = {
  cards: {
    product_revenue: { value: 0, subtitle: 'Catalog Items' },
    avg_profit_margin: { formatted: '0.0%', subtitle: 'Target: 22.5%' },
    total_profit: { value: 0, subtitle: 'Net profit contributions' },
    fast_moving: { count: 0, subtitle: 'High velocity turnover' },
    slow_moving: { count: 0, subtitle: 'Normal demand cycles' },
    dead_stock: { count: 0, subtitle: 'Immediate action needed' }
  },
  top_products_by_revenue_and_profit: [],
  product_profitability_matrix: {
    summary: { avg_revenue: 0, avg_margin_percent: 0, total_items: 0 },
    matrix_data: []
  },
  product_ledger_metrics: []
};

interface CardMetric {
  value?: number;
  formatted?: string;
  count?: number;
  items_text?: string;
  subtitle?: string;
}

interface ProductRevenueProfit {
  product_id: number;
  product_code: string;
  product_name: string;
  sales_revenue: number;
  profit: number;
  formatted_sales_revenue: string;
  formatted_profit: string;
  profit_margin_percent: number;
}

interface ProfitabilityMatrixItem {
  product_id: number;
  product_code: string;
  product_name: string;
  sales_revenue: number;
  profit: number;
  profit_margin_percent: number;
  quantity_sold: number;
  formatted_sales_revenue: string;
  formatted_profit: string;
  quadrant: 'Star' | 'Volume Driver' | 'Niche' | 'Underperformer' | string;
}

interface ProductLedgerItem {
  product_id: number;
  product_code: string;
  product_name: string;
  category: string;
  sales_revenue: number;
  profit: number;
  quantity_sold: number;
  formatted_sales_revenue: string;
  formatted_profit: string;
  profit_margin_percent: number;
  return_rate_percent: number;
  inventory_turnover: number;
  velocity_status: string;
  drilldown?: {
    specs_and_stock?: {
      article_no: string;
      uom: string;
      packing_quantity: number;
      reorder_level_rol: number;
      min_stock_level_msl: number;
      stock_on_hand: number;
      is_stock_item: boolean;
    };
    item_ledger?: {
      opening_stock: number;
      total_inward_qty: number;
      total_outward_qty: number;
      closing_stock: number;
    };
    invoice_history?: Array<{
      invoice_no: string;
      invoice_date: string;
      customer_name: string;
      channel: string;
      quantity: number;
      unit_price: number;
      total_amount: number;
      formatted_amount: string;
    }>;
  };
}

interface ProductAnalyticsResponse {
  filters?: {
    start_date: string;
    end_date: string;
    type: string;
    search?: string | null;
    velocity?: string | null;
  };
  cards?: {
    product_revenue?: CardMetric;
    avg_profit_margin?: CardMetric;
    total_profit?: CardMetric;
    fast_moving?: CardMetric;
    slow_moving?: CardMetric;
    dead_stock?: CardMetric;
  };
  top_products_by_revenue_and_profit?: ProductRevenueProfit[];
  product_profitability_matrix?: {
    summary?: {
      avg_revenue: number;
      avg_margin_percent: number;
      total_items: number;
    };
    matrix_data?: ProfitabilityMatrixItem[];
  };
  product_ledger_metrics?: ProductLedgerItem[];
}

export default function ProductAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<ProductAnalyticsResponse>(EMPTY_PRODUCT_DATA);

  const getInitialDates = () => {
    const today = new Date();
    const year = today.getFullYear();
    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    return {
      start: `${year}-01-01`,
      end: formatDate(today)
    };
  };

  const initialDates = getInitialDates();

  // Top Page Filters State (Date Range & Business Type)
  const [datePeriod, setDatePeriod] = useState<string>('this_year');
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);
    const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultChannel = canAll ? 'all' : canTrading ? 'trade' : 'store';
const [bizType, setBizType] = useState<'all' | 'store' | 'trade' >(defaultChannel);

  React.useEffect(() => {
    if (!canAll && bizType === 'all') setBizType(defaultChannel);
    else if (!canTrading && bizType === 'trade') setBizType(defaultChannel);
    else if (!canStore && bizType === 'store') setBizType(defaultChannel);
  }, [canAll, canTrading, canStore, defaultChannel, bizType]);
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('EUR');

  // Live Exchange Rate State (EUR ⇄ INR) - Automatically fetched
  const [eurToInrRate, setEurToInrRate] = useState<number>(() => {
    const saved = localStorage.getItem('indra_executive_eur_rate');
    return saved ? Number(saved) || DEFAULT_EUR_TO_INR : DEFAULT_EUR_TO_INR;
  });
  const [isFetchingRate, setIsFetchingRate] = useState(false);

  // Automatically fetch live exchange rate from open forex APIs
  const fetchLiveRate = async (showToast: boolean = false) => {
    setIsFetchingRate(true);
    try {
      let fetchedRate: number | null = null;
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/EUR');
        if (res.ok) {
          const data = await res.json();
          if (data?.rates?.INR) {
            fetchedRate = Number(Number(data.rates.INR).toFixed(2));
          }
        }
      } catch {
        // Fallback below
      }

      if (!fetchedRate) {
        const fallbackRes = await fetch('https://api.exchangerate-api.com/v4/latest/EUR');
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          if (fallbackData?.rates?.INR) {
            fetchedRate = Number(Number(fallbackData.rates.INR).toFixed(2));
          }
        }
      }

      if (fetchedRate) {
        setEurToInrRate(fetchedRate);
        localStorage.setItem('indra_executive_eur_rate', String(fetchedRate));
        if (showToast) {
          toast.success(`Live exchange rate: 1 EUR = ₹${fetchedRate}`);
        }
      }
    } catch {
      if (showToast) {
        toast.error('Unable to fetch latest live rate.');
      }
    } finally {
      setIsFetchingRate(false);
    }
  };

  // Auto-fetch latest live rate on initial mount
  useEffect(() => {
    fetchLiveRate(false);
  }, []);

  const formatCurrency = (val: number | string | undefined | null) => {
    if (val === undefined || val === null) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]+/g, '')) : Number(val);
    if (isNaN(num)) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const converted = displayCurrency === 'INR' ? (num * eurToInrRate) : num;
    const symbol = displayCurrency === 'EUR' ? '€' : '₹';
    return `${symbol}${Math.round(converted).toLocaleString('en-IN')}`;
  };

  const handlePeriodChange = (period: string) => {
    setDatePeriod(period);
    if (period === 'custom') return;

    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();

    const formatDate = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    if (period === 'this_year') {
      setStartDate(`${year}-01-01`);
      setEndDate(formatDate(today));
    } else if (period === 'previous_year') {
      const pYear = year - 1;
      setStartDate(`${pYear}-01-01`);
      setEndDate(`${pYear}-12-31`);
    } else if (period === 'this_month') {
      setStartDate(formatDate(new Date(year, month, 1)));
      setEndDate(formatDate(today));
    } else if (period === 'previous_month') {
      setStartDate(formatDate(new Date(year, month - 1, 1)));
      setEndDate(formatDate(new Date(year, month, 0)));
    }
  };

  const handleResetFilters = () => {
    const { start, end } = getInitialDates();
    setBizType(defaultChannel);
    setDatePeriod('this_year');
    setStartDate(start);
    setEndDate(end);
    setSearchQuery('');
    setDebouncedSearch('');
    setVelocityFilter('All');
  };

  // Ledger Specific Filters (Search & Velocity)
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [velocityFilter, setVelocityFilter] = useState('All');

  // Ledger Table Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Drilldown Modal state
  const [selectedLedgerItem, setSelectedLedgerItem] = useState<ProductLedgerItem | null>(null);
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [activeDrillTab, setActiveDrillTab] = useState<'specs' | 'ledger' | 'invoices'>('specs');

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing product analytics...', { id: 'product-reload' });
    }
    try {
      const response = await apiClient.get<ProductAnalyticsResponse>('/api/ml/ProductAnalyticsView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType,
          search: debouncedSearch.trim() || undefined,
          velocity: velocityFilter !== 'All' ? velocityFilter : undefined
        }
      });
      const data = (response as any)?.data || response;
      if (data) {
        setAnalyticsData(data);
      }
      if (isManualReload) {
        toast.success('Product analytics refreshed successfully', { id: 'product-reload' });
      }
    } catch (e) {
      console.error('Error fetching ProductAnalyticsView:', e);
      const errMsg = (e as Error).message || 'Failed to fetch Product Analytics data';
      setError(errMsg);
      if (isManualReload) {
        toast.error(errMsg, { id: 'product-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch data whenever any of the filters change dynamically
  useEffect(() => {
    loadData();
    setCurrentPage(1);
  }, [startDate, endDate, bizType, velocityFilter, debouncedSearch]);

  const handleLedgerFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleRowClick = (item: ProductLedgerItem) => {
    setSelectedLedgerItem(item);
    setActiveDrillTab('specs');
    setDrilldownOpen(true);
  };

  // Velocity status sorting priority: Fast Moving -> Slow Moving -> Dead Stock
  const velocityPriority: Record<string, number> = {
    'Fast Moving': 1,
    'Slow Moving': 2,
    'Dead Stock': 3
  };

  const sortedLedgerMetrics = useMemo(() => {
    if (!analyticsData?.product_ledger_metrics) return [];
    return [...analyticsData.product_ledger_metrics].sort((a, b) => {
      const orderA = velocityPriority[a.velocity_status] || 4;
      const orderB = velocityPriority[b.velocity_status] || 4;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      return (b.sales_revenue || 0) - (a.sales_revenue || 0);
    });
  }, [analyticsData]);

  // Paginated Ledger Data calculation
  const totalItems = sortedLedgerMetrics.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const paginatedLedgerMetrics = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedLedgerMetrics.slice(startIndex, startIndex + pageSize);
  }, [sortedLedgerMetrics, currentPage, pageSize]);

  const cards = analyticsData?.cards;

  const getQuadrantColor = (quadrant: string) => {
    switch (quadrant) {
      case 'Star': return '#10b981';
      case 'Volume Driver': return '#3b82f6';
      case 'Niche': return '#f59e0b';
      case 'Underperformer': return '#ef4444';
      default: return '#8b5cf6';
    }
  };

  const getVelocityBadge = (status: string) => {
    switch (status) {
      case 'Fast Moving':
        return <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">{status}</Badge>;
      case 'Slow Moving':
        return <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">{status}</Badge>;
      case 'Dead Stock':
        return <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20">{status}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* 1. Page Header (Dashboard Name & Subtitle) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Product Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="h-8 w-8 text-rose-500" />
            Product Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Analyze stock velocities, demand cycles, product margins, and warehouse item ledgers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Currency Toggle & Live Conversion Rate Pill */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/50 dark:border-slate-700/50 shadow-xs select-none">
              {(['EUR', 'INR'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setDisplayCurrency(c)}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-extrabold rounded-md transition-all cursor-pointer select-none",
                    displayCurrency === c
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Live Conversion Rate Pill */}
            <div
              className={cn(
                "h-8 px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shadow-2xs select-none",
                "bg-gradient-to-r from-slate-50 to-rose-50/40 dark:from-slate-900 dark:to-rose-950/20",
                "border-rose-200/80 dark:border-rose-800/40",
                "text-slate-800 dark:text-slate-100"
              )}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span className="font-extrabold text-[11px] text-slate-900 dark:text-white">
                1 € = ₹{eurToInrRate.toFixed(2)}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                (1 ₹ = €{(1 / eurToInrRate).toFixed(3)})
              </span>
              <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-400 border border-emerald-300/50">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
              <button
                type="button"
                onClick={() => fetchLiveRate(true)}
                disabled={isFetchingRate}
                title="Refresh Live Rate"
                className="p-1 hover:bg-rose-100/60 dark:hover:bg-rose-900/40 rounded-md transition-colors cursor-pointer text-slate-400 hover:text-rose-600 ml-0.5"
              >
                <RefreshCw className={cn("h-3 w-3", isFetchingRate && "animate-spin text-rose-500")} />
              </button>
            </div>
          </div>

          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleResetFilters} 
            className="font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4 text-slate-500 mr-1.5" /> Reset Filters
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => { loadData(true); fetchLiveRate(false); }} 
            disabled={loading}
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-rose-500' : ''}`} /> Reload Data
          </Button>
        </div>
      </div>

      {/* 2. Top Dynamic Filters Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3 text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-rose-500" />
            <span className="text-xs font-bold uppercase tracking-wider">Dashboard Filters</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Type Filter */}
          <div className="flex flex-col gap-1.5 text-left">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Type</label>
            <select
              value={bizType}
              onChange={(e) => setBizType(e.target.value as any)}
              className="w-full h-[38px] text-xs font-semibold px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
            >
              {canAll && <option value="all">All Channels</option>}
              {canStore && <option value="store">STORE</option>}
              {canTrading && <option value="trade">TRADE</option>}
            </select>
          </div>

          {/* 2. Date Period Dropdown */}
          <div className="flex flex-col gap-1.5 text-left">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Date Period</label>
            <select
              value={datePeriod}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="w-full h-[38px] text-xs font-semibold px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
            >
              <option value="this_year">This Year</option>
              <option value="previous_year">Previous Year</option>
              <option value="this_month">This Month</option>
              <option value="previous_month">Previous Month</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {/* 3 & 4. Custom Date Range Pickers (only shown when Custom Range is selected) */}
          {datePeriod === 'custom' && (
            <>
              <div className="flex flex-col gap-1.5 text-left animate-in fade-in duration-200">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Start Date</label>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <input 
                    type="date" 
                    value={startDate} 
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-left animate-in fade-in duration-200">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">End Date</label>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <input 
                    type="date" 
                    value={endDate} 
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <Card className="border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300">
          <CardContent className="pt-4 flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Failed to load product analytics data</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Card 1: Product Revenue */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Product Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(cards?.product_revenue?.value ?? cards?.product_revenue?.formatted)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.product_revenue?.subtitle || 'All Catalog Items'}
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Avg Profit Margin */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Profit Margin</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {cards?.avg_profit_margin?.formatted || '0.0%'}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.avg_profit_margin?.subtitle || 'Target: 22.5%'}
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Total Profit */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Profit</CardTitle>
            <BarChart3 className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {formatCurrency(cards?.total_profit?.value ?? cards?.total_profit?.formatted)}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.total_profit?.subtitle || 'Net profit contributions'}
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Fast Moving */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Fast Moving</CardTitle>
            <Package className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {cards?.fast_moving?.items_text || `${cards?.fast_moving?.count || 0} Items`}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.fast_moving?.subtitle || 'High velocity turnover'}
            </p>
          </CardContent>
        </Card>

        {/* Card 5: Slow Moving */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Slow Moving</CardTitle>
            <Activity className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {cards?.slow_moving?.items_text || `${cards?.slow_moving?.count || 0} Items`}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.slow_moving?.subtitle || 'Normal demand cycles'}
            </p>
          </CardContent>
        </Card>

        {/* Card 6: Dead Stock */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-slate-500 dark:text-slate-400">Dead Stock</CardTitle>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {cards?.dead_stock?.items_text || `${cards?.dead_stock?.count || 0} Items`}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {cards?.dead_stock?.subtitle || 'Immediate action needed'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Two Grid Charts: Top Products & Profitability Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products by Revenue & Profit */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-500" />
              Top Products by Revenue & Profit
            </CardTitle>
            <CardDescription className="text-xs">
              Ranked catalog items comparing gross sales revenue against profit contribution
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                layout="vertical"
                data={(analyticsData?.top_products_by_revenue_and_profit || []).slice(0, 8).map(p => ({
                  ...p,
                  sales_revenue: displayCurrency === 'INR' ? (p.sales_revenue * eurToInrRate) : p.sales_revenue,
                  profit: displayCurrency === 'INR' ? (p.profit * eurToInrRate) : p.profit
                }))}
                margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis 
                  type="number" 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11 }}
                  tickFormatter={(val) => val === 0 ? '0' : `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`}
                />
                <YAxis 
                  type="category"
                  dataKey="product_name" 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11 }}
                  width={140}
                  tickFormatter={(val) => typeof val === 'string' && val.length > 18 ? val.substring(0, 18) + '...' : val}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any, name: string) => [
                    `${displayCurrency === 'EUR' ? '€' : '₹'}${Math.round(Number(val)).toLocaleString('en-IN')}`,
                    name === 'sales_revenue' ? 'Sales Revenue' : 'Profit'
                  ]}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                <Bar dataKey="sales_revenue" fill="#3b82f6" name="Sales Revenue" radius={[0, 4, 4, 0]} />
                <Bar dataKey="profit" fill="#10b981" name="Profit" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Profitability Matrix Scatter Plot */}
        <Card className="dark:bg-slate-900 dark:border-slate-800 flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center gap-2">
              <Boxes className="h-5 w-5 text-emerald-500" />
              Product Profitability Matrix
            </CardTitle>
            <CardDescription className="text-xs">
              Quadrant correlation: Sales Revenue vs Profit Margin (%)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-[310px]">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 25, left: 15 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                  <XAxis 
                    type="number" 
                    dataKey="sales_revenue" 
                    name="Sales Revenue" 
                    stroke="#94a3b8" 
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) => val === 0 ? '0' : `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`}
                    label={{ value: `Sales Revenue (${displayCurrency === 'EUR' ? '€' : '₹'})`, position: 'insideBottom', offset: -15, fill: '#94a3b8', fontSize: 11, fontWeight: 'bold' }}
                  />
                  <YAxis 
                    type="number" 
                    dataKey="profit_margin_percent" 
                    name="Margin %" 
                    stroke="#94a3b8" 
                    tick={{ fontSize: 11 }}
                    unit="%"
                    label={{ value: 'Profit Margin (%)', angle: -90, position: 'insideLeft', offset: 5, fill: '#94a3b8', fontSize: 11, fontWeight: 'bold' }}
                  />
                  <ZAxis type="number" dataKey="quantity_sold" range={[60, 400]} name="Qty Sold" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ payload }) => {
                      if (!payload || !payload.length) return null;
                      const data = payload[0].payload as ProfitabilityMatrixItem;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-lg border border-slate-700 text-xs space-y-1 shadow-lg">
                          <p className="font-bold text-sm text-rose-400">{data.product_name} ({data.product_code})</p>
                          <p>Revenue: {formatCurrency(data.sales_revenue ?? data.formatted_sales_revenue)}</p>
                          <p>Profit: {formatCurrency(data.profit ?? data.formatted_profit)} ({data.profit_margin_percent}%)</p>
                          <p>Qty Sold: {data.quantity_sold}</p>
                          <p className="font-semibold text-emerald-400">Quadrant: {data.quadrant}</p>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={(analyticsData?.product_profitability_matrix?.matrix_data || []).map(item => ({
                    ...item,
                    sales_revenue: displayCurrency === 'INR' ? (item.sales_revenue * eurToInrRate) : item.sales_revenue,
                    profit: displayCurrency === 'EUR' ? (item.profit / eurToInrRate) : item.profit
                  }))}>
                    {(analyticsData?.product_profitability_matrix?.matrix_data || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getQuadrantColor(entry.quadrant)} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Quadrant color legend placed below the graph */}
            <div className="flex items-center justify-center gap-4 text-xs font-semibold pt-1 border-t border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>Star</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500"></span>Volume Driver</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500"></span>Niche</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500"></span>Underperformer</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5. Detailed Product Ledger Metrics Table with Pagination & Filters */}
      <Card className="dark:bg-slate-900 dark:border-slate-800">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle className="dark:text-white text-lg flex items-center gap-2">
              <Package className="h-5 w-5 text-rose-500" />
              Product Ledger & Velocity Metrics
            </CardTitle>
            <CardDescription className="text-xs">
              Detailed turnover velocity, margins, stock status, and invoice breakdown
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Box */}
            <div className="relative min-w-[200px] max-w-[280px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search code, name, category..."
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-9 text-xs h-9 bg-white dark:bg-slate-900"
              />
            </div>

            {/* Velocity Filter Dropdown */}
            <Select value={velocityFilter} onValueChange={val => { if (val) setVelocityFilter(val); setCurrentPage(1); }}>
              <SelectTrigger className="w-[150px] h-9 text-xs bg-white dark:bg-slate-900">
                <SelectValue placeholder="Velocity Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Velocity</SelectItem>
                <SelectItem value="Fast Moving">Fast Moving</SelectItem>
                <SelectItem value="Slow Moving">Slow Moving</SelectItem>
                <SelectItem value="Dead Stock">Dead Stock</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto w-full">
            <Table className="w-full min-w-[1040px]">
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                  <TableHead className="text-xs font-semibold w-[130px] min-w-[110px]">Product Code</TableHead>
                  <TableHead className="text-xs font-semibold w-[220px] min-w-[180px]">Product Name</TableHead>
                  <TableHead className="text-xs font-semibold w-[140px] min-w-[120px]">Category</TableHead>
                  <TableHead className="text-xs font-semibold w-[140px] min-w-[120px] text-right">Total Revenue</TableHead>
                  <TableHead className="text-xs font-semibold w-[140px] min-w-[120px] text-right">Net Profit</TableHead>
                  <TableHead className="text-xs font-semibold w-[100px] min-w-[90px] text-right">Margin %</TableHead>
                  <TableHead className="text-xs font-semibold w-[100px] min-w-[90px] text-right">Qty Sold</TableHead>
                  <TableHead className="text-xs font-semibold w-[130px] min-w-[120px] text-center">Velocity Status</TableHead>
                  <TableHead className="text-xs font-semibold w-[100px] min-w-[90px] text-right">Turnover</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-10 text-slate-500 text-sm">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-rose-500" />
                      Loading Product Analytics Ledger...
                    </TableCell>
                  </TableRow>
                ) : paginatedLedgerMetrics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-10 text-slate-500 text-sm">
                      No products found matching active filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedLedgerMetrics.map((item) => (
                    <TableRow 
                      key={item.product_id} 
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedLedgerItem(item);
                        setDrilldownOpen(true);
                      }}
                    >
                      <TableCell className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {item.product_code}
                      </TableCell>
                      <TableCell className="font-medium text-xs whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[240px]" title={item.product_name}>
                          {item.product_name}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.category}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(item.sales_revenue ?? item.formatted_sales_revenue)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(item.profit ?? item.formatted_profit)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {item.profit_margin_percent}%
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium whitespace-nowrap">
                        {item.quantity_sold}
                      </TableCell>
                      <TableCell className="text-xs text-center whitespace-nowrap">
                        {getVelocityBadge(item.velocity_status)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {item.inventory_turnover}x
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Ledger Pagination Bar */}
          {totalItems > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing {totalItems > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
                  {Math.min(currentPage * pageSize, totalItems)} of {totalItems} items
                </span>
                <div className="flex items-center gap-1.5 ml-2">
                  <span>Per Page:</span>
                  <select
                    value={pageSize}
                    onChange={e => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage <= 1}
                  className="h-8 text-xs px-3"
                >
                  Previous
                </Button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
                    .map((page, index, array) => {
                      const prevPage = array[index - 1];
                      const hasGap = prevPage && page - prevPage > 1;
                      return (
                        <React.Fragment key={page}>
                          {hasGap && <span className="text-xs text-slate-400 px-1">...</span>}
                          <Button
                            variant={currentPage === page ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(page)}
                            className={`h-8 w-8 text-xs p-0 ${currentPage === page ? 'bg-rose-600 hover:bg-rose-700 text-white' : ''}`}
                          >
                            {page}
                          </Button>
                        </React.Fragment>
                      );
                    })}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage >= totalPages}
                  className="h-8 text-xs px-3"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Drilldown Modal Dialog */}
      <Dialog open={drilldownOpen} onOpenChange={setDrilldownOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center justify-between pr-4">
              <span>{selectedLedgerItem?.product_name}</span>
              <span className="text-xs font-normal text-slate-400">{selectedLedgerItem?.product_code}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Detailed specifications, inventory ledger breakdown, and invoice transaction history
            </DialogDescription>
          </DialogHeader>

          {selectedLedgerItem && (
            <div className="space-y-6 pt-2">
              {/* Tab Navigation */}
              <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
                <button
                  onClick={() => setActiveDrillTab('specs')}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
                    activeDrillTab === 'specs'
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Specs & Stock Level
                </button>
                <button
                  onClick={() => setActiveDrillTab('ledger')}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
                    activeDrillTab === 'ledger'
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Item Ledger Movement
                </button>
                <button
                  onClick={() => setActiveDrillTab('invoices')}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
                    activeDrillTab === 'invoices'
                      ? 'border-rose-600 text-rose-600 dark:text-rose-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Invoice History ({selectedLedgerItem.drilldown?.invoice_history?.length || 0})
                </button>
              </div>

              {/* Tab 1: Specs & Stock Level */}
              {activeDrillTab === 'specs' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Article Number</span>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.article_no || '-'}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">UOM</span>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.uom || 'Pcs'}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Packing Qty</span>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.packing_quantity || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Reorder Level (ROL)</span>
                    <p className="font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.reorder_level_rol || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Min Stock Level (MSL)</span>
                    <p className="font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.min_stock_level_msl || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Stock On Hand</span>
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {selectedLedgerItem.drilldown?.specs_and_stock?.stock_on_hand || 0}
                    </p>
                  </div>
                </div>
              )}

              {/* Tab 2: Item Ledger Movement */}
              {activeDrillTab === 'ledger' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Opening Stock</span>
                    <p className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                      {selectedLedgerItem.drilldown?.item_ledger?.opening_stock || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Total Inward Qty</span>
                    <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400 mt-0.5">
                      +{selectedLedgerItem.drilldown?.item_ledger?.total_inward_qty || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Total Outward Qty</span>
                    <p className="font-bold text-sm text-rose-600 dark:text-rose-400 mt-0.5">
                      -{selectedLedgerItem.drilldown?.item_ledger?.total_outward_qty || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border">
                    <span className="text-slate-400">Closing Stock</span>
                    <p className="font-bold text-sm text-rose-600 dark:text-rose-400 mt-0.5">
                      {selectedLedgerItem.drilldown?.item_ledger?.closing_stock || 0}
                    </p>
                  </div>
                </div>
              )}

              {/* Tab 3: Invoice History */}
              {activeDrillTab === 'invoices' && (
                <div className="rounded-md border border-slate-200 dark:border-slate-800 max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                        <TableHead className="text-xs">Invoice No</TableHead>
                        <TableHead className="text-xs">Date</TableHead>
                        <TableHead className="text-xs">Customer</TableHead>
                        <TableHead className="text-xs">Channel</TableHead>
                        <TableHead className="text-xs text-right">Qty</TableHead>
                        <TableHead className="text-xs text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!selectedLedgerItem.drilldown?.invoice_history || selectedLedgerItem.drilldown.invoice_history.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                            No invoice transaction history found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        selectedLedgerItem.drilldown.invoice_history.map((inv, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs font-semibold text-slate-900 dark:text-white">
                              {inv.invoice_no}
                            </TableCell>
                            <TableCell className="text-xs text-slate-500">
                              {inv.invoice_date}
                            </TableCell>
                            <TableCell className="text-xs text-slate-700 dark:text-slate-300">
                              {inv.customer_name}
                            </TableCell>
                            <TableCell className="text-xs">
                              <Badge variant="outline" className="text-[10px]">{inv.channel}</Badge>
                            </TableCell>
                            <TableCell className="text-xs text-right">
                              {inv.quantity}
                            </TableCell>
                            <TableCell className="text-xs text-right font-medium text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(inv.total_amount ?? inv.formatted_amount)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
