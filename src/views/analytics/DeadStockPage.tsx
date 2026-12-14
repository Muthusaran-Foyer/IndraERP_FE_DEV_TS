import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { AlertTriangle, Package, DollarSign, Clock, Home, ChevronRight, Filter, Calendar, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const mockDeadStockData = [
  { id: 1, sku: 'SKU-001', category: 'Raw Material', lastSale: '2025-01-15', stock: 154, value: 4500, daysStagnant: 180 },
  { id: 2, sku: 'SKU-099', category: 'Finished Goods', lastSale: '2025-03-10', stock: 20, value: 1200, daysStagnant: 120 },
  { id: 3, sku: 'SKU-243', category: 'Components', lastSale: '2024-11-20', stock: 500, value: 8500, daysStagnant: 210 },
  { id: 4, sku: 'SKU-551', category: 'Spare Parts', lastSale: '2025-02-01', stock: 8, value: 300, daysStagnant: 150 },
];

const agingData = [
  { range: '90-120 days', count: 12 },
  { range: '121-180 days', count: 8 },
  { range: '181-365 days', count: 5 },
  { range: '365+ days', count: 2 },
];

export default function DeadStockPage() {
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
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('INR');

  const formatCurrency = (val: number | string | undefined | null) => {
    if (val === undefined || val === null) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const num = typeof val === 'string' ? parseFloat(val.replace(/[^0-9.-]+/g, '')) : Number(val);
    if (isNaN(num)) return `${displayCurrency === 'EUR' ? '€' : '₹'}0`;
    const converted = displayCurrency === 'EUR' ? (num / 90) : num;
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
  };

  const totalValue = mockDeadStockData.reduce((acc, item) => acc + item.value, 0);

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
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Dead Stock</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 text-left">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
            Dead Stock Identification
          </h1>
        </div>
      </div>

      {/* Dynamic Filters Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3 text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-rose-500" />
            <span className="text-xs font-bold uppercase tracking-wider">Dashboard Filters</span>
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
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleResetFilters} 
              className="h-7 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Reset Filters
            </Button>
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
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: 'Total Dead Stock Value', value: formatCurrency(totalValue), icon: DollarSign, color: 'text-rose-600' },
          { title: 'Stagnant SKUs', value: mockDeadStockData.length, icon: Package, color: 'text-orange-600' },
          { title: 'Avg. Days Unsold', value: '165 Days', icon: Clock, color: 'text-amber-600' },
          { title: 'Critical Risk', value: '2 Items', icon: AlertTriangle, color: 'text-red-600' },
        ].map((stat, i) => (
          <Card key={i} className="dark:bg-slate-900 dark:border-slate-800">
            <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
              <CardTitle className="text-sm font-medium dark:text-slate-400">{stat.title}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent className="text-left">
              <div className="text-2xl font-bold dark:text-white">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 dark:bg-slate-900 dark:border-slate-800">
          <CardHeader className="text-left">
            <CardTitle className="dark:text-white">Dead Stock Inventory List</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Last Sale</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Risk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mockDeadStockData.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono">{item.sku}</TableCell>
                    <TableCell>{item.category}</TableCell>
                    <TableCell>{item.lastSale}</TableCell>
                    <TableCell>{item.stock}</TableCell>
                    <TableCell>{formatCurrency(item.value)}</TableCell>
                    <TableCell>
                      <Badge variant={item.daysStagnant > 200 ? 'destructive' : 'secondary'}>
                        {item.daysStagnant > 200 ? 'Critical' : 'Warning'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="dark:text-white">Aging Analysis</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
             <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
                <XAxis dataKey="range" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill="#fb923c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
