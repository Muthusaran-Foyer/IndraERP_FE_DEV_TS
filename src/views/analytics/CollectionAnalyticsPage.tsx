import React, { useState, useEffect, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  DollarSign, 
  TrendingUp, 
  RefreshCw, 
  Calendar, 
  Clock, 
  AlertOctagon, 
  UserX,
  CreditCard,
  History,
  Info,
  ChevronRight,
  Filter,
  Home,
  Coins,
  RotateCcw,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const COLORS = ['#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#ef4444'];
const DEFAULT_EUR_TO_INR = 90;

const EMPTY_COLLECTION_DATA = {
  kpis: {
    total_collection: 0,
    pending_receivables: 0,
    overdue_balance: 0,
    efficiency_ratio: 0,
    dso: 0
  },
  aging_buckets: {
    buckets: {
      '0-30 Days': 0,
      '31-60 Days': 0,
      '61-90 Days': 0,
      '90+ Days': 0
    }
  },
  monthly_collection_trend: { trend: [] },
  customer_receivables_ledger: { ledger: [] }
};

const getCollectionDateRange = (option: string) => {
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
    default:
      start = '2023-01-01';
      end = '2026-12-31';
      break;
  }
  return { start, end };
};
export default function CollectionAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(EMPTY_COLLECTION_DATA);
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
      console.error('Forex fetch failed:', e);
      if (showToast) {
        toast.error('Unable to fetch live forex rate, using fallback');
      }
    } finally {
      setIsFetchingRate(false);
    }
  };

  useEffect(() => {
    fetchLiveRate(false);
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
    setSelectedCustName(null);
    setSelectedInvoice(null);
  };

  // Drill down state
  const [selectedCustName, setSelectedCustName] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing collection analytics...', { id: 'collection-reload' });
    }
    try {
      const response = await apiClient.get<any>('/api/ml/CollectionAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = response?.data || response;
      setDashboardData(data);
      if (isManualReload) {
        toast.success('Collection analytics refreshed successfully', { id: 'collection-reload' });
      }
    } catch (e) {
      console.error(e);
      const errMsg = (e as Error).message || 'Failed to load collection analytics.';
      setError(errMsg);
      if (isManualReload) {
        toast.error(errMsg, { id: 'collection-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  // Extract Card Values safely from kpis
  const kpis = dashboardData?.kpis || {};
  const totalCollectedEUR = kpis.total_collection || 0;
  const currentOutstandingEUR = kpis.pending_receivables || 0;
  const pendingReceivablesEUR = currentOutstandingEUR;
  const overdueTotalEUR = kpis.overdue_balance || 0;
  const overdueAmountEUR = overdueTotalEUR;
  const efficiencyRatioPercent = kpis.efficiency_ratio || 0;
  const avgDSO = kpis.dso || 0;
  const daysSalesOutstandingVal = avgDSO;

  // Aging Buckets Data mapped from buckets object
  const rawBuckets = dashboardData?.aging_buckets?.buckets || {};
  const agingBuckets = useMemo(() => {
    return Object.entries(rawBuckets).map(([range, amount]) => ({
      range,
      amount: displayCurrency === 'INR' ? (Number(amount || 0) * eurToInrRate) : Number(amount || 0)
    }));
  }, [rawBuckets, displayCurrency, eurToInrRate]);

  // Receivables Trend Data mapped from trend array
  const rawTrend = dashboardData?.monthly_collection_trend?.trend || [];
  const collectionTrendData = useMemo(() => {
    return rawTrend.map((t: any) => ({
      month: t.month,
      collected: displayCurrency === 'INR' ? ((t.cleared_cash || 0) * eurToInrRate) : (t.cleared_cash || 0),
      outstanding: displayCurrency === 'INR' ? ((t.accounts_receivable || 0) * eurToInrRate) : (t.accounts_receivable || 0)
    }));
  }, [rawTrend, displayCurrency, eurToInrRate]);

  // Customer Outstandings mapped from ledger
  const outstandingCustomers = (dashboardData.customer_receivables_ledger?.ledger || []).map((c: any) => ({
    customerId: c.customer_id,
    name: c.debtor_company || 'Customer Account',
    outstanding: c.outstanding_balance || 0,
    limit: c.credit_limit || 0,
    overdueDays: c.overdue_days || 0,
    phone: c.phone_number || 'N/A',
    invoices: (c.invoices || []).map((inv: any) => ({
      id: inv.id || inv.invoice_no || inv.invoice_id || 'N/A',
      invoice_no: inv.invoice_no || inv.id || 'N/A',
      channel: inv.channel || 'all',
      date: inv.date || 'N/A',
      amount: inv.amount || 0,
      balance: inv.balance || 0,
      dueDays: inv.due_days !== undefined ? inv.due_days : (inv.dueDays || 0),
      status: inv.status || 'Pending',
      payments: (inv.payments || []).map((p: any) => ({
        date: p.date || 'N/A',
        voucher: p.voucher || 'N/A',
        method: p.method || 'N/A',
        paid: p.paid || 0
      }))
    }))
  }));

  // Resolve clicked customer details
  const selectedCustomerData = outstandingCustomers.find(c => c.name === selectedCustName);
  const customerInvoices = selectedCustomerData ? (selectedCustomerData.invoices || []) : [];

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-1.5 select-none text-left">
            <Home className="h-3.5 w-3.5 text-slate-400" />
            <span className="hover:underline cursor-pointer">Indra</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="hover:underline cursor-pointer">Analytics</span>
            <ChevronRight className="h-3 w-3 text-slate-300" />
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Collection Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-left flex items-center gap-2">
            <Coins className="h-8 w-8 text-rose-500" />
            Collection Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-left">
            Track receivables efficiency, aging buckets, Days Sales Outstanding (DSO), and payment receipts.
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
            <RotateCcw className="h-4 w-4 mr-1.5 text-slate-500" /> Reset Filters
          </Button>

          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => {
              loadData(true);
              fetchLiveRate(false);
            }} 
            disabled={loading}
            className="font-bold text-xs h-9 px-4 rounded-xl border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <RefreshCw className={cn("h-4 w-4 mr-1.5", loading && "animate-spin text-rose-500")} />
            {loading ? 'Refreshing...' : 'Reload Data'}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300">
          <CardContent className="pt-4 flex items-center gap-3">
            <AlertOctagon className="h-5 w-5 text-rose-500 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Failed to load collection analytics data</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Collected */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Collection</div>
              <div className="text-xl font-bold text-slate-950 dark:text-white">{formatCurrency(totalCollectedEUR)}</div>
              <div className="text-[10px] text-emerald-500 font-medium">Settled invoice receipts YTD</div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 shrink-0">
              <Coins className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Pending Receivables */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Pending Receivables</div>
              <div className="text-xl font-bold text-slate-955 dark:text-white">{formatCurrency(pendingReceivablesEUR)}</div>
              <div className="text-[10px] text-blue-500 font-medium">Currently active outstandings</div>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/20 text-blue-500 shrink-0">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Overdue Amount */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Overdue Balance</div>
              <div className="text-xl font-bold text-rose-600">{formatCurrency(overdueAmountEUR)}</div>
              <div className="text-[10px] text-rose-500 font-medium">Passed payment terms</div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/20 text-rose-500 shrink-0">
              <AlertOctagon className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Collection Efficiency */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Efficiency Ratio</div>
              <div className="text-xl font-bold text-emerald-600">{efficiencyRatioPercent}%</div>
              <div className="text-[10px] text-emerald-500 font-medium">Benchmark: 80% Min</div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 text-emerald-500 shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* Days Sales Outstanding (DSO) */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">DSO (Outstanding)</div>
              <div className="text-xl font-bold text-slate-950 dark:text-white">{daysSalesOutstandingVal} Days</div>
              <div className="text-[10px] text-slate-500 font-medium">Avg invoice clearing cycle</div>
            </div>
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500 shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Area Chart (Span 2) */}
        <Card className="lg:col-span-2 border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Collections vs Outstanding Trend</CardTitle>
            <CardDescription>Monthly progression of cleared cash vs accounts receivables balance</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={collectionTrendData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px' }}
                  formatter={(value: any) => formatCurrency(value)}
                />
                <Legend />
                <Line type="monotone" dataKey="collected" name="Cleared Cash" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="outstanding" name="Receivables Asset" stroke="#fb923c" strokeWidth={2} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Aging Buckets Stacked Chart */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Aging Buckets Distribution</CardTitle>
            <CardDescription>Accounts outstanding categorised by risk profile</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingBuckets}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="range" stroke="#94a3b8" fontSize={9} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px' }}
                  formatter={(value: any) => formatCurrency(value)}
                />
                <Bar dataKey="amount" name="Aging Outlays" fill="#fb923c" radius={[4, 4, 0, 0]}>
                  {agingBuckets.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Customer Outstandings Drill down Table */}
      <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="text-left">
          <CardTitle className="text-sm font-bold uppercase tracking-wider">Overdue Accounts Balance Sheet</CardTitle>
          <CardDescription>Outstanding balance per account. Click any row to load payment vouchers and invoice outlays.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/40">
                <TableRow>
                  <TableHead className="pl-6 text-left">Debtor Company</TableHead>
                  <TableHead className="text-right">Outstanding Balance</TableHead>
                  <TableHead className="text-right">Credit Limit</TableHead>
                  <TableHead className="text-center">Overdue Days</TableHead>
                  <TableHead className="text-left">Phone Number</TableHead>
                  <TableHead className="pr-6 text-center w-[120px]">Inspection</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {outstandingCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-500 font-semibold">
                      No overdue accounts outstanding balance recorded.
                    </TableCell>
                  </TableRow>
                ) : (
                  outstandingCustomers.map((cust) => (
                    <TableRow 
                      key={cust.name}
                      className="hover:bg-slate-50 dark:hover:bg-slate-850/50 cursor-pointer"
                      onClick={() => setSelectedCustName(cust.name)}
                    >
                      <TableCell className="pl-6 font-bold text-slate-805 dark:text-white text-left">{cust.name}</TableCell>
                      <TableCell className="text-right text-rose-600 font-bold">{formatCurrency(cust.outstanding)}</TableCell>
                      <TableCell className="text-right text-slate-500">{formatCurrency(cust.limit)}</TableCell>
                      <TableCell className="text-center font-mono font-semibold">
                        <Badge 
                          variant="outline" 
                          className={cust.overdueDays > 30 ? 'bg-rose-500/10 text-rose-500 border-none' : 'bg-amber-500/10 text-amber-500 border-none'}
                        >
                          {cust.overdueDays} Days
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500 text-left">{cust.phone}</TableCell>
                      <TableCell className="pr-6 text-center" onClick={(e) => e.stopPropagation()}>
                        <Button 
                          variant="outline" 
                          size="xs" 
                          onClick={() => setSelectedCustName(cust.name)}
                          className="h-7 text-[10px] font-bold border-slate-200"
                        >
                          Inspect Invoices
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Drill down: Customer Invoices Dialog Modal */}
      <Dialog open={!!selectedCustName} onOpenChange={(open) => !open && setSelectedCustName(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-6 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader className="text-left pb-3 border-b border-slate-100 dark:border-slate-800">
            <DialogTitle className="flex items-center gap-2 text-xl font-bold">
              <Coins className="h-5 w-5 text-rose-500" />
              <span>Outstanding Invoices: {selectedCustomerData?.name || selectedCustName}</span>
            </DialogTitle>
            <DialogDescription>
              Accounts receivable ledger inspection and payment receipt clearings.
            </DialogDescription>
          </DialogHeader>

          {/* Quick Summary Chips */}
          {selectedCustomerData && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-left">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Outstanding</div>
                <div className="text-base font-bold text-rose-600 mt-0.5">{formatCurrency(selectedCustomerData.outstanding)}</div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-left">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Credit Limit</div>
                <div className="text-base font-bold text-slate-700 dark:text-slate-300 mt-0.5">{formatCurrency(selectedCustomerData.limit)}</div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-left">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Max Overdue</div>
                <div className="text-base font-bold text-amber-600 mt-0.5">{selectedCustomerData.overdueDays} Days</div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/60 dark:border-slate-800 text-left">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Invoices</div>
                <div className="text-base font-bold text-primary mt-0.5">{customerInvoices.length} Invoices</div>
              </div>
            </div>
          )}

          {/* Invoices List Table with scrolling */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mt-3 flex-1 max-h-[50vh] overflow-y-auto">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/90 sticky top-0 z-10">
                <TableRow>
                  <TableHead className="w-[150px] pl-4 text-left">Invoice No</TableHead>
                  <TableHead className="text-left">Posting Date</TableHead>
                  <TableHead className="text-right">Invoice Value</TableHead>
                  <TableHead className="text-right">Balance Due</TableHead>
                  <TableHead className="text-center">Due Days</TableHead>
                  <TableHead className="text-center">Risk Level</TableHead>
                  <TableHead className="text-center w-[150px] pr-4">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customerInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-500 font-semibold">
                      No invoices outstanding found for this customer.
                    </TableCell>
                  </TableRow>
                ) : (
                  customerInvoices.map((inv: any) => (
                    <React.Fragment key={inv.id}>
                      <TableRow 
                        className="hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer" 
                        onClick={() => setExpandedInvoiceId(expandedInvoiceId === inv.id ? null : inv.id)}
                      >
                        <TableCell className="font-mono font-bold text-primary pl-4 text-left text-xs">{inv.id}</TableCell>
                        <TableCell className="text-left text-xs">{inv.date}</TableCell>
                        <TableCell className="text-right font-bold text-slate-700 dark:text-slate-300 text-xs">{formatCurrency(inv.amount)}</TableCell>
                        <TableCell className="text-right font-bold text-rose-600 text-xs">{formatCurrency(inv.balance)}</TableCell>
                        <TableCell className="text-center font-semibold font-mono text-xs">{inv.dueDays} days ago</TableCell>
                        <TableCell className="text-center">
                          <Badge 
                            variant="outline"
                            className={
                              inv.status === 'Risk' 
                                ? 'bg-rose-500/10 text-rose-500 border-none font-bold text-[10px]' 
                                : 'bg-amber-500/10 text-amber-500 border-none font-bold text-[10px]'
                            }
                          >
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center pr-4" onClick={(e) => e.stopPropagation()}>
                          <Button 
                            variant="outline" 
                            size="xs"
                            onClick={() => setExpandedInvoiceId(expandedInvoiceId === inv.id ? null : inv.id)}
                            className="font-bold border-slate-200 text-[10px] h-7"
                          >
                            {expandedInvoiceId === inv.id ? 'Hide Payments' : `Payments (${inv.payments?.length || 0})`}
                          </Button>
                        </TableCell>
                      </TableRow>
                      {expandedInvoiceId === inv.id && (
                        <TableRow className="bg-slate-50/70 dark:bg-slate-950/50">
                          <TableCell colSpan={7} className="p-3 pl-6 pr-6">
                            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 p-3 text-left">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Payment Receipts Log for {inv.id}
                                </span>
                                <span className="text-xs font-semibold text-emerald-600">
                                  Cleared: {formatCurrency(inv.amount - inv.balance)} / {formatCurrency(inv.amount)}
                                </span>
                              </div>
                              {(!inv.payments || inv.payments.length === 0) ? (
                                <div className="text-xs text-slate-400 py-3 text-center">
                                  No payment receipts recorded for this invoice yet.
                                </div>
                              ) : (
                                <Table>
                                  <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                    <TableRow>
                                      <TableHead className="pl-3 text-left text-[11px]">Receipt Date</TableHead>
                                      <TableHead className="text-left text-[11px]">Voucher Ref</TableHead>
                                      <TableHead className="text-left text-[11px]">Receipt Method</TableHead>
                                      <TableHead className="text-right pr-3 text-[11px]">Cleared Amount</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {inv.payments.map((p: any, idx: number) => (
                                      <TableRow key={idx}>
                                        <TableCell className="text-xs pl-3 text-left">{p.date}</TableCell>
                                        <TableCell className="text-xs font-mono font-bold text-primary text-left">{p.voucher}</TableCell>
                                        <TableCell className="text-xs text-left">{p.method}</TableCell>
                                        <TableCell className="text-right text-xs font-bold text-emerald-600 pr-3">{formatCurrency(p.paid)}</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

{/* Payment History Dialog Modal */}
      <Dialog open={!!selectedInvoice} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="max-w-xl dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              <span>Payment Receipts Log</span>
            </DialogTitle>
            <DialogDescription>
              Material ledger clearings for invoice: <span className="font-mono text-primary font-bold">{selectedInvoice?.id}</span>.
            </DialogDescription>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 dark:bg-slate-855 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-left">
                <div>
                  <div className="text-slate-500 text-xs font-semibold uppercase">Total Invoice Value</div>
                  <div className="font-bold text-slate-800 dark:text-white mt-0.5">{formatCurrency(selectedInvoice.amount)}</div>
                </div>
                <div>
                  <div className="text-slate-500 text-xs font-semibold uppercase">Cleared Balance</div>
                  <div className="font-bold text-emerald-600 mt-0.5">
                    {formatCurrency(selectedInvoice.amount - selectedInvoice.balance)}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 text-left">Clearing History Logs</h4>
                <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                  {selectedInvoice.payments.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-550 font-medium">
                      No clearing voucher recorded for this invoice yet.
                    </div>
                  ) : (
                    <Table>
                      <TableHeader className="bg-slate-50 dark:bg-slate-800">
                        <TableRow>
                          <TableHead className="pl-4 text-left">Receipt Date</TableHead>
                          <TableHead className="text-left">Voucher Ref</TableHead>
                          <TableHead className="text-left">Receipt Method</TableHead>
                          <TableHead className="text-right pr-4">Cleared Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedInvoice.payments.map((p: any, idx: number) => (
                          <TableRow key={idx}>
                            <TableCell className="text-xs pl-4 text-left">{p.date}</TableCell>
                            <TableCell className="text-xs font-mono font-bold text-primary text-left">{p.voucher}</TableCell>
                            <TableCell className="text-xs text-left">{p.method}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-emerald-600 pr-4">{formatCurrency(p.paid)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
