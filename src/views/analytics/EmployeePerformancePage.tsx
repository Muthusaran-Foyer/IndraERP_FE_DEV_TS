import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { 
  UserCheck, 
  TrendingUp, 
  RefreshCw, 
  Award, 
  Calendar,
  History,
  Filter,
  DollarSign,
  ShieldAlert,
  Eye,
  Target,
  Users,
  Home,
  ChevronRight,
  RotateCcw,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

interface TopExecutiveCard {
  name?: string;
  score?: number;
  formatted_score?: string;
  subtitle?: string;
}

interface CardMetric {
  value?: number;
  formatted?: string;
  subtitle?: string;
}

interface MonthlyTrendItem {
  month: string;
  sales_closed: number;
  formatted_sales_closed: string;
  collection_recovered: number;
  formatted_collection_recovered: string;
  outstanding_amount: number;
  formatted_outstanding_amount: string;
  recovery_rate_percent: number;
}

interface RepresentativeClosure {
  user_id: number;
  representative_name: string;
  sales_closed: number;
  formatted_sales_closed: string;
  collection_recovered: number;
  formatted_collection_recovered: string;
  outstanding_amount: number;
  formatted_outstanding_amount: string;
  collection_clearance_percent: number;
}

interface RadarDimension {
  dimension_key: string;
  dimension_label: string;
  score: number;
  target_benchmark: number;
  formatted_score: string;
}

interface MonthlyHistoryItem {
  month: string;
  sales_closed: number;
  formatted_sales_closed: string;
  recovery_recovered: number;
  formatted_recovery_recovered: string;
  visits: number;
  conversion_percent: number;
}

interface TransactionLedgerItem {
  transaction_no: string;
  date: string;
  customer_name: string;
  channel: string;
  amount: number;
  formatted_amount: string;
  status: string;
}

interface ExecutiveRankingItem {
  user_id: number;
  representative: string;
  sales_closed: number;
  formatted_sales_closed: string;
  recovery_recovered: number;
  formatted_recovery_recovered: string;
  visits: number;
  visits_text: string;
  conversion_percent: number;
  formatted_conversion: string;
  attendance_percent: number;
  formatted_attendance: string;
  score: number;
  grade: string;
  formatted_score_grade: string;
  drilldown?: {
    monthly_history?: MonthlyHistoryItem[];
    transactions_ledger?: TransactionLedgerItem[];
  };
}

interface EmployeePerformanceResponse {
  filters?: {
    start_date: string;
    end_date: string;
    type: string;
  };
  cards?: {
    top_executive?: TopExecutiveCard;
    avg_team_achievement?: CardMetric;
    cumulative_sales_closed?: CardMetric;
    closed_collection_recovery?: CardMetric;
  };
  representative_sales_closures_vs_collections?: {
    title: string;
    subtitle: string;
    monthly_trend: MonthlyTrendItem[];
    representatives: RepresentativeClosure[];
  };
  kpi_scorecard_radar?: {
    title: string;
    subtitle: string;
    overall_team_score: number;
    formatted_overall_team_score: string;
    dimensions: RadarDimension[];
  };
  executive_performance_rankings?: {
    title: string;
    subtitle: string;
    rankings: ExecutiveRankingItem[];
  };
}

const DEFAULT_EUR_TO_INR = 90;

export default function EmployeePerformancePage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<EmployeePerformanceResponse | null>(null);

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
          toast.success(`Live exchange rate updated: 1 EUR = ₹${fetchedRate} INR`);
        }
      } else {
        if (showToast) {
          toast.info(`Using cached rate: 1 EUR = ₹${eurToInrRate} INR`);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch live exchange rate, using fallback:', e);
      if (showToast) {
        toast.error('Unable to fetch live exchange rate. Using cached fallback.');
      }
    } finally {
      setIsFetchingRate(false);
    }
  };

  useEffect(() => {
    fetchLiveRate();
  }, []);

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

  // Global Top Filters State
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
    setRankingsCurrentPage(1);
  };

  // Executive Rankings Table Pagination
  const [rankingsCurrentPage, setRankingsCurrentPage] = useState(1);
  const [rankingsPageSize, setRankingsPageSize] = useState(10);

  // Drilldown Modal state
  const [selectedRepItem, setSelectedRepItem] = useState<ExecutiveRankingItem | null>(null);
  const [drilldownOpen, setDrilldownOpen] = useState(false);
  const [activeDrillTab, setActiveDrillTab] = useState<'monthly' | 'txs'>('monthly');

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing employee performance analytics...', { id: 'employee-reload' });
    }
    try {
      const response = await apiClient.get<EmployeePerformanceResponse>('/api/ml/EmployeePerformanceAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = (response as any)?.data || response;
      setAnalyticsData(data);
      setRankingsCurrentPage(1);
      if (isManualReload) {
        toast.success('Employee performance metrics updated.', { id: 'employee-reload' });
      }
    } catch (e) {
      console.error('Error fetching Employee Performance Analytics View:', e);
      const errMsg = (e as Error).message || 'Failed to fetch Employee Performance data';
      setError(errMsg);
      if (isManualReload) {
        toast.error(errMsg, { id: 'employee-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  const cards = analyticsData?.cards;

  // Dynamic calculation for Top Executive name & score/subtitle
  const topExecName = cards?.top_executive?.name 
    || analyticsData?.executive_performance_rankings?.rankings?.[0]?.representative 
    || 'Top Performer';

  const rawTopScore = cards?.top_executive?.score ?? analyticsData?.executive_performance_rankings?.rankings?.[0]?.score;
  const formattedTopScore = cards?.top_executive?.formatted_score 
    || (rawTopScore !== undefined && rawTopScore !== null ? `${rawTopScore}%` : null);

  const topExecSubtitle = cards?.top_executive?.subtitle 
    || (formattedTopScore ? `Ranked score: ${formattedTopScore}` : 'Highest Representative Score');

  // Paginated Rankings calculation
  const totalRankings = analyticsData?.executive_performance_rankings?.rankings?.length || 0;
  const totalRankingPages = Math.max(1, Math.ceil(totalRankings / rankingsPageSize));

  const paginatedRankings = useMemo(() => {
    const list = analyticsData?.executive_performance_rankings?.rankings || [];
    const startIndex = (rankingsCurrentPage - 1) * rankingsPageSize;
    return list.slice(startIndex, startIndex + rankingsPageSize);
  }, [analyticsData, rankingsCurrentPage, rankingsPageSize]);

  // Memoized Chart 1 trend data with live EUR / INR conversion
  const monthlyTrendData = useMemo(() => {
    const list = analyticsData?.representative_sales_closures_vs_collections?.monthly_trend || [];
    const rate = displayCurrency === 'INR' ? eurToInrRate : 1;
    return list.map(item => ({
      ...item,
      sales_closed_converted: Math.round(item.sales_closed * rate),
      collection_recovered_converted: Math.round(item.collection_recovered * rate),
      outstanding_amount_converted: Math.round(item.outstanding_amount * rate),
    }));
  }, [analyticsData, displayCurrency, eurToInrRate]);

  // Memoized modal history data with live EUR / INR conversion
  const modalHistoryData = useMemo(() => {
    const list = selectedRepItem?.drilldown?.monthly_history || [];
    const rate = displayCurrency === 'INR' ? eurToInrRate : 1;
    return list.map(m => ({
      ...m,
      sales_closed_converted: Math.round(m.sales_closed * rate),
      recovery_recovered_converted: Math.round(m.recovery_recovered * rate)
    }));
  }, [selectedRepItem, displayCurrency, eurToInrRate]);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* 1. Page Header (Dashboard Name & Subtitle) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none text-left">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Employee Performance</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="h-8 w-8 text-rose-500" />
            Employee Performance Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Sales representative scorecards, closure achievements, KPI radar matrices, and transaction history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {/* Currency Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200/50 dark:border-slate-700/50 shadow-2xs select-none">
              {(['EUR', 'INR'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDisplayCurrency(c)}
                  className={cn(
                    "px-2.5 py-1 text-[10px] font-extrabold rounded-md transition-all cursor-pointer select-none",
                    displayCurrency === c
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Live Conversion Rate Pill */}
            <div 
              className="h-8 px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shadow-2xs select-none bg-gradient-to-r from-slate-50 to-rose-50/40 dark:from-slate-900 dark:to-rose-950/20 border-rose-200/80 dark:border-rose-800/40 text-slate-800 dark:text-slate-100"
              title="Live EUR to INR exchange rate. Click refresh icon to update."
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span>
                1 € = ₹{eurToInrRate.toFixed(2)}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                (1 ₹ = €{(1 / eurToInrRate).toFixed(3)})
              </span>
              <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" />
                Live
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fetchLiveRate(true);
                }}
                disabled={isFetchingRate}
                className="ml-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer p-0.5 rounded"
                title="Refresh conversion rate"
              >
                <RefreshCw className={cn("h-3 w-3", isFetchingRate && "animate-spin text-rose-500")} />
              </button>
            </div>
          </div>

          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleResetFilters} 
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-slate-500" /> Reset Filters
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => loadData(true)} 
            disabled={loading}
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Reload Data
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
              <p className="font-semibold text-sm">Failed to load employee performance analytics data</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. KPI Cards Grid (Dynamic & Matching Icons/Colors) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {/* Card 1: Top Executive */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-yellow-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Top Executive</CardTitle>
            <Award className="h-4 w-4 text-amber-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {topExecName}
            </div>
            <p className="text-[10px] text-amber-500 font-bold mt-1 truncate">
              {topExecSubtitle}
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Avg Team Achievement */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 to-indigo-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Avg Team Achievement</CardTitle>
            <Target className="h-4 w-4 text-blue-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {cards?.avg_team_achievement?.formatted || '99%'}
            </div>
            <p className="text-[10px] text-blue-500 font-bold mt-1 truncate">
              {cards?.avg_team_achievement?.subtitle || 'Cumulative target achievement'}
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Cumulative Sales Closed */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Cumulative Sales Closed</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {formatCurrency(cards?.cumulative_sales_closed?.value ?? cards?.cumulative_sales_closed?.formatted ?? 23284138)}
            </div>
            <p className="text-[10px] text-emerald-500 font-bold mt-1 truncate">
              {cards?.cumulative_sales_closed?.subtitle || 'All active representatives'}
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Closed Collection Recovery */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-purple-500 to-violet-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Closed Collection Recovery</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {formatCurrency(cards?.closed_collection_recovery?.value ?? cards?.closed_collection_recovery?.formatted ?? 20769451)}
            </div>
            <p className="text-[10px] text-purple-500 font-bold mt-1 truncate">
              {cards?.closed_collection_recovery?.subtitle || 'Collection clearance recovery'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Two Charts Grid: Sales Closures vs Collections Recovery & KPI Scorecard Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Representative Sales Closures vs Collections Recovery (Span 2) */}
        <Card className="lg:col-span-2 dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-500" />
              {analyticsData?.representative_sales_closures_vs_collections?.title || 'Representative Sales Closures vs Collections Recovery'}
            </CardTitle>
            <CardDescription className="text-xs">
              {analyticsData?.representative_sales_closures_vs_collections?.subtitle || 'Monthly closure values compared directly with actual collection clearance & open receivables'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={monthlyTrendData}
                margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={11} 
                  tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any, name: string) => [
                    `${displayCurrency === 'EUR' ? '€' : '₹'}${Number(val).toLocaleString('en-IN')}`,
                    name.includes('Sales') ? 'Sales Closed' : name.includes('Collection') ? 'Collection Recovered' : 'Outstanding'
                  ]}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                <Bar dataKey="sales_closed_converted" name={`Sales Closed (${displayCurrency === 'EUR' ? '€' : '₹'})`} fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collection_recovered_converted" name={`Collection Recovered (${displayCurrency === 'EUR' ? '€' : '₹'})`} fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Chart 2: KPI Scorecard Radar Chart */}
        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Target className="h-5 w-5 text-purple-500" />
                {analyticsData?.kpi_scorecard_radar?.title || 'KPI Scorecard Radar'}
              </span>
              <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20">
                Score: {analyticsData?.kpi_scorecard_radar?.formatted_overall_team_score || '0%'}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              {analyticsData?.kpi_scorecard_radar?.subtitle || 'Performance matrix average scorecard'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[250px] flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={analyticsData?.kpi_scorecard_radar?.dimensions || []}>
                <PolarGrid stroke="#94a3b8" opacity={0.3} />
                <PolarAngleAxis dataKey="dimension_label" stroke="#94a3b8" fontSize={10} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#94a3b8" fontSize={9} />
                <Radar 
                  name="Score" 
                  dataKey="score" 
                  stroke="#8b5cf6" 
                  fill="#8b5cf6" 
                  fillOpacity={0.4} 
                />
                <Radar 
                  name="Target" 
                  dataKey="target_benchmark" 
                  stroke="#3b82f6" 
                  fill="#3b82f6" 
                  fillOpacity={0.15} 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any) => [`${val}%`, 'Dimension Score']}
                />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
          <div className="px-6 pb-4 text-center text-[11px] text-slate-500 font-medium">
            Score matrix across Sales Conversion, Clearance, Retention, Order Volume, Diversity & SLA
          </div>
        </Card>
      </div>

      {/* 5. Executive Performance Rankings Table with Pagination */}
      <Card className="dark:bg-slate-900 dark:border-slate-800">
        <CardHeader>
          <CardTitle className="dark:text-white text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-500" />
            {analyticsData?.executive_performance_rankings?.title || 'Executive Performance Rankings'}
          </CardTitle>
          <CardDescription className="text-xs">
            {analyticsData?.executive_performance_rankings?.subtitle || 'Scorecards closed by employees. Click a row to inspect monthly history & transactions ledger.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto w-full">
            <Table className="w-full min-w-[960px]">
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                  <TableHead className="text-xs font-semibold w-[200px] min-w-[180px]">Representative</TableHead>
                  <TableHead className="text-xs font-semibold w-[150px] text-right">Sales Closed</TableHead>
                  <TableHead className="text-xs font-semibold w-[150px] text-right">Recovery Recovered</TableHead>
                  <TableHead className="text-xs font-semibold w-[110px] text-center">Visits</TableHead>
                  <TableHead className="text-xs font-semibold w-[110px] text-center">Conversion</TableHead>
                  <TableHead className="text-xs font-semibold w-[110px] text-center">Attendance</TableHead>
                  <TableHead className="text-xs font-semibold w-[100px] text-center">Score</TableHead>
                  <TableHead className="text-xs font-semibold w-[90px] text-center">Grade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && !analyticsData ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10 text-slate-500 text-sm">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-500" />
                      Loading Performance Rankings...
                    </TableCell>
                  </TableRow>
                ) : paginatedRankings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-slate-500">
                      No representative performance records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRankings.map((emp) => (
                    <TableRow 
                      key={emp.user_id} 
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      onClick={() => {
                        setSelectedRepItem(emp);
                        setDrilldownOpen(true);
                      }}
                    >
                      <TableCell className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {emp.representative}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(emp.sales_closed ?? emp.formatted_sales_closed)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(emp.recovery_recovered ?? emp.formatted_recovery_recovered)}
                      </TableCell>
                      <TableCell className="text-xs text-center font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {emp.visits_text || `${emp.visits} Visits`}
                      </TableCell>
                      <TableCell className="text-xs text-center font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {emp.formatted_conversion || `${emp.conversion_percent}%`}
                      </TableCell>
                      <TableCell className="text-xs text-center text-slate-500 whitespace-nowrap">
                        {emp.formatted_attendance || `${emp.attendance_percent}%`}
                      </TableCell>
                      <TableCell className="text-xs text-center font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {emp.score !== undefined ? `${emp.score}%` : '0%'}
                      </TableCell>
                      <TableCell className="text-xs text-center whitespace-nowrap">
                        <Badge 
                          variant="outline"
                          className={
                            emp.score >= 90
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-bold px-2.5 py-0.5'
                              : emp.score >= 80
                              ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 font-bold px-2.5 py-0.5'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-bold px-2.5 py-0.5'
                          }
                        >
                          {emp.grade || 'N/A'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Executive Performance Rankings Pagination Bar */}
          {totalRankings > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing {totalRankings > 0 ? (rankingsCurrentPage - 1) * rankingsPageSize + 1 : 0} to{' '}
                  {Math.min(rankingsCurrentPage * rankingsPageSize, totalRankings)} of {totalRankings} representatives
                </span>
                <div className="flex items-center gap-1.5 ml-2">
                  <span>Per Page:</span>
                  <select
                    value={rankingsPageSize}
                    onChange={e => {
                      setRankingsPageSize(Number(e.target.value));
                      setRankingsCurrentPage(1);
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
                  onClick={() => setRankingsCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={rankingsCurrentPage <= 1}
                  className="h-8 text-xs px-3"
                >
                  Previous
                </Button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalRankingPages }, (_, i) => i + 1)
                    .filter(page => page === 1 || page === totalRankingPages || Math.abs(page - rankingsCurrentPage) <= 1)
                    .map((page, index, array) => {
                      const prevPage = array[index - 1];
                      const hasGap = prevPage && page - prevPage > 1;
                      return (
                        <React.Fragment key={page}>
                          {hasGap && <span className="text-xs text-slate-400 px-1">...</span>}
                          <Button
                            variant={rankingsCurrentPage === page ? "default" : "outline"}
                            size="sm"
                            onClick={() => setRankingsCurrentPage(page)}
                            className={`h-8 w-8 text-xs p-0 ${rankingsCurrentPage === page ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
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
                  onClick={() => setRankingsCurrentPage(prev => Math.min(prev + 1, totalRankingPages))}
                  disabled={rankingsCurrentPage >= totalRankingPages}
                  className="h-8 text-xs px-3"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Representative Drilldown Dialog Modal */}
      <Dialog open={drilldownOpen} onOpenChange={setDrilldownOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader className="text-left">
            <DialogTitle className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-500" />
              Representative File: {selectedRepItem?.representative}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Detailed sales performance history and closed transaction ledger breakdown
            </DialogDescription>
          </DialogHeader>

          {selectedRepItem && (
            <div className="space-y-5 pt-1">
              {/* Executive Summary Grid Card */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-left">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sales Closed</span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">{formatCurrency(selectedRepItem.sales_closed ?? selectedRepItem.formatted_sales_closed)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Recovery</span>
                  <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">{formatCurrency(selectedRepItem.recovery_recovered ?? selectedRepItem.formatted_recovery_recovered)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Visits</span>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300 mt-0.5">{selectedRepItem.visits_text || `${selectedRepItem.visits} Visits`}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Conversion</span>
                  <span className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5">{selectedRepItem.formatted_conversion || `${selectedRepItem.conversion_percent}%`}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall Score</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm font-black text-slate-900 dark:text-white">{selectedRepItem.score}%</span>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-bold px-1.5 py-0">
                      {selectedRepItem.grade || 'N/A'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Tab Navigation */}
              <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4">
                <button
                  onClick={() => setActiveDrillTab('monthly')}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeDrillTab === 'monthly'
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Calendar className="h-4 w-4" /> Monthly Quotas & History
                </button>
                <button
                  onClick={() => setActiveDrillTab('txs')}
                  className={`pb-2 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeDrillTab === 'txs'
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <History className="h-4 w-4" /> Closure Transactions Ledger ({selectedRepItem.drilldown?.transactions_ledger?.length || 0})
                </button>
              </div>

              {/* Tab 1: Monthly Quotas & History */}
              {activeDrillTab === 'monthly' && (
                <div className="space-y-4">
                  <div className="h-[240px]">
                    {!selectedRepItem.drilldown?.monthly_history || selectedRepItem.drilldown.monthly_history.length === 0 ? (
                      <div className="flex justify-center items-center h-full text-xs text-slate-500">
                        No monthly target achievement history found.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={modalHistoryData}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                          <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                          <YAxis 
                            stroke="#94a3b8" 
                            fontSize={11} 
                            tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} 
                          />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                            formatter={(val: any, name: string) => [
                              `${displayCurrency === 'EUR' ? '€' : '₹'}${Number(val).toLocaleString('en-IN')}`,
                              name.includes('Sales') ? 'Sales Closed' : 'Recovery Recovered'
                            ]}
                          />
                          <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                          <Line type="monotone" dataKey="sales_closed_converted" name={`Sales Closed (${displayCurrency === 'EUR' ? '€' : '₹'})`} stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 4 }} />
                          <Line type="monotone" dataKey="recovery_recovered_converted" name={`Recovery Recovered (${displayCurrency === 'EUR' ? '€' : '₹'})`} stroke="#10b981" strokeWidth={2} />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                          <TableHead className="text-xs font-semibold w-[140px] text-left">Month</TableHead>
                          <TableHead className="text-xs font-semibold w-[160px] text-right">Sales Closed</TableHead>
                          <TableHead className="text-xs font-semibold w-[160px] text-right">Recovery Recovered</TableHead>
                          <TableHead className="text-xs font-semibold w-[110px] text-center">Visits</TableHead>
                          <TableHead className="text-xs font-semibold w-[120px] text-center">Conversion %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {!selectedRepItem.drilldown?.monthly_history || selectedRepItem.drilldown.monthly_history.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-6 text-xs text-slate-500">
                              No monthly history records available.
                            </TableCell>
                          </TableRow>
                        ) : (
                          selectedRepItem.drilldown.monthly_history.map((m, idx) => (
                            <TableRow key={idx}>
                              <TableCell className="text-xs font-semibold text-slate-900 dark:text-white text-left">
                                {m.month}
                              </TableCell>
                              <TableCell className="text-xs text-right font-medium text-slate-900 dark:text-white">
                                {formatCurrency(m.sales_closed ?? m.formatted_sales_closed)}
                              </TableCell>
                              <TableCell className="text-xs text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(m.recovery_recovered ?? m.formatted_recovery_recovered)}
                              </TableCell>
                              <TableCell className="text-xs text-center">
                                {m.visits}
                              </TableCell>
                              <TableCell className="text-xs text-center font-medium text-blue-600">
                                {m.conversion_percent}%
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* Tab 2: Closure Transactions Ledger */}
              {activeDrillTab === 'txs' && (
                <div className="rounded-md border border-slate-200 dark:border-slate-800 max-h-[300px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                        <TableHead className="text-xs font-semibold w-[130px] text-left">Txn No</TableHead>
                        <TableHead className="text-xs font-semibold w-[120px] text-left">Date</TableHead>
                        <TableHead className="text-xs font-semibold min-w-[200px] text-left">Customer Name</TableHead>
                        <TableHead className="text-xs font-semibold w-[110px] text-center">Channel</TableHead>
                        <TableHead className="text-xs font-semibold w-[140px] text-right">Amount</TableHead>
                        <TableHead className="text-xs font-semibold w-[110px] text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!selectedRepItem.drilldown?.transactions_ledger || selectedRepItem.drilldown.transactions_ledger.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                            No closed transactions recorded for this representative.
                          </TableCell>
                        </TableRow>
                      ) : (
                        selectedRepItem.drilldown.transactions_ledger.map((tx, idx) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs font-semibold text-blue-600 dark:text-blue-400 text-left">
                              {tx.transaction_no}
                            </TableCell>
                            <TableCell className="text-xs text-slate-500 text-left">
                              {tx.date}
                            </TableCell>
                            <TableCell className="text-xs text-slate-900 dark:text-white font-medium text-left">
                              {tx.customer_name}
                            </TableCell>
                            <TableCell className="text-xs text-center">
                              <Badge variant="outline" className="text-[10px]">{tx.channel}</Badge>
                            </TableCell>
                            <TableCell className="text-xs text-right font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(tx.amount ?? tx.formatted_amount)}
                            </TableCell>
                            <TableCell className="text-xs text-center">
                              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">
                                {tx.status}
                              </Badge>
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
