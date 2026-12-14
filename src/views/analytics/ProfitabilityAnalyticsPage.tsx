import React, { useState, useEffect, useMemo } from 'react';
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  DollarSign,
  TrendingUp, 
  RefreshCw, 
  RotateCcw,
  Award,
  Layers,
  User,
  ShoppingBag,
  Filter,
  Calendar,
  Home,
  ChevronRight,
  ChevronLeft,
  Percent,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const DEFAULT_EUR_TO_INR = 90;

const EMPTY_PROFITABILITY_DASHBOARD = {
  cards: {
    gross_profit: { value: 0 },
    net_profit: { value: 0 },
    gross_profit_margin: { formatted: '0%' },
    cost_of_goods_sold: { value: 0 }
  },
  margin_progression_vs_revenue: { trend: [] },
  net_profit_contribution_by_channel: { channels: [] },
  margin_breakdown_matrices: {
    product_wise: [],
    category_wise: [],
    customer_wise: [],
    salesman_wise: []
  }
};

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

export default function ProfitabilityAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(EMPTY_PROFITABILITY_DASHBOARD);
  const [error, setError] = useState<string | null>(null);

  // Filters State
  const initialDates = getInitialDates();
  const [datePeriod, setDatePeriod] = useState('this_year');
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
  
  // Breakdown Tab State
  const [activeBreakdown, setActiveBreakdown] = useState<'product' | 'category' | 'customer' | 'salesman'>('product');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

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

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing profitability analytics...', { id: 'profit-reload' });
    }
    try {
      const response = await apiClient.get<any>('/api/ml/ProfitabilityAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = response?.data || response;
      if (data) {
        setDashboardData(data);
      }
      if (isManualReload) {
        toast.success('Profitability analytics refreshed successfully', { id: 'profit-reload' });
      }
    } catch (e) {
      console.error('Error fetching ProfitabilityAnalyticsAPIView:', e);
      const errMsg = (e as Error).message || 'Failed to load profitability analytics from API.';
      setError(errMsg);
      if (isManualReload) {
        toast.error(errMsg, { id: 'profit-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  // Reset page number on tab or filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeBreakdown, startDate, endDate, bizType]);

  const handleResetFilters = () => {
    const { start, end } = getInitialDates();
    setBizType(defaultChannel);
    setDatePeriod('this_year');
    setStartDate(start);
    setEndDate(end);
  };

  // Parse API Data
  const cards = dashboardData?.cards || {};
  const marginProgression = dashboardData?.margin_progression_vs_revenue?.trend || [];
  const channelContribution = dashboardData?.net_profit_contribution_by_channel?.channels || [];
  const breakdownMatrices = dashboardData?.margin_breakdown_matrices || {};

  const convertedMarginProgression = useMemo(() => {
    return marginProgression.map((item: any) => ({
      ...item,
      revenue: displayCurrency === 'INR' ? (item.revenue * eurToInrRate) : item.revenue,
      gross_profit: displayCurrency === 'INR' ? (item.gross_profit * eurToInrRate) : item.gross_profit,
      net_profit: displayCurrency === 'INR' ? (item.net_profit * eurToInrRate) : item.net_profit
    }));
  }, [marginProgression, displayCurrency, eurToInrRate]);

  const convertedChannelContribution = useMemo(() => {
    return channelContribution.map((item: any) => ({
      ...item,
      revenue: displayCurrency === 'INR' ? (item.revenue * eurToInrRate) : item.revenue,
      gross_profit: displayCurrency === 'INR' ? (item.gross_profit * eurToInrRate) : item.gross_profit,
      net_profit: displayCurrency === 'INR' ? (item.net_profit * eurToInrRate) : item.net_profit
    }));
  }, [channelContribution, displayCurrency, eurToInrRate]);

  const productWise = breakdownMatrices.product_wise || [];
  const categoryWise = breakdownMatrices.category_wise || [];
  const customerWise = breakdownMatrices.customer_wise || [];
  const salesmanWise = breakdownMatrices.salesman_wise || [];

  // Active matrix calculation for pagination
  const getActiveDataset = () => {
    switch (activeBreakdown) {
      case 'product': return productWise;
      case 'category': return categoryWise;
      case 'customer': return customerWise;
      case 'salesman': return salesmanWise;
      default: return [];
    }
  };

  const currentDataset = getActiveDataset();
  const totalRows = currentDataset.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalRows);
  const paginatedRows = currentDataset.slice(startIndex, endIndex);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none text-left">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Profitability Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-left flex items-center gap-2">
            <DollarSign className="h-8 w-8 text-rose-500" />
            Profitability Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-left text-sm">
            Live overview of gross &amp; net profit contributions, channel margins, and cost structures across business lines.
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

      {/* Top Dynamic Filters Panel */}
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
            <DollarSign className="h-5 w-5 text-rose-500 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Failed to load profitability analytics data</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dynamic KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Gross Profit */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-green-500" />
          <CardContent className="p-4 pt-6 space-y-2 text-left">
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>Gross Profit</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 dark:text-white">
              {formatCurrency(cards.gross_profit?.value ?? cards.gross_profit?.formatted)}
            </div>
            <div className="text-[10px] text-emerald-500 font-bold">
              {cards.gross_profit?.subtitle || 'After Cost of Goods Sold deduction'}
            </div>
          </CardContent>
        </Card>

        {/* Net Profit */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-rose-500 to-pink-500" />
          <CardContent className="p-4 pt-6 space-y-2 text-left">
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>Net Profit</span>
              <DollarSign className="h-4 w-4 text-rose-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 dark:text-white">
              {formatCurrency(cards.net_profit?.value ?? cards.net_profit?.formatted)}
            </div>
            <div className="text-[10px] text-rose-500 font-bold">
              {cards.net_profit?.subtitle || 'Clear of operational overheads'}
            </div>
          </CardContent>
        </Card>

        {/* Gross Profit Margin */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-purple-500 to-pink-500" />
          <CardContent className="p-4 pt-6 space-y-2 text-left">
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>Gross Profit Margin</span>
              <Percent className="h-4 w-4 text-purple-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 dark:text-white">
              {cards.gross_profit_margin?.formatted || `${cards.gross_profit_margin?.value || 0}%`}
            </div>
            <div className="text-[10px] text-purple-500 font-bold">
              Net profit margin
            </div>
          </CardContent>
        </Card>

        {/* Cost of Goods Sold */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-orange-500" />
          <CardContent className="p-4 pt-6 space-y-2 text-left">
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              <span>Cost of Goods Sold</span>
              <ShoppingBag className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 dark:text-white">
              {formatCurrency(cards.cost_of_goods_sold?.value ?? cards.cost_of_goods_sold?.formatted)}
            </div>
            <div className="text-[10px] text-amber-500 font-bold">
              {cards.cost_of_goods_sold?.subtitle || 'Procurement & material expenditure'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Margin Progression vs Revenue */}
        <Card className="border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">
              {dashboardData?.margin_progression_vs_revenue?.title || 'Margin progression vs Revenue'}
            </CardTitle>
            <CardDescription>
              {dashboardData?.margin_progression_vs_revenue?.subtitle || 'Visualizing revenue levels alongside gross profit margin fluctuations'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={convertedMarginProgression}>
                <defs>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} fontStyle="bold" />
                <YAxis yAxisId="left" stroke="#3b82f6" fontSize={10} fontStyle="bold" tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={10} fontStyle="bold" tickFormatter={(val) => `${val}%`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px' }}
                  formatter={(value: any, name: string) => {
                    if (name === 'Gross Margin %') return [`${value}%`, name];
                    return [formatCurrency(value), name];
                  }}
                />
                <Legend />
                <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue" stroke="#3b82f6" fill="transparent" strokeWidth={2.5} />
                <Area yAxisId="left" type="monotone" dataKey="gross_profit" name="Gross Profit" stroke="#10b981" fillOpacity={1} fill="url(#profitGrad)" strokeWidth={2.5} />
                <Line yAxisId="right" type="monotone" dataKey="gross_profit_margin_percent" name="Gross Margin %" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Net Profit Contribution by Channel */}
        <Card className="border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">
              {dashboardData?.net_profit_contribution_by_channel?.title || 'Net Profit Contribution by Channel'}
            </CardTitle>
            <CardDescription>
              {dashboardData?.net_profit_contribution_by_channel?.subtitle || 'Business channels ranked by operational profitability margins and revenue contribution'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={convertedChannelContribution}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" />
                <XAxis dataKey="channel_name" stroke="#94a3b8" fontSize={10} fontStyle="bold" />
                <YAxis stroke="#94a3b8" fontSize={10} fontStyle="bold" tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px' }}
                  formatter={(val: any, name: string) => [formatCurrency(val), name]}
                />
                <Legend />
                <Bar dataKey="revenue" name="Sales Revenue" fill="#3b82f6" opacity={0.9} radius={[4, 4, 0, 0]} />
                <Bar dataKey="gross_profit" name="Gross Profit" fill="#10b981" opacity={0.9} radius={[4, 4, 0, 0]} />
                <Bar dataKey="net_profit" name="Net Profit" fill="#8b5cf6" opacity={0.9} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Breakdown Tables */}
      <Card className="border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
        <CardHeader className="text-left">
          <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-white">
            {breakdownMatrices.title || 'Margin Breakdown Matrices'}
          </CardTitle>
          <CardDescription>
            {breakdownMatrices.subtitle || 'Select a sub-level dimensional breakdown tracker to inspect profit contributions.'}
          </CardDescription>
          <div className="flex flex-wrap gap-2 pt-2 border-b border-slate-150 dark:border-slate-800">
            <button 
              onClick={() => setActiveBreakdown('product')}
              className={`pb-2 px-3 text-xs uppercase tracking-wider font-bold transition-all border-b-2 flex items-center gap-1.5 ${activeBreakdown === 'product' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
            >
              <ShoppingBag className="h-3.5 w-3.5" /> Product Wise
            </button>
            <button 
              onClick={() => setActiveBreakdown('category')}
              className={`pb-2 px-3 text-xs uppercase tracking-wider font-bold transition-all border-b-2 flex items-center gap-1.5 ${activeBreakdown === 'category' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
            >
              <Layers className="h-3.5 w-3.5" /> Category Wise
            </button>
            <button 
              onClick={() => setActiveBreakdown('customer')}
              className={`pb-2 px-3 text-xs uppercase tracking-wider font-bold transition-all border-b-2 flex items-center gap-1.5 ${activeBreakdown === 'customer' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
            >
              <User className="h-3.5 w-3.5" /> Customer Wise
            </button>
            <button 
              onClick={() => setActiveBreakdown('salesman')}
              className={`pb-2 px-3 text-xs uppercase tracking-wider font-bold transition-all border-b-2 flex items-center gap-1.5 ${activeBreakdown === 'salesman' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
            >
              <Award className="h-3.5 w-3.5" /> Salesman Wise
            </button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          
          {/* PRODUCT BREAKDOWN */}
          {activeBreakdown === 'product' && (
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800">
                <TableRow>
                  <TableHead className="pl-6 font-bold text-[10px] uppercase text-slate-400 w-[130px]">Product SKU</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase text-slate-400 min-w-[180px]">Product Name</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase text-slate-400">Category</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[140px]">Sales Revenue</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[140px]">Direct Cost</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[140px]">Gross Profit</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[140px]">Net Profit</TableHead>
                  <TableHead className="pr-6 text-center font-bold text-[10px] uppercase text-slate-400 w-[110px]">Margin %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-6 text-xs text-slate-500 font-semibold">
                      No product metrics found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((p: any, idx: number) => {
                    const sku = p.product_sku || p.sku || p.product_code || (p.product_sku_name && p.product_sku_name.includes(' - ') ? p.product_sku_name.split(' - ')[0] : `SKU-${p.product_id || (idx + 101)}`);
                    const name = p.product_name || p.name || (p.product_sku_name && p.product_sku_name.includes(' - ') ? p.product_sku_name.split(' - ').slice(1).join(' - ') : p.product_sku_name || `Product #${p.product_id || (idx + 1)}`);

                    return (
                      <TableRow key={p.product_id || idx}>
                        <TableCell className="pl-6 font-mono text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {sku}
                        </TableCell>
                        <TableCell className="font-bold text-slate-900 dark:text-white text-left text-xs whitespace-nowrap">
                          {name}
                        </TableCell>
                        <TableCell className="font-medium text-xs text-slate-500 text-left whitespace-nowrap">
                          {p.category_name || 'General'}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatCurrency(p.sales_revenue ?? p.formatted_sales_revenue)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-500 whitespace-nowrap">
                          {formatCurrency(p.direct_cost ?? p.formatted_direct_cost)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-emerald-600 font-bold whitespace-nowrap">
                          {formatCurrency(p.margin_amount ?? p.formatted_margin_amount)}
                        </TableCell>
                        <TableCell className="text-right text-xs text-rose-500 font-bold whitespace-nowrap">
                          {formatCurrency(p.net_profit ?? p.formatted_net_profit)}
                        </TableCell>
                        <TableCell className="pr-6 text-center whitespace-nowrap">
                          <Badge className="bg-emerald-500/10 text-emerald-500 border-none font-bold text-[9px]">
                            {p.margin_percent !== undefined ? `${p.margin_percent}%` : '0%'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}

          {/* CATEGORY BREAKDOWN */}
          {activeBreakdown === 'category' && (
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800">
                <TableRow>
                  <TableHead className="pl-6 font-bold text-[10px] uppercase text-slate-400">Category Name</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Category Sales</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Estimated Cost</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Net Profit</TableHead>
                  <TableHead className="text-center font-bold text-[10px] uppercase text-slate-400 w-[140px]">Profit Share %</TableHead>
                  <TableHead className="pr-6 text-center font-bold text-[10px] uppercase text-slate-400 w-[140px]">Net Margin %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500 font-semibold">
                      No category metrics found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((cat: any, idx: number) => (
                    <TableRow key={cat.category_id || idx}>
                      <TableCell className="pl-6 font-bold text-slate-900 dark:text-white text-left text-xs">
                        {cat.category_name}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(cat.category_sales ?? cat.formatted_category_sales)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-500">
                        {formatCurrency(cat.estimated_cost ?? cat.formatted_estimated_cost)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-emerald-600 font-bold">
                        {formatCurrency(cat.net_profit ?? cat.formatted_net_profit)}
                      </TableCell>
                      <TableCell className="text-center text-xs font-bold text-purple-600">
                        {cat.profit_share_percent !== undefined ? `${cat.profit_share_percent}%` : '0%'}
                      </TableCell>
                      <TableCell className="pr-6 text-center">
                        <Badge className="bg-rose-500/10 text-rose-500 border-none font-bold text-[9px]">
                          {cat.net_profit_margin_percent !== undefined ? `${cat.net_profit_margin_percent}%` : '0%'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {/* CUSTOMER BREAKDOWN */}
          {activeBreakdown === 'customer' && (
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800">
                <TableRow>
                  <TableHead className="pl-6 font-bold text-[10px] uppercase text-slate-400">Customer Account</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Billing Turnover</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Estimated Outlay</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Net Return</TableHead>
                  <TableHead className="pr-6 text-center font-bold text-[10px] uppercase text-slate-400 w-[150px]">Margin Profile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-xs text-slate-500 font-semibold">
                      No customer metrics found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((cust: any, idx: number) => (
                    <TableRow key={cust.customer_id || idx}>
                      <TableCell className="pl-6 font-semibold text-slate-900 dark:text-white text-left text-xs">
                        {cust.customer_name}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(cust.billing_turnover ?? cust.formatted_billing_turnover)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-slate-500">
                        {formatCurrency(cust.estimated_outlay ?? cust.formatted_estimated_outlay)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-emerald-600 font-bold">
                        {formatCurrency(cust.net_return ?? cust.formatted_net_return)}
                      </TableCell>
                      <TableCell className="pr-6 text-center">
                        <Badge 
                          className={
                            cust.margin_profile === 'Platinum' || cust.margin_profile === 'High Margin' 
                              ? 'bg-emerald-500/10 text-emerald-500 border-none font-bold text-[9px]' 
                              : cust.margin_profile === 'Gold' || cust.margin_profile === 'Medium Margin'
                              ? 'bg-amber-500/10 text-amber-500 border-none font-bold text-[9px]'
                              : 'bg-rose-500/10 text-rose-500 border-none font-bold text-[9px]'
                          }
                        >
                          {cust.margin_profile || 'Silver'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {/* SALESMAN BREAKDOWN */}
          {activeBreakdown === 'salesman' && (
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800">
                <TableRow>
                  <TableHead className="pl-6 font-bold text-[10px] uppercase text-slate-400">Sales Executive</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Sales Closed</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Collection Total</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase text-slate-400 w-[180px]">Performance Contribution</TableHead>
                  <TableHead className="pr-6 text-center font-bold text-[10px] uppercase text-slate-400 w-[150px]">KPI Target Achieved %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-xs text-slate-500 font-semibold">
                      No salesperson metrics found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((emp: any, idx: number) => (
                    <TableRow key={emp.salesman_id || idx}>
                      <TableCell className="pl-6 font-bold text-slate-900 dark:text-white text-left text-xs">
                        {emp.sales_executive}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-rose-500 text-xs">
                        {formatCurrency(emp.sales_closed ?? emp.formatted_sales_closed)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600 font-bold text-xs">
                        {formatCurrency(emp.collection_total ?? emp.formatted_collection_total)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-bold text-slate-700 dark:text-slate-300">
                        {formatCurrency(emp.performance_contribution ?? emp.formatted_performance_contribution)}
                      </TableCell>
                      <TableCell className="pr-6 text-center">
                        <Badge className="bg-rose-500/10 text-rose-500 border-none font-bold text-[9px]">
                          {emp.kpi_score !== undefined && emp.kpi_score !== null ? `${emp.kpi_score}%` : 'N/A'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}

          {/* Table Pagination Controls */}
          <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs select-none">
            <div className="flex items-center gap-2 text-slate-500 font-medium">
              <span>Showing <span className="font-bold text-slate-900 dark:text-white">{totalRows === 0 ? 0 : startIndex + 1}</span> to <span className="font-bold text-slate-900 dark:text-white">{endIndex}</span> of <span className="font-bold text-slate-900 dark:text-white">{totalRows}</span> entries</span>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Rows per page:</span>
                <select 
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded px-2 py-1 font-semibold focus:outline-none"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="h-8 px-2.5 text-xs gap-1 border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </Button>
                
                <span className="px-3 py-1 font-bold text-slate-700 dark:text-slate-300">
                  {currentPage} / {totalPages}
                </span>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages || totalRows === 0}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="h-8 px-2.5 text-xs gap-1 border-slate-200 dark:border-slate-800 disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
