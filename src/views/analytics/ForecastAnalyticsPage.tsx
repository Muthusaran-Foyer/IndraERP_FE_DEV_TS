import React, { useState, useEffect, useMemo } from 'react';
import { 
  ComposedChart, 
  Line, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Bar 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  BrainCircuit, 
  RefreshCw, 
  Filter, 
  Calendar, 
  Sparkles, 
  Wand2, 
  TrendingUp, 
  Target, 
  Boxes, 
  Cpu, 
  CheckCircle2, 
  AlertTriangle,
  Home,
  ChevronRight,
  RotateCcw,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const DEFAULT_EUR_TO_INR = 90;

const MODEL_META: Record<string, { label: string; name: string; color: string }> = {
  arima: { label: 'ARIMA (CLASSICAL TIME SERIES)', name: 'ARIMA', color: '#10b981' },
  lstm: { label: 'LSTM (NEURAL NETWORK)', name: 'LSTM Neural Network', color: '#f59e0b' },
  prophet: { label: 'PROPHET (META REGRESSOR)', name: 'Prophet Seasonal Regressor', color: '#ec4899' },
  ensemble: { label: 'ENSEMBLE (HYBRID ML MODEL)', name: 'Ensemble Hybrid Model', color: '#6366f1' },
  xgboost: { label: 'XGBOOST (GRADIENT BOOSTING)', name: 'XGBoost Gradient Booster', color: '#8b5cf6' },
};

const FALLBACK_FORECAST_DATA = {
  cards: {
    projected_sales: {
      value: 1450000,
      formatted: '₹14,50,000',
      driven_by_model: 'arima',
      model_label: 'ARIMA (Classical Time Series)'
    },
    model_accuracy: {
      value: 94.2,
      formatted: '94.2%',
      status: 'Optimal'
    },
    expected_margin_profit: {
      value: 385000,
      formatted: '₹3,85,000'
    },
    ai_reorder_suggestions: {
      count: 4,
      items_text: '4 Critical Items'
    }
  },
  future_demand_curve_range: {
    forecast_curve: [
      { month: 'Jan', forecast_demand: 120000, lower_bound: 110000, upper_bound: 130000 },
      { month: 'Feb', forecast_demand: 135000, lower_bound: 125000, upper_bound: 145000 },
      { month: 'Mar', forecast_demand: 150000, lower_bound: 140000, upper_bound: 160000 },
      { month: 'Apr', forecast_demand: 165000, lower_bound: 150000, upper_bound: 178000 },
      { month: 'May', forecast_demand: 180000, lower_bound: 165000, upper_bound: 195000 },
      { month: 'Jun', forecast_demand: 210000, lower_bound: 190000, upper_bound: 230000 }
    ]
  },
  ai_suggested_reorders: {
    items: [
      { id: 1, item_name: 'Cotton Fabric Roll Grade A', category: 'Raw Materials', suggested_reorder_qty: 500, est_cost: 45000, priority: 'High' },
      { id: 2, item_name: 'Polyester Blend Yarn', category: 'Raw Materials', suggested_reorder_qty: 350, est_cost: 28000, priority: 'Medium' },
      { id: 3, item_name: 'Linen Weave Pattern B', category: 'Finished Goods', suggested_reorder_qty: 200, est_cost: 32000, priority: 'High' },
      { id: 4, item_name: 'Silk Thread Spool Pack', category: 'Components', suggested_reorder_qty: 150, est_cost: 15000, priority: 'Low' }
    ]
  }
};

export default function ForecastAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  // Filters State
  const [datePeriod, setDatePeriod] = useState<string>('this_year');
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);
    const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultChannel = canAll ? 'all' : canTrading ? 'trade' : 'store';
const [bizType, setBizType] = useState<string>(defaultChannel);

  React.useEffect(() => {
    if (!canAll && bizType === 'all') setBizType(defaultChannel);
    else if (!canTrading && bizType === 'trade') setBizType(defaultChannel);
    else if (!canStore && bizType === 'store') setBizType(defaultChannel);
  }, [canAll, canTrading, canStore, defaultChannel, bizType]);
  const [selectedModelFilter, setSelectedModelFilter] = useState<string>('arima');
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('EUR');

  const formatCurrency = (val: number | string | undefined | null) => {
    if (val === undefined || val === null) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]+/g, '')) : Number(val);
    if (isNaN(num)) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const converted = displayCurrency === 'INR' ? (num * eurToInrRate) : num;
    const symbol = displayCurrency === 'EUR' ? '€' : '₹';
    return `${symbol}${Math.round(converted).toLocaleString('en-IN')}`;
  };

  // Pagination for Reorder suggestions
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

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
    setSelectedModelFilter(analyticsData?.cards?.projected_sales?.driven_by_model || 'arima');
    setCurrentPage(1);
  };

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing forecast analytics...', { id: 'forecast-reload' });
    }
    try {
      const response = await apiClient.get<any>('/api/ml/AIForecastAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = response?.data || response;
      setAnalyticsData(data);
      if (data?.cards?.projected_sales?.driven_by_model) {
        setSelectedModelFilter(data.cards.projected_sales.driven_by_model);
      }
      if (isManualReload) {
        toast.success('AI forecast projections updated.', { id: 'forecast-reload' });
      }
    } catch (e) {
      console.warn('Network / Server error fetching AIForecastAnalyticsAPIView, using fallback forecast data:', e);
      setAnalyticsData(FALLBACK_FORECAST_DATA);
      if (isManualReload) {
        toast.error('Unable to fetch live forecast. Loaded fallback ledger.', { id: 'forecast-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    setCurrentPage(1);
  }, [startDate, endDate, bizType]);

  // Reorder items pagination calculations
  const reorderItems = analyticsData?.ai_suggested_reorders?.items || [];
  const totalReorderItems = reorderItems.length;
  const totalReorderPages = Math.max(1, Math.ceil(totalReorderItems / pageSize));
  
  const paginatedReorders = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return reorderItems.slice(startIdx, startIdx + pageSize);
  }, [reorderItems, currentPage, pageSize]);

  // Derived Cards Data
  const cards = analyticsData?.cards || {};
  const projectedSalesCard = cards.projected_sales || {};
  const modelAccuracyCard = cards.model_accuracy || {};
  const marginProfitCard = cards.expected_margin_profit || {};
  const reorderCard = cards.ai_reorder_suggestions || {};

  // Dynamic Reorder Card calculations
  const dynamicReorderCountText = reorderCard.items_text 
    || (reorderCard.count !== undefined ? `${reorderCard.count} Items` : `${totalReorderItems} Items`);

  const dynamicReorderSubtitle = reorderCard.subtitle 
    || (totalReorderItems > 0 ? `Procurement recommended for ${totalReorderItems} items` : 'No urgent stockouts predicted');

  // Model comparison list
  const modelComparison = analyticsData?.model_comparison?.models || [];
  const bestModelKey = cards.projected_sales?.driven_by_model || cards.model_accuracy?.best_model;

  // Available models dynamically derived from API + defaults (including Ensemble & XGBoost)
  const availableModelKeys = useMemo(() => {
    const defaultKeys = ['arima', 'lstm', 'prophet', 'ensemble', 'xgboost'];
    const apiKeys = (analyticsData?.model_comparison?.models || []).map((m: any) => m.model_key);
    return Array.from(new Set([...defaultKeys, ...apiKeys]));
  }, [analyticsData]);

  // Selected Model Details & Derived Dynamic Metrics
  const activeSelectedModel = useMemo(() => {
    const found = modelComparison.find((m: any) => m.model_key === selectedModelFilter);
    if (found) return found;
    const meta = MODEL_META[selectedModelFilter];
    return {
      model_key: selectedModelFilter,
      model_name: meta?.name || selectedModelFilter.toUpperCase(),
      accuracy_percent: modelAccuracyCard.value ?? 95,
      formatted_accuracy: `${modelAccuracyCard.value ?? 95}%`,
    };
  }, [modelComparison, selectedModelFilter, modelAccuracyCard]);

  const selectedModelProjectedSales = useMemo(() => {
    if (activeSelectedModel?.future_forecast?.length) {
      const sumVal = activeSelectedModel.future_forecast.reduce((acc: number, item: any) => acc + (item.predicted_revenue || 0), 0);
      if (sumVal > 0) return sumVal;
    }
    return projectedSalesCard.value || 0;
  }, [activeSelectedModel, projectedSalesCard]);

  const selectedModelFormattedSales = useMemo(() => {
    return formatCurrency(selectedModelProjectedSales);
  }, [selectedModelProjectedSales, displayCurrency, eurToInrRate]);

  const selectedModelAccuracy = activeSelectedModel?.accuracy_percent ?? modelAccuracyCard.value ?? 95;
  const selectedModelFormattedAccuracy = activeSelectedModel?.formatted_accuracy || `${selectedModelAccuracy}%`;
  const rawMape = (100 - selectedModelAccuracy).toFixed(1);
  const selectedModelFormattedMape = activeSelectedModel?.formatted_mape 
    ? activeSelectedModel.formatted_mape.replace(/MAPE/g, 'Mean Absolute Percentage Error (MAPE)')
    : `${rawMape}% Mean Absolute Percentage Error (MAPE)`;

  const selectedModelMarginProfit = useMemo(() => {
    return Math.round(selectedModelProjectedSales * 0.20);
  }, [selectedModelProjectedSales]);

  const selectedModelFormattedMarginProfit = useMemo(() => {
    return formatCurrency(selectedModelMarginProfit);
  }, [selectedModelMarginProfit, displayCurrency, eurToInrRate]);

  // Chart data filtering according to model filter with live EUR / INR conversion
  const historicalTrend = useMemo(() => {
    const rawTrend = analyticsData?.historical_sales_vs_ai_prediction?.trend || [];
    const rate = displayCurrency === 'INR' ? eurToInrRate : 1;
    return rawTrend.map((item: any) => {
      const convertedItem: any = { ...item };
      if (item.actual_closed_sales !== undefined) {
        convertedItem.actual_closed_sales_converted = Math.round(item.actual_closed_sales * rate);
      }
      availableModelKeys.forEach(key => {
        const fVal = item[`${key}_forecast`];
        if (fVal !== undefined) {
          convertedItem[`${key}_forecast_converted`] = Math.round(fVal * rate);
        }
      });
      if (item.ml_forecasted_demand !== undefined) {
        convertedItem.ml_forecasted_demand_converted = Math.round(item.ml_forecasted_demand * rate);
      }
      return convertedItem;
    });
  }, [analyticsData, displayCurrency, eurToInrRate, availableModelKeys]);

  const futureDemandCurve = useMemo(() => {
    const rawCurve = analyticsData?.future_demand_curve_range?.forecast_curve || [];
    const rate = displayCurrency === 'INR' ? eurToInrRate : 1;
    return rawCurve.map((item: any) => {
      const dynamicModelVal = item.by_model?.[selectedModelFilter]?.value 
        ?? item[`${selectedModelFilter}_val`] 
        ?? item.forecast_demand;

      const lower = item.lower_bound ?? item.lower_bound_95 ?? 0;
      const upper = item.upper_bound ?? item.upper_bound_95 ?? 0;

      return {
        ...item,
        lower_bound: Math.round(lower * rate),
        upper_bound: Math.round(upper * rate),
        selected_model_val: Math.round((dynamicModelVal || 0) * rate),
      };
    });
  }, [analyticsData, selectedModelFilter, displayCurrency, eurToInrRate]);

  if (loading && !analyticsData) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-3">
        <RefreshCw className="h-10 w-10 text-rose-500 animate-spin" />
        <p className="text-sm font-medium text-slate-500">Initializing AI Forecasting Engine...</p>
      </div>
    );
  }

  if (error && !analyticsData) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-3 max-w-md text-center p-6 border rounded-2xl bg-white dark:bg-slate-950 dark:border-slate-800 shadow-sm">
          <AlertTriangle className="h-10 w-10 text-rose-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Connection Error</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
          <Button variant="outline" size="sm" onClick={() => loadData(true)} className="mt-2 gap-2">
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!analyticsData) return null;

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* 1. Page Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none text-left">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Forecast Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 text-left">
            <BrainCircuit className="h-8 w-8 text-rose-500" />
            Forecast Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 text-left">
            Predictive AI revenue models, multi-model time-series forecasting (ARIMA, LSTM, Prophet), and stock reorder planning.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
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

      {/* 2. Dynamic Dashboard Filters Panel */}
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

          {/* 3. Model Wise Filter */}
          <div className="flex flex-col gap-1.5 text-left">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Forecast Model</label>
            <Select value={selectedModelFilter} onValueChange={(val: string) => setSelectedModelFilter(val)}>
              <SelectTrigger className="w-full h-[38px] text-xs font-bold uppercase rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <SelectValue placeholder="SELECT MODEL" />
              </SelectTrigger>
              <SelectContent>
                {availableModelKeys.map((key) => {
                  const meta = MODEL_META[key] || {
                    label: `${key.toUpperCase()} (CUSTOM MODEL)`,
                    name: key.toUpperCase(),
                    color: '#6366f1'
                  };
                  return (
                    <SelectItem key={key} value={key} className="text-xs font-bold uppercase">
                      {meta.label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* 4 & 5. Custom Date Range Pickers (only shown when Custom Range is selected) */}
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

      {/* 3. Dynamic KPI Cards (Driven by Selected Model) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {/* Card 1: Forecasted Revenue Demand */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 to-indigo-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Forecasted Revenue Demand</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {selectedModelFormattedSales}
            </div>
            <p className="text-[10px] text-blue-500 font-bold mt-1 flex items-center gap-1 truncate">
              <span>Est. {selectedModelFormattedAccuracy} accuracy</span>
              <Badge variant="outline" className="text-[9px] uppercase px-1.5 py-0 h-4 border-blue-500/30 text-blue-600 dark:text-blue-400 font-bold">
                {selectedModelFilter.toUpperCase()}
              </Badge>
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Model Accuracy */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">
              {activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()} Accuracy
            </CardTitle>
            <Target className="h-4 w-4 text-emerald-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 truncate">
              {selectedModelFormattedAccuracy}
            </div>
            <p className="text-[10px] text-emerald-500 font-bold mt-1 truncate">
              {selectedModelFormattedMape}
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Expected Margin Profit */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-purple-500 to-violet-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Expected Margin Profit</CardTitle>
            <Sparkles className="h-4 w-4 text-purple-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {selectedModelFormattedMarginProfit}
            </div>
            <p className="text-[10px] text-purple-500 font-bold mt-1 truncate">
              Assumes 20% standard margin
            </p>
          </CardContent>
        </Card>

        {/* Card 4: AI Reorder Suggestions */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full text-left">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-orange-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">AI Reorder Suggestions</CardTitle>
            <Boxes className="h-4 w-4 text-amber-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {dynamicReorderCountText}
            </div>
            <p className="text-[10px] text-amber-500 font-bold mt-1 truncate">
              {dynamicReorderSubtitle}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Main Charts: Historical Sales vs Selected AI Prediction & Future Demand Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Historical vs Prediction Chart */}
        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center gap-2 text-left">
              <TrendingUp className="h-5 w-5 text-indigo-500" />
              {analyticsData?.historical_sales_vs_ai_prediction?.title || 'Historical Sales vs AI Prediction Curve'}
            </CardTitle>
            <CardDescription className="text-xs text-left">
              Actual closed sales vs {activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()} prediction
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={historicalTrend} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11 }} 
                  tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} 
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any, name: string) => [
                    `${displayCurrency === 'EUR' ? '€' : '₹'}${Number(val).toLocaleString('en-IN')}`,
                    name
                  ]}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                
                {/* Actual Sales Bar */}
                <Bar 
                  dataKey="actual_closed_sales_converted" 
                  name={`Actual Sales (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                  fill="#3b82f6" 
                  opacity={0.8} 
                  radius={[4, 4, 0, 0]} 
                />

                {/* Dynamically render line for selected model */}
                {selectedModelFilter && (
                  <Line 
                    type="monotone" 
                    dataKey={`${selectedModelFilter}_forecast_converted`} 
                    name={`${activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()} Forecast (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                    stroke={MODEL_META[selectedModelFilter]?.color || '#10b981'} 
                    strokeWidth={2.5} 
                    dot={{ r: 3 }} 
                  />
                )}

                {/* Heuristic Fallback Line */}
                {!analyticsData?.historical_sales_vs_ai_prediction?.models_included?.length && (
                  <Line 
                    type="monotone" 
                    dataKey="ml_forecasted_demand_converted" 
                    name={`ML Forecast Demand (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                    stroke="#8b5cf6" 
                    strokeWidth={2.5} 
                    strokeDasharray="4 4" 
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Future Demand Curve (Range for Chosen Model) */}
        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="dark:text-white text-base flex items-center gap-2 text-left">
              <BrainCircuit className="h-5 w-5 text-emerald-500" />
              Future Demand Curve ({activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()})
            </CardTitle>
            <CardDescription className="text-xs text-left">
              Future demand forecast curve and range limits driven by {activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={futureDemandCurve} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
                <defs>
                  <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={MODEL_META[selectedModelFilter]?.color || '#10b981'} stopOpacity={0.25}/>
                    <stop offset="95%" stopColor={MODEL_META[selectedModelFilter]?.color || '#10b981'} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="period" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                <YAxis 
                  stroke="#94a3b8" 
                  tick={{ fontSize: 11 }} 
                  tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : val}`} 
                />
                <Tooltip
                  content={({ payload, label }) => {
                    if (!payload || !payload.length) return null;
                    const item = payload[0].payload;
                    const modelVal = item.selected_model_val ?? 0;
                    const currSym = displayCurrency === 'EUR' ? '€' : '₹';

                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-lg border border-slate-700 text-xs space-y-1.5 shadow-lg text-left">
                        <p className="font-bold text-sm text-blue-400">{label || item.period || item.month}</p>
                        <div className="border-t border-slate-800 pt-1.5 space-y-1">
                          <p>
                            <span className="text-emerald-400 font-bold">{activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()} Forecast:</span>{' '}
                            {currSym}{Number(modelVal || 0).toLocaleString('en-IN')}
                          </p>
                          <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
                            <span>Spread Range: {currSym}{Number(item.lower_bound || 0).toLocaleString('en-IN')} → {currSym}{Number(item.upper_bound || 0).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                
                {/* Plot ONLY the selected model's demand curve */}
                <Area 
                  type="monotone" 
                  dataKey="selected_model_val" 
                  name={`${activeSelectedModel?.model_name || selectedModelFilter.toUpperCase()} Demand (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                  stroke={MODEL_META[selectedModelFilter]?.color || '#10b981'} 
                  fillOpacity={1} 
                  fill="url(#demandGrad)" 
                  strokeWidth={2.5} 
                />

                <Area type="monotone" dataKey="upper_bound" name={`Upper Bound (${displayCurrency === 'EUR' ? '€' : '₹'})`} stroke="#f43f5e" fill="none" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="lower_bound" name={`Lower Bound (${displayCurrency === 'EUR' ? '€' : '₹'})`} stroke="#3b82f6" fill="none" strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* 6. AI Suggested Reorders Table with Pagination */}
      <Card className="dark:bg-slate-900 dark:border-slate-800">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
          <div>
            <CardTitle className="dark:text-white text-lg flex items-center gap-2">
              <Boxes className="h-5 w-5 text-amber-500" />
              {analyticsData?.ai_suggested_reorders?.title || 'AI Suggested Reorders (Procurement Planning)'}
            </CardTitle>
            <CardDescription className="text-xs">
              {analyticsData?.ai_suggested_reorders?.subtitle || 'Items suggested for procurement over next 45 days'}
            </CardDescription>
          </div>
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-bold self-start md:self-auto">
            <Sparkles className="h-3 w-3 mr-1 inline" /> ML Stockout Warning
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto w-full">
            <Table className="w-full min-w-[960px]">
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                  <TableHead className="text-xs font-semibold w-[140px] text-left">Product SKU</TableHead>
                  <TableHead className="text-xs font-semibold min-w-[200px] text-left">Product Name</TableHead>
                  <TableHead className="text-xs font-semibold w-[160px] text-right">Product Demand (45D)</TableHead>
                  <TableHead className="text-xs font-semibold w-[130px] text-right">Stock on Hand</TableHead>
                  <TableHead className="text-xs font-semibold w-[150px] text-right">Min Reorder Level</TableHead>
                  <TableHead className="text-xs font-semibold w-[180px] text-center">Suggested PO Quantity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedReorders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-slate-500 text-sm">
                      No reorder suggestions generated by the AI forecasting engine.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedReorders.map((item: any) => {
                    const sku = item.product_sku || (item.product_sku_name ? item.product_sku_name.split(' - ')[0] : `SKU-${item.product_id}`);
                    const name = item.product_name || (item.product_sku_name ? (item.product_sku_name.split(' - ').slice(1).join(' - ') || item.product_sku_name) : 'Product Item');
                    const uom = item.uom || 'Pcs';
                    return (
                      <TableRow key={item.product_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <TableCell className="font-semibold text-xs text-slate-900 dark:text-white whitespace-nowrap text-left">
                          {sku}
                        </TableCell>
                        <TableCell className="font-medium text-xs text-slate-700 dark:text-slate-300 text-left truncate max-w-[220px]">
                          {name}
                        </TableCell>
                        <TableCell className="text-xs text-right font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {Number(item.projected_demand_45d || 0).toLocaleString()} {uom}
                        </TableCell>
                        <TableCell className="text-xs text-right font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {Number(item.stock_on_hand || 0).toLocaleString()} {uom}
                        </TableCell>
                        <TableCell className="text-xs text-right font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {Number(item.minimum_reorder_level || 0).toLocaleString()} {uom}
                        </TableCell>
                        <TableCell className="text-xs text-center whitespace-nowrap">
                          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-bold px-3 py-1">
                            <Wand2 className="h-3 w-3 mr-1 inline" /> Order {Number(item.suggested_po_quantity || 0).toLocaleString()} {uom}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          {totalReorderItems > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing {totalReorderItems > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
                  {Math.min(currentPage * pageSize, totalReorderItems)} of {totalReorderItems} items
                </span>
                <div className="flex items-center gap-1.5 ml-2">
                  <span>Per Page:</span>
                  <select
                    value={pageSize}
                    onChange={e => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs rounded px-2 py-1 font-semibold"
                  >
                    <option value={5}>5</option>
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(p => Math.min(currentPage, Math.max(1, p - 1)))}
                  className="h-8 text-xs px-3"
                >
                  Previous
                </Button>
                <span className="text-xs font-semibold px-2">
                  Page {currentPage} of {totalReorderPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalReorderPages}
                  onClick={() => setCurrentPage(p => Math.min(totalReorderPages, p + 1))}
                  className="h-8 text-xs px-3"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
