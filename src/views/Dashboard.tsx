import React, { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  LayoutDashboard,
  Filter,
  Calendar,
  RefreshCw,
  RotateCcw,
  ChevronRight,
  ArrowLeftRight
} from 'lucide-react';
import ExecutiveSummary from './dashboard-components/sections/ExecutiveSummary';
import ExceptionMonitoring from './dashboard-components/sections/ExceptionMonitoring';
import './dashboard-components/sections/sections.css';
import { useDashboardData } from './dashboard-components/hooks/useDashboardData';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const typeConfig: Record<string, { label: string; subtitle: string }> = {
  All: {
    label: 'Consolidated Enterprise Dashboard',
    subtitle: 'Unified operational performance, revenue distributions, and executive metrics across all business units'
  },
  Trading: {
    label: 'Trading Operations Dashboard',
    subtitle: 'Trading operations, order execution, shipment workflows, and revenue metrics'
  },
  Store: {
    label: 'Store Operations Dashboard',
    subtitle: 'Store inventory health, goods movements, and retail performance'
  },
  Stores: {
    label: 'Store Operations Dashboard',
    subtitle: 'Store inventory health, goods movements, and retail performance'
  },
};

export default function Dashboard() {
  const { primaryColor } = useStore();
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultType = canAll ? 'All' : canTrading ? 'Trading' : 'Store';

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
  const [datePeriod, setDatePeriod] = useState<string>('this_year');
  const [activeFilter, setActiveFilter] = useState({
    type: defaultType,
    startDate: initialDates.start,
    endDate: initialDates.end
  });

  useEffect(() => {
    setActiveFilter(prev => {
      if (!canAll && prev.type === 'All') return { ...prev, type: defaultType };
      if (!canTrading && prev.type === 'Trading') return { ...prev, type: defaultType };
      if (!canStore && prev.type === 'Store') return { ...prev, type: defaultType };
      return prev;
    });
  }, [canTrading, canStore, canAll, defaultType]);

  // Live Exchange Rate State (EUR ⇄ INR)
  const [eurToInrRate, setEurToInrRate] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = localStorage.getItem('indra_executive_eur_rate');
    const parsed = saved ? Number(saved) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [isFetchingRate, setIsFetchingRate] = useState(false);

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
        // Fallback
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

  useEffect(() => {
    fetchLiveRate(false);
  }, []);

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
      setActiveFilter(prev => ({
        ...prev,
        startDate: `${year}-01-01`,
        endDate: formatDate(today)
      }));
    } else if (period === 'previous_year') {
      const pYear = year - 1;
      setActiveFilter(prev => ({
        ...prev,
        startDate: `${pYear}-01-01`,
        endDate: `${pYear}-12-31`
      }));
    } else if (period === 'this_month') {
      setActiveFilter(prev => ({
        ...prev,
        startDate: formatDate(new Date(year, month, 1)),
        endDate: formatDate(today)
      }));
    } else if (period === 'previous_month') {
      setActiveFilter(prev => ({
        ...prev,
        startDate: formatDate(new Date(year, month - 1, 1)),
        endDate: formatDate(new Date(year, month, 0))
      }));
    }
  };

  const handleResetFilters = () => {
    const { start, end } = getInitialDates();
    setDatePeriod('this_year');
    setActiveFilter({
      type: defaultType,
      startDate: start,
      endDate: end
    });
  };

  const config = typeConfig[activeFilter.type] || typeConfig['All'];

  const { data, loading, error, refetch } = useDashboardData({
    business_type: activeFilter.type === 'All' ? 'all' : activeFilter.type.toLowerCase(),
    start_date: activeFilter.startDate,
    end_date: activeFilter.endDate
  });

  return (
    <div
      className="space-y-6 w-full max-w-full overflow-x-hidden pb-10"
      style={{ '--theme-primary': primaryColor } as React.CSSProperties}
    >
      {/* Top Header Card - Matching Modern Analytics Page Standard */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          {/* Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
            <span className="hover:underline cursor-pointer">Dashboard</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">{config.label}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight transition-all duration-300 flex items-center gap-2.5 text-slate-900 dark:text-white">
            <LayoutDashboard className="h-7 w-7 text-primary shrink-0" style={{ color: primaryColor }} />
            <span className="truncate">{config.label}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">{config.subtitle}</p>
        </div>

        {/* Right Action Toolbar: Currency Rate Pill + Reset + Reload */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Live Currency Rate Pill */}
          <div
            className={cn(
              "h-9 px-3 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shadow-2xs select-none max-w-full",
              "bg-gradient-to-r from-slate-50 to-blue-50/40 dark:from-slate-900 dark:to-blue-950/20",
              "border-slate-200 dark:border-slate-800",
              "text-slate-800 dark:text-slate-100"
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-primary shrink-0" style={{ color: primaryColor }} />
            <span className="font-extrabold text-[11px] text-slate-900 dark:text-white shrink-0">
              {eurToInrRate !== null
                ? `1 € = ₹${eurToInrRate.toFixed(2)}`
                : isFetchingRate
                  ? 'Fetching EUR/INR...'
                  : '1 € = --'}
            </span>
            {eurToInrRate !== null && (
              <>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                  (1 ₹ = €{(1 / eurToInrRate).toFixed(3)})
                </span>
                <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-400 border border-emerald-300/50 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => fetchLiveRate(true)}
              disabled={isFetchingRate}
              title="Refresh Live Rate"
              className="p-1 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer text-slate-400 hover:text-slate-700 ml-0.5"
            >
              <RefreshCw className={cn("h-3 w-3", isFetchingRate && "animate-spin")} />
            </button>
          </div>

          {/* Reset Filters */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetFilters}
            className="gap-1.5 font-bold text-xs h-9 px-3.5 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-400" /> Reset
          </Button>

          {/* Reload Data */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => { refetch(); fetchLiveRate(false); }}
            disabled={loading}
            className="gap-2 font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin text-primary")} style={loading ? { color: primaryColor } : {}} /> Reload Data
          </Button>
        </div>
      </div>

      {/* Modern Filter Card - Matching Analytics Standard */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
        <div className="flex items-center justify-between mb-3 text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4" style={{ color: primaryColor }} />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Dashboard Filters</span>
          </div>
        </div>

        <div className={cn(
          "grid grid-cols-1 gap-4 items-end",
          datePeriod === 'custom' 
            ? "sm:grid-cols-2 lg:grid-cols-4" 
            : "sm:grid-cols-2 lg:grid-cols-2 max-w-2xl"
        )}>
          {/* 1. Business Unit Filter */}
          <div className="flex flex-col gap-1.5 text-left">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Business Unit</label>
            <select
              value={activeFilter.type}
              onChange={(e) => setActiveFilter(prev => ({ ...prev, type: e.target.value }))}
              className="w-full h-[38px] text-xs font-semibold px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              {canAll && <option value="All">All Business Units</option>}
              {canTrading && <option value="Trading">Trading</option>}
              {canStore && <option value="Store">Store</option>}
            </select>
          </div>

          {/* 2. Date Period Dropdown */}
          <div className="flex flex-col gap-1.5 text-left">
            <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Date Period</label>
            <select
              value={datePeriod}
              onChange={(e) => handlePeriodChange(e.target.value)}
              className="w-full h-[38px] text-xs font-semibold px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value="this_year">This Year</option>
              <option value="previous_year">Previous Year</option>
              <option value="this_month">This Month</option>
              <option value="previous_month">Previous Month</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          {/* 3 & 4. Start & End Date Pickers (Shown ONLY when Custom Date Range is selected) */}
          {datePeriod === 'custom' && (
            <>
              {/* Start Date */}
              <div className="flex flex-col gap-1.5 text-left animate-in fade-in duration-200">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Start Date</label>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 h-[38px] rounded-xl border border-slate-200 dark:border-slate-800">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={activeFilter.startDate}
                    onChange={e => {
                      setActiveFilter(prev => ({ ...prev, startDate: e.target.value }));
                    }}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  />
                </div>
              </div>

              {/* End Date */}
              <div className="flex flex-col gap-1.5 text-left animate-in fade-in duration-200">
                <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">End Date</label>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 px-3 h-[38px] rounded-xl border border-slate-200 dark:border-slate-800">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    value={activeFilter.endDate}
                    onChange={e => {
                      setActiveFilter(prev => ({ ...prev, endDate: e.target.value }));
                    }}
                    className="w-full bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {error ? (
        <div className="p-4 bg-red-100 text-red-600 rounded-md">Error loading dashboard: {error}</div>
      ) : loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <div className="w-full flex flex-col gap-6 pb-10">
          <ExecutiveSummary data={data} activeFilter={activeFilter} />
          {/* Exception Monitoring Hidden as requested */}
          {/* {data.exceptionMetrics && <ExceptionMonitoring exceptionData={data.exceptionMetrics} />} */}
        </div>
      )}
    </div>
  );
}
