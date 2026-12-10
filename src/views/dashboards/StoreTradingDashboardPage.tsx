import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Briefcase,
  Store as StoreIcon,
  Layers,
  FileText,
  ShoppingCart,
  Truck,
  Receipt,
  Package,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Users,
  Building2,
  Warehouse,
  RefreshCw,
  Calendar,
  ExternalLink,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type ModuleScope = 'all' | 'trading' | 'store';
type PeriodRange = 'this_month' | 'this_quarter' | 'this_year';

interface WorkflowStage {
  stage: string;
  trading: number;
  store: number;
  tradingValue: string;
  storeValue: string;
  routeTrading: string;
  routeStore: string;
}

interface ApprovalExceptionItem {
  id: string;
  docNo: string;
  module: 'Trading' | 'Store';
  docType: string;
  party: string;
  amount: string;
  status: 'Pending Approval' | 'Overdue' | 'Stock Alert' | 'Discrepancy';
  age: string;
  route: string;
}

interface PartySummary {
  name: string;
  code: string;
  module: 'Trading' | 'Store' | 'Both';
  orders: number;
  volume: string;
  onTimePct: number;
  trend: number;
}

const PERIOD_MULTIPLIER: Record<PeriodRange, number> = {
  this_month: 0.28,
  this_quarter: 0.62,
  this_year: 1,
};

const WORKFLOW_PIPELINE: WorkflowStage[] = [
  {
    stage: 'Enquiries',
    trading: 142,
    store: 198,
    tradingValue: '€ 1.85M',
    storeValue: '€ 1.42M',
    routeTrading: '/trading/enquiry',
    routeStore: '/store/enquiry',
  },
  {
    stage: 'RFQs Sent',
    trading: 118,
    store: 164,
    tradingValue: '€ 1.60M',
    storeValue: '€ 1.21M',
    routeTrading: '/trading/rfq',
    routeStore: '/store/rfq',
  },
  {
    stage: 'Customer Offers',
    trading: 94,
    store: 138,
    tradingValue: '€ 1.38M',
    storeValue: '€ 1.08M',
    routeTrading: '/trading/customer-offer',
    routeStore: '/store/customer-offer',
  },
  {
    stage: 'Customer Orders',
    trading: 76,
    store: 112,
    tradingValue: '€ 1.19M',
    storeValue: '€ 940K',
    routeTrading: '/trading/customer-order',
    routeStore: '/store/order',
  },
  {
    stage: 'Shipments',
    trading: 64,
    store: 96,
    tradingValue: '€ 1.02M',
    storeValue: '€ 815K',
    routeTrading: '/trading/shipment-details',
    routeStore: '/store/shipment',
  },
  {
    stage: 'Invoices',
    trading: 58,
    store: 89,
    tradingValue: '€ 945K',
    storeValue: '€ 768K',
    routeTrading: '/trading/invoice-one-one',
    routeStore: '/store/invoice',
  },
];

const MONTHLY_VOLUME_TREND = [
  { month: 'Jan', trading: 165, store: 132 },
  { month: 'Feb', trading: 182, store: 148 },
  { month: 'Mar', trading: 210, store: 164 },
  { month: 'Apr', trading: 198, store: 179 },
  { month: 'May', trading: 234, store: 195 },
  { month: 'Jun', trading: 248, store: 212 },
  { month: 'Jul', trading: 229, store: 204 },
  { month: 'Aug', trading: 262, store: 228 },
  { month: 'Sep', trading: 278, store: 241 },
  { month: 'Oct', trading: 295, store: 256 },
  { month: 'Nov', trading: 312, store: 274 },
  { month: 'Dec', trading: 334, store: 289 },
];

const STORE_WAREHOUSE_STOCK = [
  { name: 'Hamburg Central Hub', skus: 412, valueEur: 485000, utilization: 84, color: '#10b981' },
  { name: 'Rotterdam Bonded Store', skus: 286, valueEur: 342000, utilization: 76, color: '#0ea5e9' },
  { name: 'Mumbai West Godown', skus: 318, valueEur: 268000, utilization: 69, color: '#6366f1' },
  { name: 'Chennai Cold & Dry', skus: 194, valueEur: 175000, utilization: 61, color: '#f59e0b' },
];

const YEP_RECONCILIATION_METRICS = [
  { label: 'Goods Inward (GI)', count: 124, value: '€ 612,400', status: 'Healthy', route: '/store/gi' },
  { label: 'Inter-Store Transfers', count: 38, value: '€ 148,200', status: 'In Transit: 6', route: '/store/transfer' },
  { label: 'Store Reconciliations', count: 19, value: '98.6% Match', status: '2 Variance', route: '/store/reconciliation' },
  { label: 'Stock Adjustments', count: 14, value: '-€ 4,850', status: 'Audited', route: '/store/stock-adjustment' },
  { label: 'YEP Closing Cycles', count: 4, value: '€ 1.27M Stock', status: 'Q4 Active', route: '/store/yep' },
];

const TOP_CUSTOMERS: PartySummary[] = [
  { name: 'Nordic Fresh Foods GmbH', code: 'CUST-1042', module: 'Trading', orders: 28, volume: '€ 318,400', onTimePct: 96, trend: 12.4 },
  { name: 'EuroMart Retail Group', code: 'CUST-1089', module: 'Store', orders: 41, volume: '€ 274,900', onTimePct: 94, trend: 8.7 },
  { name: 'Rheinland Agro Imports', code: 'CUST-1104', module: 'Both', orders: 23, volume: '€ 241,200', onTimePct: 91, trend: 5.2 },
  { name: 'Bavaria Spice & Grain AG', code: 'CUST-1156', module: 'Trading', orders: 19, volume: '€ 198,600', onTimePct: 89, trend: -2.1 },
  { name: 'Metro Cash & Carry DE', code: 'CUST-1201', module: 'Store', orders: 34, volume: '€ 186,300', onTimePct: 97, trend: 15.8 },
];

const TOP_SUPPLIERS: PartySummary[] = [
  { name: 'Deccan Botanicals Pvt Ltd', code: 'SUP-2018', module: 'Both', orders: 36, volume: '€ 294,500', onTimePct: 95, trend: 9.6 },
  { name: 'Malabar Export House', code: 'SUP-2044', module: 'Trading', orders: 24, volume: '€ 252,100', onTimePct: 92, trend: 6.3 },
  { name: 'Alpen Pack & Logistics', code: 'SUP-2071', module: 'Store', orders: 31, volume: '€ 208,800', onTimePct: 98, trend: 11.2 },
  { name: 'Gujarat Agri Commodities', code: 'SUP-2109', module: 'Trading', orders: 18, volume: '€ 176,400', onTimePct: 87, trend: -3.4 },
  { name: 'Kochi Marine & Spices', code: 'SUP-2135', module: 'Store', orders: 22, volume: '€ 164,900', onTimePct: 93, trend: 4.9 },
];

const PENDING_APPROVALS_EXCEPTIONS: ApprovalExceptionItem[] = [
  {
    id: 'exc-1',
    docNo: 'TRD-CO-2026-084',
    module: 'Trading',
    docType: 'Customer Order',
    party: 'Nordic Fresh Foods GmbH',
    amount: '€ 64,200',
    status: 'Pending Approval',
    age: '4h ago',
    route: '/trading/customer-order',
  },
  {
    id: 'exc-2',
    docNo: 'STR-PO-2026-119',
    module: 'Store',
    docType: 'Purchase Order',
    party: 'Deccan Botanicals Pvt Ltd',
    amount: '€ 41,850',
    status: 'Pending Approval',
    age: '1d ago',
    route: '/store/purchase-order',
  },
  {
    id: 'exc-3',
    docNo: 'TRD-SHP-2026-052',
    module: 'Trading',
    docType: 'Shipment Details',
    party: 'Malabar Export House',
    amount: '€ 88,400',
    status: 'Overdue',
    age: '3d overdue',
    route: '/trading/shipment-details',
  },
  {
    id: 'exc-4',
    docNo: 'STR-REC-2026-019',
    module: 'Store',
    docType: 'Store Reconciliation',
    party: 'Hamburg Central Hub',
    amount: '-€ 2,140',
    status: 'Discrepancy',
    age: '2d ago',
    route: '/store/reconciliation',
  },
  {
    id: 'exc-5',
    docNo: 'STR-STK-0412',
    module: 'Store',
    docType: 'Low Stock Alert',
    party: 'Cardamom Green 8mm (50kg)',
    amount: '18 Bags Left',
    status: 'Stock Alert',
    age: 'Today',
    route: '/store/yep',
  },
  {
    id: 'exc-6',
    docNo: 'TRD-INV-2026-071',
    module: 'Trading',
    docType: 'One-One Invoice',
    party: 'Rheinland Agro Imports',
    amount: '€ 52,900',
    status: 'Pending Approval',
    age: '6h ago',
    route: '/trading/invoice-one-one',
  },
];

export default function StoreTradingDashboardPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();

  const [scope, setScope] = useState<ModuleScope>('all');
  const [period, setPeriod] = useState<PeriodRange>('this_year');
  const [partyTab, setPartyTab] = useState<'customers' | 'suppliers'>('customers');
  const [exceptionFilter, setExceptionFilter] = useState<'all' | 'Trading' | 'Store'>('all');

  const scale = PERIOD_MULTIPLIER[period];

  const scaledPipeline = useMemo(
    () =>
      WORKFLOW_PIPELINE.map((item) => {
        const trading = Math.max(1, Math.round(item.trading * scale));
        const store = Math.max(1, Math.round(item.store * scale));
        return {
          ...item,
          trading,
          store,
          total: scope === 'trading' ? trading : scope === 'store' ? store : trading + store,
        };
      }),
    [scale, scope]
  );

  const kpiCards = useMemo(() => {
    const tEnq = Math.round(142 * scale);
    const sEnq = Math.round(198 * scale);
    const tOrd = Math.round(76 * scale);
    const sOrd = Math.round(112 * scale);
    const tShp = Math.round(64 * scale);
    const sShp = Math.round(96 * scale);
    const tInv = Math.round(58 * scale);
    const sInv = Math.round(89 * scale);

    const pickCount = (t: number, s: number) =>
      scope === 'trading' ? t : scope === 'store' ? s : t + s;

    return [
      {
        title: 'Total Enquiries',
        value: pickCount(tEnq, sEnq).toLocaleString(),
        tradingCount: tEnq,
        storeCount: sEnq,
        growth: '+14.2%',
        positive: true,
        icon: FileText,
        accent: 'text-blue-600 bg-blue-500/10 border-blue-500/20',
      },
      {
        title: 'Active Orders',
        value: pickCount(tOrd, sOrd).toLocaleString(),
        tradingCount: tOrd,
        storeCount: sOrd,
        growth: '+9.8%',
        positive: true,
        icon: ShoppingCart,
        accent: 'text-indigo-600 bg-indigo-500/10 border-indigo-500/20',
      },
      {
        title: 'Shipments in Flow',
        value: pickCount(tShp, sShp).toLocaleString(),
        tradingCount: tShp,
        storeCount: sShp,
        growth: '+6.4%',
        positive: true,
        icon: Truck,
        accent: 'text-amber-600 bg-amber-500/10 border-amber-500/20',
      },
      {
        title: 'Invoices & Billing',
        value: pickCount(tInv, sInv).toLocaleString(),
        tradingCount: tInv,
        storeCount: sInv,
        growth: '+11.5%',
        positive: true,
        icon: Receipt,
        accent: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20',
      },
      {
        title: 'Store Stock Valuation',
        value: '€ 1.27M',
        tradingCount: null,
        storeCount: 1210,
        storeLabel: '1,210 SKUs',
        growth: '+4.1%',
        positive: true,
        icon: Warehouse,
        accent: 'text-teal-600 bg-teal-500/10 border-teal-500/20',
      },
      {
        title: 'Pending Approvals & Alerts',
        value: PENDING_APPROVALS_EXCEPTIONS.filter((e) =>
          scope === 'all' ? true : e.module.toLowerCase() === scope
        ).length.toString(),
        tradingCount: PENDING_APPROVALS_EXCEPTIONS.filter((e) => e.module === 'Trading').length,
        storeCount: PENDING_APPROVALS_EXCEPTIONS.filter((e) => e.module === 'Store').length,
        growth: '-2 vs last wk',
        positive: true,
        icon: ShieldAlert,
        accent: 'text-rose-600 bg-rose-500/10 border-rose-500/20',
      },
    ];
  }, [scale, scope]);

  const filteredParties = useMemo(() => {
    const list = partyTab === 'customers' ? TOP_CUSTOMERS : TOP_SUPPLIERS;
    if (scope === 'all') return list;
    return list.filter(
      (p) => p.module === 'Both' || p.module.toLowerCase() === scope
    );
  }, [partyTab, scope]);

  const filteredExceptions = useMemo(() => {
    return PENDING_APPROVALS_EXCEPTIONS.filter((item) => {
      if (scope !== 'all' && item.module.toLowerCase() !== scope) return false;
      if (exceptionFilter !== 'all' && item.module !== exceptionFilter) return false;
      return true;
    });
  }, [scope, exceptionFilter]);

  const totalStockEur = STORE_WAREHOUSE_STOCK.reduce((acc, w) => acc + w.valueEur, 0);

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
        <div className="flex items-start gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ backgroundColor: primaryColor || '#2563eb' }}
          >
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                Store & Trading Operations Dashboard
              </h1>
              <Badge variant="outline" className="text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                Design Preview
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Unified view of Trading 1-to-1 lifecycles, Store inventory & YEP movements, top partners, and pending approvals.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Scope Segmented Control */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
            {(
              [
                { id: 'all', label: 'All (Store + Trading)', icon: Layers },
                { id: 'trading', label: 'Trading', icon: Briefcase },
                { id: 'store', label: 'Store', icon: StoreIcon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setScope(opt.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Period Selector */}
          <div className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 h-9">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodRange)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="this_month">This Month</option>
              <option value="this_quarter">This Quarter</option>
              <option value="this_year">This Year (YTD)</option>
            </select>
          </div>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.title}
              className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md transition-shadow"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className={cn('w-9 h-9 rounded-xl border flex items-center justify-center', card.accent)}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full',
                      card.positive
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    )}
                  >
                    {card.positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {card.growth}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.title}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 tracking-tight">
                  {card.value}
                </p>

                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  {card.tradingCount !== null && (scope === 'all' || scope === 'trading') && (
                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                      Trading: {card.tradingCount}
                    </span>
                  )}
                  {(scope === 'all' || scope === 'store') && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Store: {card.storeLabel || card.storeCount}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row: Workflow Pipeline Comparison + Monthly Volume Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Trading vs Store Workflow Pipeline
                </CardTitle>
                <CardDescription className="text-xs">
                  Document counts across Enquiry, RFQ, Offer, Order, Shipment, and Invoice stages
                </CardDescription>
              </div>
              <Badge variant="secondary" className="text-[11px] font-semibold">
                6 Stages
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scaledPipeline} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(scope === 'all' || scope === 'trading') && (
                    <Bar dataKey="trading" name="Trading" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  )}
                  {(scope === 'all' || scope === 'store') && (
                    <Bar dataKey="store" name="Store" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  Monthly Order & Billing Trend (€K)
                </CardTitle>
                <CardDescription className="text-xs">
                  Side-by-side revenue progression for Trading & Store
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={MONTHLY_VOLUME_TREND} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tradingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="storeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(scope === 'all' || scope === 'trading') && (
                    <Area
                      type="monotone"
                      dataKey="trading"
                      name="Trading (€K)"
                      stroke="#6366f1"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#tradingGrad)"
                    />
                  )}
                  {(scope === 'all' || scope === 'store') && (
                    <Area
                      type="monotone"
                      dataKey="store"
                      name="Store (€K)"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#storeGrad)"
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Store Stock / Inventory & YEP Metrics + Quick Stage Links */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Store Stock & Warehouse Valuation */}
        <Card className="xl:col-span-5 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Package className="w-4 h-4 text-teal-600" />
                  Store Stock & Warehouse Breakdown
                </CardTitle>
                <CardDescription className="text-xs">
                  Inventory valuation across active godowns & bonded stores
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/store/yep')}
                className="h-7 text-xs gap-1"
              >
                Open YEP <ExternalLink className="w-3 h-3" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-center">
              <div className="sm:col-span-2 h-[170px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={STORE_WAREHOUSE_STOCK}
                      dataKey="valueEur"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {STORE_WAREHOUSE_STOCK.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any) => `€ ${Number(val).toLocaleString()}`}
                      contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="sm:col-span-3 space-y-2.5">
                {STORE_WAREHOUSE_STOCK.map((wh) => {
                  const pct = Math.round((wh.valueEur / totalStockEur) * 100);
                  return (
                    <div key={wh.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: wh.color }} />
                          {wh.name}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          € {(wh.valueEur / 1000).toFixed(0)}K ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${wh.utilization}%`, backgroundColor: wh.color }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>{wh.skus} Active SKUs</span>
                        <span>Capacity {wh.utilization}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* YEP, GI, Transfer & Reconciliation Summary */}
        <Card className="xl:col-span-4 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-600" />
              Store Inventory & YEP Movements
            </CardTitle>
            <CardDescription className="text-xs">
              Goods Inward, Transfers, Adjustments & Year-End Processing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {YEP_RECONCILIATION_METRICS.map((item) => (
              <div
                key={item.label}
                onClick={() => navigate(item.route)}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">{item.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.count} records • {item.value}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                >
                  {item.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Quick Navigation Stage Matrix */}
        <Card className="xl:col-span-3 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100">
              Quick Module Jump
            </CardTitle>
            <CardDescription className="text-xs">
              Open Trading or Store workflows directly
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {scaledPipeline.map((stage) => (
              <div
                key={stage.stage}
                className="flex items-center justify-between p-2 rounded-xl border border-slate-100 dark:border-slate-800 text-xs"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200">{stage.stage}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => navigate(stage.routeTrading)}
                    className="px-2 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 font-semibold text-[11px] cursor-pointer"
                  >
                    Trading ({stage.trading})
                  </button>
                  <button
                    onClick={() => navigate(stage.routeStore)}
                    className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 font-semibold text-[11px] cursor-pointer"
                  >
                    Store ({stage.store})
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Top Customers/Suppliers + Pending Approvals & Exceptions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Top Customers & Suppliers */}
        <Card className="xl:col-span-6 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  {partyTab === 'customers' ? (
                    <Users className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Building2 className="w-4 h-4 text-indigo-600" />
                  )}
                  Top {partyTab === 'customers' ? 'Customers' : 'Suppliers'}
                </CardTitle>
                <CardDescription className="text-xs">
                  Highest volume partners across Trading and Store
                </CardDescription>
              </div>
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                <button
                  onClick={() => setPartyTab('customers')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors',
                    partyTab === 'customers'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  Customers
                </button>
                <button
                  onClick={() => setPartyTab('suppliers')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors',
                    partyTab === 'suppliers'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  Suppliers
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                    <th className="pb-2 font-semibold">Partner</th>
                    <th className="pb-2 font-semibold">Module</th>
                    <th className="pb-2 font-semibold text-right">Orders</th>
                    <th className="pb-2 font-semibold text-right">Volume</th>
                    <th className="pb-2 font-semibold text-right">On-Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredParties.map((party) => (
                    <tr key={party.code} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-2">
                        <p className="font-semibold text-slate-800 dark:text-slate-100">{party.name}</p>
                        <p className="text-[10px] text-slate-400">{party.code}</p>
                      </td>
                      <td className="py-2.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] font-semibold',
                            party.module === 'Trading'
                              ? 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20'
                              : party.module === 'Store'
                              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                              : 'bg-sky-500/10 text-sky-600 border-sky-500/20'
                          )}
                        >
                          {party.module === 'Both' ? 'Trading + Store' : party.module}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                        {party.orders}
                      </td>
                      <td className="py-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        {party.volume}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {party.onTimePct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Pending Approvals & Exceptions */}
        <Card className="xl:col-span-6 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Pending Approvals & Exceptions
                </CardTitle>
                <CardDescription className="text-xs">
                  Actionable items requiring review across Store and Trading
                </CardDescription>
              </div>
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                {(['all', 'Trading', 'Store'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setExceptionFilter(tab)}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors',
                      exceptionFilter === tab
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    {tab === 'all' ? 'All' : tab}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {filteredExceptions.map((exc) => (
              <div
                key={exc.id}
                onClick={() => navigate(exc.route)}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{exc.docNo}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[10px] font-semibold',
                        exc.module === 'Trading'
                          ? 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20'
                          : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                      )}
                    >
                      {exc.module}
                    </Badge>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{exc.docType}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {exc.party} • <span className="font-semibold text-slate-700 dark:text-slate-200">{exc.amount}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-[10px] font-semibold gap-1',
                      exc.status === 'Pending Approval'
                        ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                        : exc.status === 'Overdue' || exc.status === 'Discrepancy'
                        ? 'bg-rose-500/10 text-rose-600 border-rose-500/20'
                        : 'bg-orange-500/10 text-orange-600 border-orange-500/20'
                    )}
                  >
                    {exc.status === 'Pending Approval' ? (
                      <Clock className="w-3 h-3" />
                    ) : exc.status === 'Stock Alert' ? (
                      <Package className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {exc.status}
                  </Badge>
                  <span className="text-[10px] text-slate-400 hidden sm:inline">{exc.age}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
