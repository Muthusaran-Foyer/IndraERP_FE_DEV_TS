import React, { useState, useEffect } from 'react';
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  TrendingUp, 
  LineChart as LineChartIcon,
  FileText, 
  ShoppingBag, 
  Filter, 
  RefreshCw, 
  Calendar,
  Layers,
  User,
  Layers3,
  Home,
  ChevronRight,
  ArrowLeftRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#14b8a6'];

const DEFAULT_EUR_TO_INR = 90;

const getSalesDateRange = (option: string) => {
  const today = new Date();
  const year = today.getFullYear();

  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  let start = '';
  let end = formatDate(today);

  switch (option) {
    case '30D': {
      const s = new Date();
      s.setDate(today.getDate() - 30);
      start = formatDate(s);
      break;
    }
    case '90D': {
      const s = new Date();
      s.setDate(today.getDate() - 90);
      start = formatDate(s);
      break;
    }
    case 'YTD': {
      start = `${year}-01-01`;
      break;
    }
    case 'THIS_YEAR': {
      start = `${year}-01-01`;
      end = `${year}-12-31`;
      break;
    }
    default:
      start = '2023-01-01';
      end = '2026-12-31';
      break;
  }
  return { start, end };
};

const EMPTY_DASHBOARD_DATA = {
  cards: {},
  monthly_sales_and_volume_trend: [],
  sales_by_product_category: { categories: [] },
  sales_by_sales_executive: [],
  sales_by_type: []
};

export default function SalesAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(EMPTY_DASHBOARD_DATA);
  const [error, setError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();

  const getInitialDates = () => {
    const today = new Date();
    const year = today.getFullYear();
    return {
      start: `${year}-01-01`,
      end: `${year}-12-31`
    };
  };

  const initialDates = getInitialDates();

  // Filters State - Defaults ALWAYS to Current Year dynamically
  const [datePeriod, setDatePeriod] = useState<string>('this_year');
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);
    const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultChannel = canAll ? 'all' : canTrading ? 'trade' : 'store';
const [bizType, setBizType] = useState<'all' | 'trade' | 'store' >(defaultChannel);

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

  // Update dates when preset changes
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
      setEndDate(`${year}-12-31`);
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
    toast.info('Filters reset to default');
  };

  const loadData = async (isManualReload: boolean = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Reloading sales analytics...', { id: 'sales-reload' });
    }
    try {
      const queryParams: any = {
        start_date: startDate,
        end_date: endDate,
        type: bizType
      };

      let response: any;
      try {
        response = await apiClient.get<any>('/api/ml/SalesAnalyticsDashboardAPIView/', {
          params: queryParams
        });
      } catch (err: any) {
        if (err?.status === 404) {
          response = await apiClient.get<any>('/api/dashboard/sales/', {
            params: queryParams
          });
        } else {
          throw err;
        }
      }

      const unwrapped = response?.data || response;
      if (unwrapped && typeof unwrapped === 'object') {
        setDashboardData(unwrapped);
      }
      if (isManualReload) {
        toast.success('Sales analytics refreshed successfully', { id: 'sales-reload' });
      }
    } catch (e) {
      console.error('Error loading sales analytics API metrics:', e);
      const errMsg = (e as Error).message || 'Failed to load sales analytics.';
      setError(errMsg);
      setDashboardData((prev: any) => prev || EMPTY_DASHBOARD_DATA);
      if (isManualReload) {
        toast.error(errMsg, { id: 'sales-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  // Extract Cards metrics with fallbacks
  const cards = (dashboardData && dashboardData.cards) || {};
  const grossSales = Number(cards.gross_sales ?? dashboardData.gross_sales ?? cards.total_sales ?? dashboardData.total_sales ?? 0);
  const netSales = Number(cards.net_sales ?? dashboardData.net_sales ?? grossSales);
  const avgOrderValue = Number(cards.average_order_value ?? cards.avg_order_value ?? dashboardData.average_order_value ?? 0);
  const totalInvoices = Number(cards.total_invoices ?? dashboardData.total_invoices ?? cards.total_orders ?? 0);
  
  // Monthly Sales and Volume Trend
  const rawTrend = dashboardData.monthly_sales_and_volume_trend || dashboardData.monthly_sales_volume_trend || dashboardData.monthly_trend || [];
  const salesTrend = rawTrend.map((t: any) => ({
    name: t.month || '',
    sales: Number(t.sales_revenue ?? t.sales ?? t.revenue ?? 0),
    qty: Number(t.quantity_sold ?? t.qty ?? 0)
  }));

  const totalQty = Number(
    cards.total_qty ?? 
    cards.total_quantity ?? 
    dashboardData.total_qty ?? 
    dashboardData.total_quantity ?? 
    salesTrend.reduce((acc: number, item: any) => acc + (item.qty || 0), 0)
  );

  // Sales by Product Category
  const categoryDataObj = dashboardData.sales_by_product_category || {};
  const rawCategories = Array.isArray(categoryDataObj) 
    ? categoryDataObj 
    : (categoryDataObj.categories || []);
  const categorySales = rawCategories.map((c: any) => ({
    name: c.category || c.category_name || `Category #${c.category_id || ''}`,
    value: Number(c.revenue ?? c.sales_revenue ?? c.value ?? 0),
    percentage: c.percentage ?? 0
  }));
  const categoryTotalRevenue = categoryDataObj.total_revenue 
    ? Number(categoryDataObj.total_revenue) 
    : grossSales;

  // Sales by Sales Executive
  const salesExecs = (dashboardData.sales_by_sales_executive || dashboardData.top_sales_executives || []).map((e: any) => ({
    name: e.name || e.sales_person || `User #${e.user_id || ''}`,
    revenue: Number(e.revenue ?? e.sales_revenue ?? 0)
  }));

  // Sales by Type (Trade vs Store vs Agency)
  const salesByType = (dashboardData.sales_by_type || []).map((st: any) => ({
    type: st.type || 'Other',
    revenue: Number(st.revenue ?? st.sales_revenue ?? 0),
    percentage: st.percentage ?? 0
  }));

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Non-blocking Error Banner */}
      {error && (
        <div className="flex items-center justify-between px-4 py-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-900 dark:text-amber-200 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="font-bold">Notice:</span>
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadData(true)}
              className="h-7 text-xs font-bold border-amber-300 dark:border-amber-800"
            >
              <RefreshCw className="h-3 w-3 mr-1" /> Retry
            </Button>
            <button
              onClick={() => setError(null)}
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer ml-2"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Sales Analytics</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <LineChartIcon className="h-8 w-8 text-rose-500" />
            Sales Analytics Dashboard
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs font-semibold">
            Real-time sales performance, product category distributions, vertical splits, and executive rankings.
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
            className="font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Reset Filters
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

      {/* Dynamic Filters Panel */}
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


      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Gross Sales */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 group hover:shadow-md transition-all">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 to-indigo-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Gross Sales</CardTitle>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-blue-100 bg-blue-50 dark:border-blue-950/30 dark:bg-blue-950/30 shrink-0 text-blue-500 font-extrabold text-sm">
              {displayCurrency === 'EUR' ? '€' : '₹'}
            </div>
          </CardHeader>
          <CardContent className="text-left">
            <div className="text-2xl font-black text-slate-850 dark:text-white">{formatCurrency(grossSales)}</div>
            <div className="flex items-center justify-between mt-3 text-xs font-semibold">
              <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/20 text-[10px] font-bold py-0.5 px-2">
                Turnover
              </Badge>
              <span className="text-slate-400 dark:text-slate-500 text-[11px] font-semibold">vs last period</span>
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Net Sales */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 group hover:shadow-md transition-all">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Net Sales</CardTitle>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-emerald-100 bg-emerald-50 dark:border-emerald-950/30 dark:bg-emerald-950/30 shrink-0 text-emerald-500">
              <TrendingUp className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="text-left">
            <div className="text-2xl font-black text-slate-850 dark:text-white">{formatCurrency(netSales)}</div>
            <div className="flex items-center justify-between mt-3 text-xs font-semibold">
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-none hover:bg-emerald-500/20 text-[10px] font-bold py-0.5 px-2">
                Excl. Tax
              </Badge>
              <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">Target Met</span>
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Avg Order Value */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 group hover:shadow-md transition-all">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-violet-500 to-purple-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Average Order Value</CardTitle>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-violet-100 bg-violet-50 dark:border-violet-950/30 dark:bg-violet-950/30 shrink-0 text-violet-500">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="text-left">
            <div className="text-2xl font-black text-slate-855 dark:text-white">{formatCurrency(avgOrderValue)}</div>
            <div className="flex items-center justify-between mt-3 text-xs font-semibold">
              <Badge className="bg-violet-500/10 text-violet-600 dark:text-violet-400 border-none hover:bg-violet-500/20 text-[10px] font-bold py-0.5 px-2">
                AOV
              </Badge>
              <span className="text-slate-400 dark:text-slate-500 text-[11px] font-semibold">per invoice average</span>
            </div>
          </CardContent>
        </Card>

        {/* KPI 4: Total Invoices */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 group hover:shadow-md transition-all">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-orange-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">Total Invoices</CardTitle>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-amber-100 bg-amber-50 dark:border-amber-950/30 dark:bg-amber-950/30 shrink-0 text-amber-500">
              <FileText className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="text-left">
            <div className="text-2xl font-black text-slate-850 dark:text-white">{totalInvoices.toLocaleString()}</div>
            <div className="flex items-center justify-between mt-3 text-xs font-semibold">
              <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-none hover:bg-amber-500/20 text-[10px] font-bold py-0.5 px-2">
                Count
              </Badge>
              <span className="text-amber-600 dark:text-amber-400 text-[11px] font-bold">Total Qty: {totalQty.toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Area Chart (Span 2) */}
        <Card className="lg:col-span-2 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">Monthly Sales & Volume Trend</CardTitle>
            <CardDescription className="text-xs text-slate-400">Monthly progression of sales revenue vs quantity sold in units</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px]">
            {salesTrend.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-slate-400">No trend data available for selected period</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrend}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} fontStyle="bold" />
                  <YAxis yAxisId="left" stroke="#3b82f6" fontSize={10} fontStyle="bold" tickFormatter={(val) => val === 0 ? '0' : `${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                  <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={10} fontStyle="bold" tickFormatter={(val) => val === 0 ? '0' : `${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px' }}
                    formatter={(val: any, name: string) => [
                      name === 'sales' ? formatCurrency(val) : `${Number(val).toLocaleString()} units`, 
                      name === 'sales' ? 'Sales Revenue' : 'Quantity Sold'
                    ]}
                  />
                  <Legend verticalAlign="top" height={36} />
                  <Area yAxisId="left" type="monotone" dataKey="sales" name="sales" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#salesGrad)" />
                  <Area yAxisId="right" type="monotone" dataKey="qty" name="qty" stroke="#10b981" strokeWidth={2.5} fill="transparent" strokeDasharray="4 4" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Sales by Product Category */}
        <Card className="border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">Sales by Product Category</CardTitle>
            <CardDescription className="text-xs text-slate-400">Share of revenue across product categories</CardDescription>
          </CardHeader>
          <CardContent className="h-[220px] flex items-center justify-center relative">
            {categorySales.length === 0 ? (
              <div className="text-xs text-slate-400">No category breakdown available</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categorySales}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categorySales.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px' }}
                      formatter={(val: any) => formatCurrency(Number(val))}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center Text */}
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-lg font-black text-slate-850 dark:text-white">{formatCurrency(categoryTotalRevenue)}</span>
                  <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold mt-0.5">Total Sales</span>
                </div>
              </>
            )}
          </CardContent>
          <div className="px-6 pb-6 grid grid-cols-2 gap-2 text-xs font-semibold text-left">
            {categorySales.map((entry: any, idx: number) => (
              <div key={entry.name} className="flex items-center justify-between gap-1.5 p-1 rounded bg-slate-50 dark:bg-slate-900/50">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="truncate text-slate-600 dark:text-slate-400 text-[11px]">{entry.name}</span>
                </div>
                <span className="text-slate-800 dark:text-slate-200 font-bold text-[11px]">{entry.percentage}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Sales Executive & Sales Type Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sales Executive Leaderboard (Span 2) */}
        <Card className="lg:col-span-2 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950">
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <div>
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">Sales by Sales Executive</CardTitle>
              <CardDescription className="text-xs text-slate-400">Revenue generated by top performers across Trading & Store</CardDescription>
            </div>
            <User className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent className="h-[320px] pt-4">
            {salesExecs.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-slate-400">No sales executive data available</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesExecs} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} fontStyle="bold" interval={0} angle={-15} textAnchor="end" />
                  <YAxis stroke="#94a3b8" fontSize={10} fontStyle="bold" tickFormatter={(val) => val === 0 ? '0' : `${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px' }}
                    formatter={(val: any) => [formatCurrency(Number(val)), 'Revenue']}
                  />
                  <Bar dataKey="revenue" name="Sales Revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Sales by Business Type (Trade vs Store vs Agency) */}
        <Card className="border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950">
          <CardHeader className="text-left pb-1">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">Sales by Type</CardTitle>
            <CardDescription className="text-xs text-slate-400">Turnover contribution across business verticals</CardDescription>
          </CardHeader>
          
          <CardContent className="p-4 pt-2 space-y-3">
            {salesByType.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-6">No segment data available</div>
            ) : (
              salesByType.map((item: any) => {
                const dotColors: Record<string, string> = {
                  'Trade': 'bg-indigo-500',
                  'Store': 'bg-emerald-500',
                  'Agency': 'bg-amber-500'
                };
                const dotColor = dotColors[item.type] || 'bg-blue-500';

                return (
                  <div key={item.type} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{item.type}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500 dark:text-slate-400 font-medium text-xs">{item.percentage}%</span>
                        <span className="font-bold text-slate-900 dark:text-white text-xs">{formatCurrency(item.revenue)}</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800/80 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${dotColor}`} 
                        style={{ width: `${Math.min(item.percentage, 100)}%` }} 
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
