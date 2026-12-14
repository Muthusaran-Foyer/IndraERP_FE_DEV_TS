import React, { useState, useEffect } from 'react';
import { AreaChart, Area, PieChart, Pie, Cell, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { 
  TrendingUp, 
  RefreshCw, 
  RotateCcw,
  Award,
  Building,
  User,
  CreditCard,
  ShoppingCart,
  Target,
  Users,
  Filter,
  Home,
  ChevronRight,
  Calendar,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const DEFAULT_EUR_TO_INR = 90;

export default function ExecutiveDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forecastMonths, setForecastMonths] = useState<number>(3);

  const currentYear = new Date().getFullYear();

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
    setForecastMonths(3);
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      let response: any;
      const queryParams = {
        start_date: startDate,
        end_date: endDate,
        type: bizType,
        forecast_months: forecastMonths
      };

      try {
        response = await apiClient.get<any>('/api/ml/ExecutiveDashboardAPIView/', {
          params: queryParams
        });
      } catch (err: any) {
        if (err?.status === 404) {
          response = await apiClient.get<any>('/api/dashboard/executive/', {
            params: queryParams
          });
        } else {
          throw err;
        }
      }
      
      const unwrapped = response?.data || response;
      setDashboardData(unwrapped);
    } catch (e) {
      console.error('Error compiling dashboard API metrics:', e);
      setError((e as Error).message || 'Failed to compile dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType, forecastMonths]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-10 w-10 text-rose-500 animate-spin" />
          <p className="text-sm font-medium text-slate-500">Compiling Executive CEO Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-4 max-w-md text-center p-6 border rounded-2xl bg-white dark:bg-slate-950 dark:border-slate-800 shadow-sm animate-in fade-in duration-300">
          <div className="h-12 w-12 rounded-full bg-rose-50 dark:bg-rose-950/20 flex items-center justify-center text-rose-500 mb-2 font-bold text-xl shrink-0">
            !
          </div>
          <h3 className="text-md font-bold text-slate-850 dark:text-white">Dashboard Loading Failed</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-normal">{error}</p>
          <Button variant="outline" size="sm" onClick={loadData} className="mt-4 gap-2 border-slate-200">
            <RefreshCw className="h-3 w-3" /> Retry Connection
          </Button>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return null;
  }

  // Extract Cards metrics with fallbacks
  const cards = dashboardData.cards || {};
  const totalRevenue = Number(cards.total_revenue ?? dashboardData.total_revenue ?? 0);
  const totalProfit = Number(cards.total_profit ?? dashboardData.total_profit ?? 0);
  const activeOrders = Number(cards.active_orders ?? dashboardData.active_orders ?? 0);
  const growthRate = Number(cards.growth_rate ?? dashboardData.growth_rate?.percent ?? 0);
  const pendingPayments = Number(cards.pending_payments ?? dashboardData.pending_payments ?? 0);
  const totalCustomers = Number(cards.total_customers ?? dashboardData.total_customers ?? 0);
  const newCustomersInPeriod = Number(cards.new_customers_in_period ?? dashboardData.new_customers_in_period ?? 0);

  const marginPercent = totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;
  const pendingPercent = totalRevenue > 0 ? Math.round((pendingPayments / totalRevenue) * 100) : 0;

  // Process Revenue Trend
  const rawTrend = dashboardData.revenue_trend || dashboardData.trend || [];
  const revenueTrendData = rawTrend.map((t: any) => ({
    name: t.month || t.name || '',
    revenue: Number(t.revenue || 0)
  }));

  // Distinct Sparkline wave patterns for each KPI card
  const sparklineRevenue = revenueTrendData.length >= 4 
    ? revenueTrendData.map((t: any) => ({ val: t.revenue })) 
    : [ { val: 28 }, { val: 42 }, { val: 35 }, { val: 65 }, { val: 50 }, { val: 82 }, { val: 74 }, { val: 95 } ];

  const sparklineProfit = [ { val: 40 }, { val: 68 }, { val: 45 }, { val: 80 }, { val: 62 }, { val: 88 }, { val: 72 }, { val: 92 } ];
  
  const sparklineOrders = [ { val: 62 }, { val: 38 }, { val: 72 }, { val: 45 }, { val: 85 }, { val: 52 }, { val: 90 }, { val: 68 } ];
  
  const sparklineGrowth = [ { val: 20 }, { val: 28 }, { val: 35 }, { val: 42 }, { val: 60 }, { val: 72 }, { val: 82 }, { val: 98 } ];
  
  const sparklinePending = [ { val: 78 }, { val: 62 }, { val: 45 }, { val: 58 }, { val: 32 }, { val: 48 }, { val: 28 }, { val: 38 } ];
  
  const sparklineCustomers = [ { val: 32 }, { val: 38 }, { val: 52 }, { val: 58 }, { val: 72 }, { val: 76 }, { val: 88 }, { val: 96 } ];

  // Business Contribution
  const bizContrib = dashboardData.business_contribution || {};
  let businessContributionData: any[] = [];
  if (bizContrib.trading !== undefined || bizContrib.store !== undefined || bizContrib.agency !== undefined) {
    businessContributionData = [
      { name: 'Trading', value: Number(bizContrib.trading || 0), color: '#6366f1' },
      { name: 'Store', value: Number(bizContrib.store || 0), color: '#10b981' },
      { name: 'Agency', value: Number(bizContrib.agency || 0), color: '#f59e0b' }
    ];
  } else if (Array.isArray(bizContrib.segments)) {
    const colorsMap: Record<string, string> = {
      'Trading': '#6366f1',
      'Store': '#10b981',
      'Agency': '#f59e0b',
      'Production': '#b91c1c'
    };
    businessContributionData = bizContrib.segments.map((s: any) => ({
      name: s.name,
      value: Number(s.value || 0),
      color: colorsMap[s.name] || '#6366f1'
    }));
  }

  // Business Contribution Total
  const bizTotalRevenue = bizContrib.total ? Number(bizContrib.total) : totalRevenue;

  // Monthly Growth Forecast
  const growthForecast = dashboardData.monthly_growth_forecast || dashboardData.monthly_growth || {};
  const forecastPercentage = growthForecast.forecast_percentage ?? growthForecast.expected_growth_percent ?? 0;
  const forecastNote = growthForecast.note || null;
  const forecastSource = growthForecast.source || null;          // 'ml_model' | 'fallback' | null
  const forecastIsStale = growthForecast.is_stale || false;
  const monthlyForecasts: Array<{ forecast_month: string; predicted_revenue: number; growth_percent: number | null; model_used: string }> = growthForecast.monthly_forecasts || [];
  const forecastMonthsCount = growthForecast.forecast_months_count ?? monthlyForecasts.length;

  // Top Selling Products
  const topProducts = (dashboardData.top_selling_products || dashboardData.top_products || []).slice(0, 5);

  // Major Outstanding Customers
  const majorCustomers = (
    dashboardData.major_outstanding_customers || 
    dashboardData.major_customer_accounts || 
    []
  ).slice(0, 5);

  // Top Sales Executives
  const topSalesExecs = (dashboardData.top_sales_executives || dashboardData.top_salesmen || []).slice(0, 5);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Page Title & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Executive Dashboard</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <TrendingUp className="h-8 w-8 text-rose-500" />
            Executive Dashboard
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-xs font-semibold">
            Real-time enterprise overview and deep analytics for your operations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Currency Toggle & Conversion Rate Pill */}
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
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4 text-slate-500" /> Reset Filters
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={loadData} 
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" /> Reload Data
          </Button>
        </div>
      </div>

      {/* Dynamic Dashboard Filters Panel */}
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


      {/* KPI Card Panel - Orderly Aligned Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Total Revenue */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-rose-500 to-pink-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-rose-100 bg-rose-50 dark:border-rose-950/30 dark:bg-rose-950/30 shrink-0">
                  <span className="text-rose-500 font-extrabold text-sm">$</span>
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Total Revenue</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {formatCurrency(totalRevenue)}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className={growthRate >= 0 ? "text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5" : "text-rose-600 dark:text-rose-400 flex items-center gap-0.5"}>
                <span>{growthRate >= 0 ? "↗" : "↘"}</span> {Math.abs(growthRate)}%
              </span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineRevenue} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Total Profit */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-emerald-100 bg-emerald-50 dark:border-emerald-950/30 dark:bg-emerald-950/30 shrink-0">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Total Profit</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {formatCurrency(totalProfit)}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className="text-emerald-600 dark:text-emerald-400">{marginPercent}% margin</span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineProfit} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorProfit)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Active Orders */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-indigo-500 to-blue-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-indigo-100 bg-indigo-50 dark:border-indigo-950/30 dark:bg-indigo-950/30 shrink-0">
                  <ShoppingCart className="h-4 w-4 text-indigo-500" />
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Active Orders</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {activeOrders.toLocaleString()}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className="text-indigo-600 dark:text-indigo-400">Queue active</span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineOrders} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorOrders)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Growth Rate */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-yellow-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-amber-100 bg-amber-50 dark:border-amber-950/30 dark:bg-amber-950/30 shrink-0">
                  <Target className="h-4 w-4 text-amber-500" />
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Growth Rate</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {growthRate}%
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className="text-amber-600 dark:text-amber-400">{growthRate}% rate</span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineGrowth} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorGrowth)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Pending Payments */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-red-500 to-rose-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-red-100 bg-red-50 dark:border-red-950/30 dark:bg-red-950/30 shrink-0">
                  <CreditCard className="h-4 w-4 text-red-500" />
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Pending Payments</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {formatCurrency(pendingPayments)}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className="text-red-600 dark:text-red-400">{pendingPercent}% of sales</span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklinePending} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPending" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorPending)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Total Customers */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all relative text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-teal-500 to-cyan-500" />
          <CardContent className="p-4 pb-0 flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center border border-teal-100 bg-teal-50 dark:border-teal-950/30 dark:bg-teal-950/30 shrink-0">
                  <Users className="h-4 w-4 text-teal-500" />
                </div>
                <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Total Customers</span>
              </div>
              <div className="text-xl font-bold text-slate-900 dark:text-white mt-2">
                {totalCustomers.toLocaleString()}
              </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-[11px] font-semibold">
              <span className="text-teal-600 dark:text-teal-400">+{newCustomersInPeriod} new</span>
              <span className="text-slate-400 dark:text-slate-500 text-[10px] font-semibold">vs last month</span>
            </div>
            <div className="-mx-4 mt-2 h-12 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparklineCustomers} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCustomers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#14b8a6" strokeWidth={2} fillOpacity={1} fill="url(#colorCustomers)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Revenue Trend Area Chart */}
        <Card className="lg:col-span-5 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xs">
          <CardHeader className="pb-2 flex flex-row items-center justify-between text-left">
            <div>
              <CardTitle className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">Revenue Trend</CardTitle>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
              <span className="h-2.5 w-2.5 rounded-full bg-[#880808]" /> REVENUE ({displayCurrency})
            </div>
          </CardHeader>
          <CardContent className="h-[280px] pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrendData}>
                <defs>
                  <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#880808" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#880808" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-slate-100 dark:stroke-slate-850" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(val) => val === 0 ? '0' : `${val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} 
                />
                <Tooltip 
                  formatter={(val: any) => [formatCurrency(Number(val)), 'Revenue']}
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px', fontSize: '11px' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#880808" strokeWidth={3} fillOpacity={1} fill="url(#colorTrend)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Business Contribution Donut Chart */}
        <Card className="lg:col-span-4 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xs">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">Business Contribution</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col justify-between h-[280px] pb-4">
            <div className="relative h-[160px] flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={businessContributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {businessContributionData.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {/* Center total label */}
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-md font-black text-slate-850 dark:text-white leading-none">{formatCurrency(bizTotalRevenue)}</span>
                <span className="text-[10px] font-bold text-slate-400 mt-1">Total</span>
              </div>
            </div>
            
            {/* Custom Legend */}
            <div className="grid grid-cols-3 gap-x-2 gap-y-2 text-xs font-semibold px-2 text-left">
              {businessContributionData.map((item: any) => (
                <div key={item.name} className="flex flex-col items-center p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 text-[10px]">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </div>
                  <span className="text-slate-800 dark:text-slate-200 font-bold text-xs mt-0.5">{item.value}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Monthly Growth Forecast Card */}
        <Card className="lg:col-span-3 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-955 shadow-xs overflow-hidden">
          <CardHeader className="pb-2 flex flex-row items-center justify-between text-left">
            <CardTitle className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">Monthly Growth Forecast</CardTitle>
            <select
              value={forecastMonths}
              onChange={(e) => setForecastMonths(Number(e.target.value))}
              className="h-[28px] text-[10px] font-bold px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
            >
              {[1,2,3,4,5,6,7,8,9,10,11,12].map(n => (
                <option key={n} value={n}>{n} {n === 1 ? 'Month' : 'Months'}</option>
              ))}
            </select>
          </CardHeader>
          <CardContent className="h-[280px] p-0 flex flex-col justify-between text-left">
            <div className="px-5 pt-3 space-y-2">
              {/* Big number */}
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#880808]">{forecastPercentage}%</span>
                <span className="text-[10px] font-semibold text-slate-400">
                  avg over {forecastMonthsCount || forecastMonths} mo.
                </span>
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 leading-normal">
                {forecastIsStale && <span className="text-amber-500 font-bold mr-1">[Stale]</span>}
                {forecastNote
                  ? forecastNote
                  : `Revenue predicted to grow by ${forecastPercentage}% on average.`}
              </div>

              {/* Per-month breakdown list */}
              {monthlyForecasts.length > 0 && (
                <div className="mt-1 space-y-1 max-h-[110px] overflow-y-auto pr-1">
                  {monthlyForecasts.map((mf, i) => (
                    <div
                      key={mf.forecast_month || i}
                      className="flex items-center justify-between py-0.5 border-b border-slate-100 dark:border-slate-800/60 last:border-0"
                    >
                      <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                        {mf.forecast_month}
                      </span>
                      <div className="flex items-center gap-2">
                        {mf.growth_percent !== null && mf.growth_percent !== undefined && (
                          <span className={`text-[10px] font-bold ${
                            mf.growth_percent >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}>
                            {mf.growth_percent >= 0 ? '+' : ''}{mf.growth_percent}%
                          </span>
                        )}
                        <span className="text-[10px] font-bold text-slate-800 dark:text-slate-200">
                          {formatCurrency(mf.predicted_revenue)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Wave sparkline at the bottom */}
            <div className="h-20 overflow-hidden relative mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={sparklineGrowth}
                  margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorGrowthCard" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#880808" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#880808" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="val"
                    stroke="#880808"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorGrowthCard)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Top 3 Leaderboards Grid (Products, Clients, Sales Executives) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* TOP PRODUCTS */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between h-full text-left">
          <div>
            <CardHeader className="p-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between h-[54px]">
              <div>
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                  Top Selling Products
                </CardTitle>
                <CardDescription className="text-[10px] text-slate-400 mt-0.5">Ranked by revenue contribution</CardDescription>
              </div>
              <div className="h-7 w-7 rounded-lg flex items-center justify-center border border-amber-100 bg-amber-50 dark:border-amber-950/30 dark:bg-amber-950/30 shrink-0">
                <Award className="h-3.5 w-3.5 text-amber-500" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {topProducts.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">No products data available</div>
              ) : (
                <Table>
                  <TableBody>
                    {topProducts.map((prod: any, idx: number) => (
                      <TableRow key={prod.product_id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/60 h-[48px]">
                        <TableCell className="pl-3.5 py-1.5 w-7 font-bold text-xs text-slate-700 dark:text-slate-300">
                          #{idx + 1}
                        </TableCell>
                        <TableCell className="py-1.5 px-2 text-left">
                          <div className="font-semibold text-xs text-slate-900 dark:text-white truncate max-w-[210px]" title={prod.product || prod.name}>
                            {prod.product || prod.name || `Product #${prod.product_id}`}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono leading-none mt-0.5">
                            {prod.code || prod.sku || (prod.product_id ? `PROD-${prod.product_id}` : `PROD-${String(idx + 1).padStart(3, '0')}`)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-3.5 py-1.5 font-bold text-xs text-amber-600 dark:text-amber-400">
                          {formatCurrency(Number(prod.revenue || 0))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </div>
        </Card>

        {/* TOP DEBTORS / CLIENTS */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between h-full text-left">
          <div>
            <CardHeader className="p-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between h-[54px]">
              <div>
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                  Major Customer Accounts
                </CardTitle>
                <CardDescription className="text-[10px] text-slate-400 mt-0.5">Overdue outstanding balances</CardDescription>
              </div>
              <div className="h-7 w-7 rounded-lg flex items-center justify-center border border-rose-100 bg-rose-50 dark:border-rose-950/30 dark:bg-rose-950/30 shrink-0">
                <Building className="h-3.5 w-3.5 text-rose-500" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {majorCustomers.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">No outstanding customer accounts</div>
              ) : (
                <Table>
                  <TableBody>
                    {majorCustomers.map((cust: any, idx: number) => (
                      <TableRow key={cust.customer || cust.customer_id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/60 h-[40px]">
                        <TableCell className="pl-3.5 py-1.5 w-7 font-bold text-xs text-slate-700 dark:text-slate-300">
                          #{idx + 1}
                        </TableCell>
                        <TableCell className="py-1.5 px-2 text-left">
                          <div className="font-semibold text-xs text-slate-900 dark:text-white truncate max-w-[210px]" title={cust.customer || cust.name}>
                            {cust.customer || cust.name || `Customer #${cust.customer_id}`}
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-3.5 py-1.5 font-bold text-xs text-rose-600 dark:text-rose-400">
                          {formatCurrency(Number(cust.outstanding ?? cust.balance ?? 0))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </div>
        </Card>

        {/* TOP SALES EXECUTIVES */}
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between h-full text-left">
          <div>
            <CardHeader className="p-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between h-[54px]">
              <div>
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                  Top Sales Executives
                </CardTitle>
                <CardDescription className="text-[10px] text-slate-400 mt-0.5">Ranked by revenue generation</CardDescription>
              </div>
              <div className="h-7 w-7 rounded-lg flex items-center justify-center border border-emerald-100 bg-emerald-50 dark:border-emerald-950/30 dark:bg-emerald-950/30 shrink-0">
                <User className="h-3.5 w-3.5 text-emerald-500" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {topSalesExecs.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">No sales executives data available</div>
              ) : (
                <Table>
                  <TableBody>
                    {topSalesExecs.map((emp: any, idx: number) => (
                      <TableRow key={emp.user_id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/60 h-[40px]">
                        <TableCell className="pl-3.5 py-1.5 w-7 font-bold text-xs text-slate-700 dark:text-slate-300">
                          #{idx + 1}
                        </TableCell>
                        <TableCell className="py-1.5 px-2 text-left">
                          <div className="font-semibold text-xs text-slate-900 dark:text-white truncate max-w-[210px]" title={emp.name}>
                            {emp.name || `User #${emp.user_id}`}
                          </div>
                        </TableCell>
                        <TableCell className="text-right pr-3.5 py-1.5 font-bold text-xs text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(Number(emp.revenue || 0))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </div>
        </Card>
      </div>
    </div>
  );
}
