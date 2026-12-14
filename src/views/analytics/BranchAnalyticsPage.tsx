import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Building2, 
  TrendingUp, 
  RefreshCw, 
  MapPin, 
  Users, 
  ShoppingBag, 
  DollarSign, 
  Layers, 
  Compass, 
  ArrowRight,
  Info,
  Briefcase,
  Filter,
  Calendar,
  Home,
  ChevronRight
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444'];

const EUR_TO_INR = 90;

const getBranchDateRange = (option: string) => {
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

export default function BranchAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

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
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('INR');

  const formatCurrency = (val: number | string | undefined | null) => {
    if (val === undefined || val === null) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]+/g, '')) : Number(val);
    if (isNaN(num)) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const converted = displayCurrency === 'EUR' ? (num / EUR_TO_INR) : num;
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
    setSelectedBranchName(null);
  };

  // Drill down State
  const [selectedBranchName, setSelectedBranchName] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<any>('/api/ml/BranchAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = response?.data || response;
      setDashboardData(data);
    } catch (e) {
      console.error(e);
      setError((e as Error).message || 'Failed to load branch analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  if (loading && !dashboardData) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-10 w-10 text-rose-500 animate-spin" />
          <p className="text-sm font-medium text-slate-500">Compiling Branch Analytics Ledger...</p>
        </div>
      </div>
    );
  }

  if (error && !dashboardData) {
    return (
      <div className="flex items-center justify-center h-[70vh]">
        <div className="flex flex-col items-center gap-4 max-w-md text-center p-6 border rounded-2xl bg-white dark:bg-slate-950 dark:border-slate-800 shadow-sm animate-in fade-in duration-300">
          <div className="h-12 w-12 rounded-full bg-rose-50 dark:bg-rose-950/20 flex items-center justify-center text-rose-500 mb-2 font-bold text-xl shrink-0">
            !
          </div>
          <h3 className="text-md font-bold text-slate-850 dark:text-white">Branch Data Interrupted</h3>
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

  // Derive dynamic dashboard KPIs
  const kpis = dashboardData.kpis || {};
  const totalRevenueEUR = Math.round((kpis.gross_revenue || 0) / 90);
  const totalProfitEUR = Math.round((kpis.operating_profit || 0) / 90);
  const totalOrdersVal = kpis.active_orders || 0;
  const totalCustomersVal = kpis.managed_accounts || 0;
  const totalCollectionsEUR = Math.round((kpis.collections_recovered || 0) / 90);
  const totalStockEUR = Math.round((kpis.physical_stock_valuation || 0) / 90);

  // Format Recharts datasets
  const branches = (dashboardData.reports?.regional_branch_ledger_records || []).map((row: any) => ({
    branch: row.branch_hub || 'Unnamed branch',
    branchCode: row.location_code || 'N/A',
    revenue: Math.round((row.revenue_closed || 0) / 90),
    profit: Math.round((row.operating_profit || 0) / 90),
    collections: Math.round((row.recovery_amount || 0) / 90),
    stockValue: Math.round((row.physical_stock_asset || 0) / 90),
    manager: row.manager || 'Regional Admin',
    activeOrders: row.active_orders || 0,
    managedAccounts: row.managed_accounts || 0,
    departments: (row.departments || []).map((d: any) => ({
      name: d.name || 'Dept',
      revenue: Math.round((d.revenue || 0) / 90)
    }))
  }));

  // Heatmap rows
  const heatmapRows = dashboardData.reports?.monthly_revenue_velocity_heatmap || [];
  const monthLabels = heatmapRows[0]?.months?.map((m: any) => m.month) || [];

  // Branch summaries
  const locationLedger = dashboardData.reports?.location_ledger_summaries || [];

  const selectedBranch = branches.find((b: any) => b.branch === selectedBranchName);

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
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Branch Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-left flex items-center gap-2">
            <Building2 className="h-8 w-8 text-rose-500" />
            Branch Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-left">
            Compare operations, sales totals, local asset valuations, and departments across regional branches.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
          <Button variant="outline" size="sm" onClick={loadData} className="gap-2 border-slate-200">
            <RefreshCw className="h-4 w-4" /> Reload Data
          </Button>
          <Button variant="outline" size="sm" onClick={handleResetFilters} className="border-slate-200">
            Reset Filters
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
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleResetFilters} 
            className="h-7 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            Reset Filters
          </Button>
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

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Gross Revenue</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{formatCurrency(totalRevenueEUR)}</div>
            <div className="text-[10px] text-emerald-500 font-medium">All regional operations</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Operating Profit</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{formatCurrency(totalProfitEUR)}</div>
            <div className="text-[10px] text-emerald-500 font-medium">Avg margin {totalRevenueEUR > 0 ? (totalProfitEUR/totalRevenueEUR * 100).toFixed(0) : 0}%</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Active Orders</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{totalOrdersVal.toLocaleString()}</div>
            <div className="text-[10px] text-blue-500 font-medium">Processed client orders</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Managed Accounts</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{totalCustomersVal}</div>
            <div className="text-[10px] text-purple-500 font-medium">Unique billing debtors</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Collections recovered</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{formatCurrency(totalCollectionsEUR)}</div>
            <div className="text-[10px] text-emerald-500 font-medium">Cleared ledger bank wires</div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900 text-left">
          <CardContent className="p-4 space-y-1">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Physical stock valuation</div>
            <div className="text-lg font-bold text-slate-955 dark:text-white mt-1">{formatCurrency(totalStockEUR)}</div>
            <div className="text-[10px] text-amber-500 font-medium">Warehouse asset valuations</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Branch Comparisons BarChart (Span 2) */}
        <Card className="lg:col-span-2 border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Operational Outlays by Location</CardTitle>
            <CardDescription>Direct comparative analysis of revenue vs operating profit vs physical stock holding values</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branches}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="branch" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `€${(val/1000).toFixed(0)}k`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px' }}
                  formatter={(value: any) => formatCurrency(value)}
                />
                <Legend />
                <Bar dataKey="revenue" name="Sales Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Operating Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="stockValue" name="Asset Stock" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Regional Performance Share Pie */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Regional Market Shares</CardTitle>
            <CardDescription>Branch share contributions to company revenue turnover</CardDescription>
          </CardHeader>
          <CardContent className="h-[210px] flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={branches}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="revenue"
                >
                  {branches.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any) => formatCurrency(val)}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
              <span className="text-lg font-bold">Branch</span>
              <span className="text-[10px] text-slate-500 font-semibold">Share</span>
            </div>
          </CardContent>
          <div className="px-6 pb-6 space-y-1.5 text-xs text-left">
            {branches.map((entry, idx) => (
              <div key={entry.branch} className="flex justify-between items-center">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="text-slate-650 dark:text-slate-350 truncate font-semibold">{entry.branch}</span>
                </div>
                <span className="font-bold font-mono text-slate-700 dark:text-slate-300">
                  {totalRevenueEUR > 0 ? ((entry.revenue / totalRevenueEUR) * 100).toFixed(1) : 0}%
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Revenue Heatmap Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Monthly Revenue Velocity Heatmap</CardTitle>
            <CardDescription>Color intensity shows branch performance level relative to target (Index 0-100)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-left">
            {heatmapRows.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                No monthly sales targets records available.
              </div>
            ) : (
              <>
                <div 
                  className="grid gap-2 text-center text-[10px] font-bold text-slate-500 border-b border-slate-200 dark:border-slate-800 pb-2 uppercase tracking-wider"
                  style={{ gridTemplateColumns: `minmax(140px, 2fr) repeat(${monthLabels.length}, 1fr)` }}
                >
                  <div className="text-left">Branch Location</div>
                  {monthLabels.map((lbl: string) => (
                    <div key={lbl}>{lbl}</div>
                  ))}
                </div>
                {heatmapRows.map((row: any) => (
                  <div 
                    key={row.branch} 
                    className="grid gap-2 items-center text-xs"
                    style={{ gridTemplateColumns: `minmax(140px, 2fr) repeat(${monthLabels.length}, 1fr)` }}
                  >
                    <div className="text-left font-bold text-slate-800 dark:text-slate-300 truncate">{row.branch}</div>
                    {row.months.map((m: any, idx: number) => (
                      <div 
                        key={idx}
                        className="py-2 rounded font-mono font-bold transition-all text-center" 
                        style={{ 
                          backgroundColor: `rgba(59, 130, 246, ${m.index_0_100 / 100})`,
                          color: m.index_0_100 > 60 ? '#fff' : '#1e293b'
                        }}
                      >
                        {Math.round(m.index_0_100)}%
                      </div>
                    ))}
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        {/* Informative Alert / Context */}
        <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="text-left">
            <CardTitle className="text-sm font-bold uppercase tracking-wider">Location Ledger Summaries</CardTitle>
            <CardDescription>Active branch operational setups</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 text-xs text-left max-h-[300px] overflow-y-auto pr-1">
            {locationLedger.length === 0 ? (
              <div className="py-12 text-center text-slate-500 font-semibold">
                No location details registered.
              </div>
            ) : (
              locationLedger.map((b: any) => (
                <div key={b.org_id} className="flex items-start justify-between border-b border-slate-100 dark:border-slate-850 pb-2.5 gap-2">
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-850 dark:text-white leading-normal">{b.branch}</div>
                    <div className="text-[10px] text-slate-500 font-semibold">Manager: {b.manager || 'Regional Admin'}</div>
                    {b.address && <div className="text-[9px] text-slate-400 font-mono mt-0.5">{b.address}</div>}
                  </div>
                  <Badge variant="outline" className="font-mono text-[9px] font-bold border-primary/20 text-primary uppercase shrink-0">
                    {b.store_code || 'BR-GEN'}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Branch Table with Department Drill Down */}
      <Card className="border-slate-200 dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="text-left">
          <CardTitle className="text-sm font-bold uppercase tracking-wider">Regional Branch Ledger Records</CardTitle>
          <CardDescription>Click a row to load the departments list and managerial revenue shares.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/40">
                <TableRow>
                  <TableHead className="pl-6 text-left">Branch Hub</TableHead>
                  <TableHead className="text-left">Location Code</TableHead>
                  <TableHead className="text-right">Revenue Closed</TableHead>
                  <TableHead className="text-right">Operating Profit</TableHead>
                  <TableHead className="text-right">Recovery Amount</TableHead>
                  <TableHead className="text-right">Physical Stock Asset</TableHead>
                  <TableHead className="pr-6 text-center w-[150px]">Inspection</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-500 font-semibold">
                      No active branches performance records registered.
                    </TableCell>
                  </TableRow>
                ) : (
                  branches.map((b) => (
                    <TableRow 
                      key={b.branch}
                      className="hover:bg-slate-50 dark:hover:bg-slate-850/50 cursor-pointer"
                      onClick={() => setSelectedBranchName(b.branch)}
                    >
                      <TableCell className="pl-6 font-bold text-slate-805 dark:text-white text-left">{b.branch}</TableCell>
                      <TableCell className="font-mono text-xs font-bold text-slate-500 text-left">{b.branchCode}</TableCell>
                      <TableCell className="text-right font-bold text-primary">{formatCurrency(b.revenue)}</TableCell>
                      <TableCell className="text-right text-emerald-600 font-bold">{formatCurrency(b.profit)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(b.collections)}</TableCell>
                      <TableCell className="text-right font-medium text-slate-500">{formatCurrency(b.stockValue)}</TableCell>
                      <TableCell className="pr-6 text-center" onClick={(e) => e.stopPropagation()}>
                        <Button 
                          variant="outline" 
                          size="xs" 
                          onClick={() => setSelectedBranchName(b.branch)}
                          className="h-7 text-[10px] font-bold border-slate-200"
                        >
                          Departments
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

      {/* Department Drill down dialog */}
      <Dialog open={!!selectedBranchName} onOpenChange={(open) => !open && setSelectedBranchName(null)}>
        <DialogContent className="max-w-xl dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader className="text-left">
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              <span>Branch Inspection: {selectedBranchName}</span>
            </DialogTitle>
            <DialogDescription>
              Departmental breakdown and manager ledger setups.
            </DialogDescription>
          </DialogHeader>

          {selectedBranch && (
            <div className="space-y-4 pt-2 text-sm">
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-855 p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-left">
                <div>
                  <span className="text-slate-500 font-semibold uppercase">Regional Manager</span>
                  <div className="font-bold text-slate-850 dark:text-white text-sm mt-0.5">{selectedBranch.manager || 'Regional Admin'}</div>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold uppercase">Hub Code</span>
                  <div className="font-mono font-bold text-slate-850 dark:text-white text-sm mt-0.5">{selectedBranch.branchCode}</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 text-left">Departmental Contribution Margin</h4>
                <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                  {selectedBranch.departments.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Standard warehouse and retail departments operate inside this hub.
                    </div>
                  ) : (
                    <Table>
                      <TableHeader className="bg-slate-50 dark:bg-slate-800">
                        <TableRow>
                          <TableHead className="pl-4 text-left">Department Name</TableHead>
                          <TableHead className="text-right pr-4">Closed Sales Revenue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedBranch.departments.map((dept: any, idx: number) => (
                          <TableRow key={idx}>
                            <TableCell className="font-semibold text-xs pl-4 text-left">{dept.name}</TableCell>
                            <TableCell className="text-right text-xs font-bold text-primary pr-4">{formatCurrency(dept.revenue)}</TableCell>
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
