import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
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
  Warehouse, 
  RefreshCw, 
  Package, 
  AlertTriangle, 
  RotateCcw, 
  Clock, 
  Database,
  Filter,
  Calendar,
  DollarSign,
  Boxes,
  ShieldAlert,
  Eye,
  Layers,
  Home,
  ChevronRight,
  ArrowLeftRight
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const AGING_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444'];
const DEFAULT_EUR_TO_INR = 90;

interface CardMetric {
  value?: number;
  formatted?: string;
  count?: number;
  items_text?: string;
  subtitle?: string;
}

interface LocationItem {
  product_id: number;
  product_code: string;
  product_name: string;
  category: string;
  stock_quantity: number;
  unit_cost: number;
  total_valuation: number;
  formatted_valuation: string;
}

interface LocationData {
  store_id: number;
  store_code: string;
  location_name: string;
  stock_valuation: number;
  formatted_stock_valuation: string;
  active_client_order_count: number;
  item_count: number;
  items: LocationItem[];
}

interface AgingItem {
  product_id: number;
  product_code: string;
  product_name: string;
  category: string;
  valuation: number;
  formatted_valuation: string;
}

interface AgingBucket {
  bucket_key: string;
  bucket_label: string;
  stock_value: number;
  formatted_stock_value: string;
  percentage: number;
  item_count: number;
  items: AgingItem[];
}

interface CategoryItem {
  product_id: number;
  product_code: string;
  product_name: string;
  stock_quantity: number;
  unit_cost: number;
  valuation: number;
  formatted_valuation: string;
}

interface CategoryValuation {
  category_id: number;
  category_name: string;
  stock_quantity: number;
  formatted_stock_quantity: string;
  stock_valuation: number;
  formatted_stock_valuation: string;
  percentage_share: number;
  item_count: number;
  items: CategoryItem[];
}

interface ReorderAlertItem {
  product_id: number;
  product_code: string;
  product_name: string;
  category: string;
  current_stock: number;
  reorder_level_rol: number;
  min_stock_level_msl: number;
  shortage_quantity: number;
  suggested_order_qty: number;
  unit_cost: number;
  estimated_procurement_cost: number;
  formatted_procurement_cost: string;
  urgency: string;
}

interface ExpiringBatchItem {
  batch_no: string;
  product_id: number;
  product_code: string;
  product_name: string;
  category: string;
  quantity: number;
  inward_date: string;
  expiry_date: string;
  days_until_expiry: number;
  unit_cost: number;
  at_risk_value: number;
  formatted_at_risk_value: string;
  status: string;
}

interface InventoryAnalyticsResponse {
  filters?: {
    start_date: string;
    end_date: string;
    type: string;
  };
  cards?: {
    current_stock_value?: CardMetric;
    available_stock?: CardMetric;
    reserved_stock?: CardMetric;
    dead_stock_value?: CardMetric;
    critical_reorders?: CardMetric;
    expiring_batches?: CardMetric;
  };
  stock_valuation_and_orders_by_location?: {
    title: string;
    subtitle: string;
    locations: LocationData[];
  };
  stock_aging_buckets?: {
    title: string;
    subtitle: string;
    buckets: AgingBucket[];
  };
  inventory_valuation_by_category?: {
    title: string;
    subtitle: string;
    categories: CategoryValuation[];
  };
  reorder_alerts_and_expiring_batches?: {
    title: string;
    subtitle: string;
    reorder_alerts?: {
      total_critical_items: number;
      items: ReorderAlertItem[];
    };
    expiring_batches?: {
      total_expiring_batches: number;
      batches: ExpiringBatchItem[];
    };
  };
}

interface UnifiedAlertItem {
  id: string;
  alert_type: 'Reorder Alert' | 'Expiring Batch';
  product_name: string;
  product_code: string;
  category: string;
  details: string;
  quantity: string;
  financial_impact: string;
  urgency: string;
}

const EMPTY_INVENTORY_DATA: InventoryAnalyticsResponse = {
  filters: { start_date: '', end_date: '', type: 'all' },
  cards: {
    current_stock_value: { value: 0, formatted: '0', subtitle: 'Asset Valuation' },
    available_stock: { count: 0, formatted: '0', items_text: '0 Pcs', subtitle: 'Ready in warehouses' },
    reserved_stock: { count: 0, formatted: '0', items_text: '0 Pcs', subtitle: 'Allocated for pending POs' },
    dead_stock_value: { value: 0, formatted: '0', subtitle: 'Unsold over 365 Days' },
    critical_reorders: { count: 0, formatted: '0', items_text: '0 Items', subtitle: 'Below minimum thresholds' },
    expiring_batches: { count: 0, formatted: '0', items_text: '0 Batches', subtitle: 'Expiring within 60 Days' }
  },
  stock_valuation_and_orders_by_location: {
    title: 'Stock Valuation & Orders by Warehouse Location',
    subtitle: 'Valuation vs active client order counts. Click any bar to inspect items in location.',
    locations: []
  },
  stock_aging_buckets: {
    title: 'Stock Aging Buckets',
    subtitle: 'Value breakdown of inventory hold times',
    buckets: []
  },
  inventory_valuation_by_category: {
    title: 'Inventory Valuation by Category',
    subtitle: 'Quantities currently held under major product lines',
    categories: []
  },
  reorder_alerts_and_expiring_batches: {
    title: 'Reorder Alerts & Expiring Batches',
    subtitle: 'Actionable notifications for procurement planning',
    reorder_alerts: { total_critical_items: 0, items: [] },
    expiring_batches: { total_expiring_batches: 0, batches: [] }
  }
};

export default function InventoryAnalyticsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<InventoryAnalyticsResponse>(EMPTY_INVENTORY_DATA);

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

  // Global Filters State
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

  // Location Items Modal state
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);

  // Product Ledger Modal state
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [selectedItemName, setSelectedItemName] = useState<string>('');
  const [ledgerData, setLedgerData] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  // Combined Alerts Table Pagination State
  const [alertsCurrentPage, setAlertsCurrentPage] = useState(1);
  const [alertsPageSize, setAlertsPageSize] = useState(10);
  const [activeAlertTab, setActiveAlertTab] = useState<'all' | 'reorder' | 'expiring'>('all');

  const loadData = async (isManualReload = false) => {
    setLoading(true);
    setError(null);
    if (isManualReload) {
      toast.loading('Refreshing inventory analytics...', { id: 'inventory-reload' });
    }
    try {
      const response = await apiClient.get<InventoryAnalyticsResponse>('/api/ml/InventoryAnalyticsAPIView/', {
        params: {
          start_date: startDate,
          end_date: endDate,
          type: bizType
        }
      });
      const data = (response as any)?.data || response;
      setAnalyticsData(data);
      setAlertsCurrentPage(1);
      if (isManualReload) {
        toast.success('Inventory analytics refreshed successfully', { id: 'inventory-reload' });
      }
    } catch (e) {
      console.error('Error fetching Inventory Analytics View:', e);
      const errMsg = (e as Error).message || 'Failed to fetch Inventory Analytics data';
      setError(errMsg);
      if (isManualReload) {
        toast.error(errMsg, { id: 'inventory-reload' });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate, bizType]);

  const handleResetFilters = () => {
    const { start, end } = getInitialDates();
    setBizType(defaultChannel);
    setDatePeriod('this_year');
    setStartDate(start);
    setEndDate(end);
    setAlertsCurrentPage(1);
  };

  // Fetch product ledger dynamically when selectedItemId changes
  useEffect(() => {
    const fetchLedger = async () => {
      if (!selectedItemId) {
        setLedgerData([]);
        return;
      }
      setLoadingLedger(true);
      try {
        const res = await apiClient.get<any>('/api/ml/ProductDrilldownView/', {
          params: {
            product_id: selectedItemId,
            page: 'ledger'
          }
        });
        const data = res?.data || res;
        setLedgerData(data.item_ledger || []);
      } catch (err) {
        console.error('Failed to load product ledger', err);
        setLedgerData([]);
      } finally {
        setLoadingLedger(false);
      }
    };
    fetchLedger();
  }, [selectedItemId]);



  const handleFetchLedger = async (productName: string) => {
    setSelectedItemName(productName);
    setLedgerModalOpen(true);
    setLoadingLedger(true);
    try {
      const response = await apiClient.get<any>('/api/ml/InventoryAnalyticsView/', {
        params: { product_name: productName }
      });
      const resData = (response as any)?.data || response;
      const ledger = resData?.item_ledger_history || resData?.ledger || [];
      setLedgerData(ledger);
    } catch (err) {
      console.error('Failed to load item ledger:', err);
      setLedgerData([]);
    } finally {
      setLoadingLedger(false);
    }
  };

  // Process data for charts and tables
  const cards = analyticsData.cards || {};
  const rawLocationData = analyticsData.stock_valuation_and_orders_by_location?.locations || [];
  const rawAgingBuckets = analyticsData.stock_aging_buckets?.buckets || [];
  const rawCategoryValuations = analyticsData.inventory_valuation_by_category?.categories || [];

  const locationData = useMemo(() => {
    return rawLocationData.map((loc) => ({
      ...loc,
      stock_valuation: displayCurrency === 'INR' ? (loc.stock_valuation || 0) * eurToInrRate : (loc.stock_valuation || 0)
    }));
  }, [rawLocationData, displayCurrency, eurToInrRate]);

  const agingBuckets = useMemo(() => {
    return rawAgingBuckets.map((b) => ({
      ...b,
      stock_value: displayCurrency === 'INR' ? (b.stock_value || 0) * eurToInrRate : (b.stock_value || 0)
    }));
  }, [rawAgingBuckets, displayCurrency, eurToInrRate]);

  const categoryValuations = useMemo(() => {
    return rawCategoryValuations.map((cat) => ({
      ...cat,
      stock_valuation: displayCurrency === 'INR' ? (cat.stock_valuation || 0) * eurToInrRate : (cat.stock_valuation || 0)
    }));
  }, [rawCategoryValuations, displayCurrency, eurToInrRate]);
  
  const reorderAlertsList = analyticsData.reorder_alerts_and_expiring_batches?.reorder_alerts?.items || [];
  const expiringBatchesList = analyticsData.reorder_alerts_and_expiring_batches?.expiring_batches?.batches || [];

  // Combine Reorder & Expiring Batches for tabbed table
  const combinedAlertsList: UnifiedAlertItem[] = [
    ...reorderAlertsList.map((item) => ({
      id: `reorder-${item.product_code || item.product_id}`,
      alert_type: 'Reorder Alert' as const,
      product_name: item.product_name,
      product_code: item.product_code,
      category: (item as any).category_name || item.category || 'General',
      details: `Stock on Hand (${item.current_stock ?? (item as any).stock_on_hand ?? 0}) below ROL (${item.reorder_level_rol})`,
      quantity: `${item.suggested_order_qty ?? (item as any).stock_on_hand ?? 0} Units`,
      financial_impact: formatCurrency(item.estimated_procurement_cost ?? (item as any).estimated_reorder_cost ?? item.formatted_procurement_cost),
      urgency: item.urgency || 'Critical'
    })),
    ...expiringBatchesList.map((batch) => ({
      id: `batch-${batch.batch_no}`,
      alert_type: 'Expiring Batch' as const,
      product_name: batch.product_name,
      product_code: batch.product_code || `Batch #${batch.batch_no}`,
      category: batch.category || 'Perishables',
      details: `Expires in ${batch.days_until_expiry} days (${batch.expiry_date})`,
      quantity: `${batch.quantity ?? (batch as any).quantity_at_risk ?? 0} Units`,
      financial_impact: formatCurrency(batch.at_risk_value ?? batch.formatted_at_risk_value),
      urgency: batch.status || (batch.days_until_expiry <= 30 ? 'Critical' : 'Medium')
    }))
  ];

  const filteredAlertsList = combinedAlertsList.filter((alert) => {
    if (activeAlertTab === 'reorder') return alert.alert_type === 'Reorder Alert';
    if (activeAlertTab === 'expiring') return alert.alert_type === 'Expiring Batch';
    return true;
  });

  const totalAlertItems = filteredAlertsList.length;
  const totalAlertPages = Math.max(1, Math.ceil(totalAlertItems / alertsPageSize));
  
  const paginatedAlerts = (() => {
    const startIndex = (alertsCurrentPage - 1) * alertsPageSize;
    return filteredAlertsList.slice(startIndex, startIndex + alertsPageSize);
  })();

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
            <span className="text-slate-900 dark:text-slate-200 font-semibold">Inventory Analytics</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Warehouse className="h-8 w-8 text-rose-500" />
            Inventory Analytics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Oversee stock availability, aging status of inventories, dead stock, and reorder levels.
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
              <p className="font-semibold text-sm">Failed to load inventory analytics data</p>
              <p className="text-xs opacity-90">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. KPI Cards Grid (Perfectly Aligned) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 items-stretch">
        {/* Card 1: Current Stock Value */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-emerald-500 to-teal-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Current Stock Value</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {formatCurrency(cards?.current_stock_value?.value ?? cards?.current_stock_value?.formatted)}
            </div>
            <p className="text-[10px] text-emerald-500 font-bold mt-1 truncate">
              {cards?.current_stock_value?.subtitle || 'Asset Valuation'}
            </p>
          </CardContent>
        </Card>

        {/* Card 2: Available Stock */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-blue-500 to-indigo-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Available Stock</CardTitle>
            <Package className="h-4 w-4 text-blue-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {cards?.available_stock?.items_text || `${cards?.available_stock?.formatted || 0} Pcs`}
            </div>
            <p className="text-[10px] text-blue-500 font-bold mt-1 truncate">
              {cards?.available_stock?.subtitle || 'Ready in warehouses'}
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Reserved Stock */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-amber-500 to-orange-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Reserved Stock</CardTitle>
            <Boxes className="h-4 w-4 text-amber-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {cards?.reserved_stock?.items_text || `${cards?.reserved_stock?.formatted || 0} Pcs`}
            </div>
            <p className="text-[10px] text-amber-500 font-bold mt-1 truncate">
              {cards?.reserved_stock?.subtitle || 'Allocated for pending POs'}
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Dead Stock Value */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-rose-500 to-pink-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Dead Stock Value</CardTitle>
            <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {formatCurrency(cards?.dead_stock_value?.value ?? cards?.dead_stock_value?.formatted)}
            </div>
            <p className="text-[10px] text-rose-500 font-bold mt-1 truncate">
              {cards?.dead_stock_value?.subtitle || 'Unsold over 365 Days'}
            </p>
          </CardContent>
        </Card>

        {/* Card 5: Critical Reorders */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-purple-500 to-violet-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Critical Reorders</CardTitle>
            <RotateCcw className="h-4 w-4 text-purple-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {cards?.critical_reorders?.items_text || `${cards?.critical_reorders?.count || 0} Items`}
            </div>
            <p className="text-[10px] text-purple-500 font-bold mt-1 truncate">
              {cards?.critical_reorders?.subtitle || 'Below minimum thresholds'}
            </p>
          </CardContent>
        </Card>

        {/* Card 6: Expiring Batches */}
        <Card className="relative overflow-hidden border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 group hover:shadow-md transition-all flex flex-col justify-between h-full">
          <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-pink-500 to-rose-500" />
          <CardHeader className="flex flex-row items-start justify-between pb-1 pt-4 px-4 space-y-0 text-left h-[44px]">
            <CardTitle className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight">Expiring Batches</CardTitle>
            <Clock className="h-4 w-4 text-pink-500 shrink-0 ml-1" />
          </CardHeader>
          <CardContent className="text-left px-4 pb-4 pt-1">
            <div className="text-xl font-black text-slate-900 dark:text-white truncate">
              {cards?.expiring_batches?.items_text || `${cards?.expiring_batches?.count || 0} Batches`}
            </div>
            <p className="text-[10px] text-pink-500 font-bold mt-1 truncate">
              {cards?.expiring_batches?.subtitle || 'Expiring within 60 Days'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Charts Grid 1: Location Valuation & Stock Aging Buckets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Graph 1: Stock Valuation & Orders by Location (Span 2) */}
        <Card className="lg:col-span-2 dark:bg-slate-900 dark:border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-2 text-left">
            <div>
              <CardTitle className="dark:text-white text-base flex items-center gap-2">
                <Warehouse className="h-5 w-5 text-blue-500" />
                {analyticsData?.stock_valuation_and_orders_by_location?.title || 'Stock Valuation & Orders by Warehouse Location'}
              </CardTitle>
              <CardDescription className="text-xs">
                {analyticsData?.stock_valuation_and_orders_by_location?.subtitle || 'Value in USD vs active client order counts. Click any bar to inspect items in location.'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={locationData}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis dataKey="location_name" stroke="#94a3b8" fontSize={11} />
                <YAxis yAxisId="left" stroke="#3b82f6" fontSize={11} tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={11} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(value: any, name: string) => {
                    if (name.includes('Stock Valuation')) return [`${displayCurrency === 'EUR' ? '€' : '₹'}${Math.round(Number(value)).toLocaleString('en-IN')}`, 'Stock Valuation'];
                    return [value, 'Active Client Orders'];
                  }}
                />
                <Legend verticalAlign="bottom" height={36} />
                <Bar 
                  yAxisId="left" 
                  dataKey="stock_valuation" 
                  name={`Stock Valuation (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                  fill="#3b82f6" 
                  radius={[4, 4, 0, 0]} 
                  onClick={(item: any) => {
                    if (item && item.payload) {
                      setSelectedLocation(item.payload as LocationData);
                    }
                  }}
                />
                <Bar 
                  yAxisId="right" 
                  dataKey="active_client_order_count" 
                  name="Active Client Orders" 
                  fill="#10b981" 
                  radius={[4, 4, 0, 0]} 
                  onClick={(item: any) => {
                    if (item && item.payload) {
                      setSelectedLocation(item.payload as LocationData);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Graph 2: Stock Aging Buckets Donut Chart */}
        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader className="text-left">
            <CardTitle className="dark:text-white text-base flex items-center gap-2">
              <Clock className="h-5 w-5 text-purple-500" />
              {analyticsData?.stock_aging_buckets?.title || 'Stock Aging Buckets'}
            </CardTitle>
            <CardDescription className="text-xs">
              {analyticsData?.stock_aging_buckets?.subtitle || 'Value breakdown of inventory hold times'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[210px] flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={agingBuckets}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="stock_value"
                  nameKey="bucket_label"
                >
                  {agingBuckets.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={AGING_COLORS[idx % AGING_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '8px' }}
                  formatter={(val: any) => [`${displayCurrency === 'EUR' ? '€' : '₹'}${Math.round(Number(val)).toLocaleString('en-IN')}`, 'Stock Value']}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
              <span className="text-base font-bold text-slate-900 dark:text-white">Aging</span>
              <span className="text-[10px] text-slate-500 font-semibold">Profile</span>
            </div>
          </CardContent>
          <div className="px-6 pb-6 space-y-1.5 text-xs text-left">
            {agingBuckets.map((entry, idx) => (
              <div key={entry.bucket_key} className="flex justify-between items-center">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: AGING_COLORS[idx % AGING_COLORS.length] }} />
                  <span className="text-slate-600 dark:text-slate-300 truncate font-medium">{entry.bucket_label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(entry.stock_value)}</span>
                  <span className="text-[11px] text-slate-400">({entry.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 5 & 6. Side-by-Side 7-Column Grid: Category Valuation (71%) & Actionable Notifications (29%) */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        {/* Inventory Valuation by Category Bar Chart (Span 5 - Spacious & Executive-Grade) */}
        <Card className="lg:col-span-5 dark:bg-slate-900 dark:border-slate-800 flex flex-col justify-between shadow-xs">
          <CardHeader className="text-left pb-1">
            <CardTitle className="dark:text-white text-base font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-500" />
              {analyticsData?.inventory_valuation_by_category?.title || 'Inventory Valuation by Category'}
            </CardTitle>
            <CardDescription className="text-xs">
              {analyticsData?.inventory_valuation_by_category?.subtitle || 'Quantities currently held under major product lines'}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[360px] pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={categoryValuations}
                margin={{ top: 15, right: 30, left: 15, bottom: 45 }}
                barCategoryGap="28%"
                barGap={8}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-slate-200 dark:stroke-slate-800" />
                <XAxis 
                  dataKey="category_name" 
                  stroke="#64748b" 
                  fontSize={10} 
                  fontWeight="bold"
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={55}
                  tickLine={false}
                />
                <YAxis 
                  yAxisId="left" 
                  stroke="#8b5cf6" 
                  fontSize={10} 
                  fontWeight="bold" 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `${displayCurrency === 'EUR' ? '€' : '₹'}${val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : val >= 1000 ? (val/1000).toFixed(0) + 'k' : Math.round(val)}`} 
                />
                <YAxis 
                  yAxisId="right" 
                  orientation="right" 
                  stroke="#3b82f6" 
                  fontSize={10} 
                  fontWeight="bold" 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(0)}k` : val}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', borderRadius: '12px', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)' }}
                  formatter={(val: any, name: string) => [
                    name.includes('Valuation') ? `${displayCurrency === 'EUR' ? '€' : '₹'}${Math.round(Number(val)).toLocaleString('en-IN')}` : `${Number(val).toLocaleString()} Pcs`,
                    name.includes('Valuation') ? `Valuation (${displayCurrency === 'EUR' ? '€' : '₹'})` : 'Stock Quantity (Pcs)'
                  ]}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{ paddingTop: '10px' }} />
                <Bar 
                  yAxisId="left" 
                  dataKey="stock_valuation" 
                  name={`Valuation (${displayCurrency === 'EUR' ? '€' : '₹'})`} 
                  fill="#8b5cf6" 
                  radius={[6, 6, 0, 0]} 
                  maxBarSize={24} 
                />
                <Bar 
                  yAxisId="right" 
                  dataKey="stock_quantity" 
                  name="Stock Quantity (Pcs)" 
                  fill="#3b82f6" 
                  radius={[6, 6, 0, 0]} 
                  maxBarSize={24} 
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Actionable Alerts (Notification Card View - Span 2 - Reduced width, Light Amber & Light Red Card Colors) */}
        <Card className="lg:col-span-2 dark:bg-slate-900 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <CardHeader className="pb-3 text-left">
              <CardTitle className="dark:text-white text-xs font-extrabold flex items-center gap-1.5 truncate">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="truncate">{analyticsData?.reorder_alerts_and_expiring_batches?.title || 'Reorder Alerts & Expiring Batches'}</span>
              </CardTitle>
              <CardDescription className="text-[11px]">
                {analyticsData?.reorder_alerts_and_expiring_batches?.subtitle || 'Actionable notifications for procurement planning'}
              </CardDescription>

              {/* Filter Tabs */}
              <div className="flex gap-1.5 pt-2 border-b border-slate-150 dark:border-slate-800">
                <button
                  onClick={() => setActiveAlertTab('all')}
                  className={`pb-2 px-1.5 text-[10px] uppercase tracking-wider font-bold transition-all border-b-2 ${activeAlertTab === 'all' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
                >
                  All ({combinedAlertsList.length})
                </button>
                <button
                  onClick={() => setActiveAlertTab('reorder')}
                  className={`pb-2 px-1.5 text-[10px] uppercase tracking-wider font-bold transition-all border-b-2 ${activeAlertTab === 'reorder' ? 'border-amber-500 text-amber-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
                >
                  Reorder ({reorderAlertsList.length})
                </button>
                <button
                  onClick={() => setActiveAlertTab('expiring')}
                  className={`pb-2 px-1.5 text-[10px] uppercase tracking-wider font-bold transition-all border-b-2 ${activeAlertTab === 'expiring' ? 'border-rose-500 text-rose-500' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
                >
                  Expiring ({expiringBatchesList.length})
                </button>
              </div>
            </CardHeader>

            <CardContent className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-10 text-slate-500">
                  <RefreshCw className="h-6 w-6 animate-spin mb-2 text-rose-500" />
                  <p className="text-xs font-semibold">Loading Procurement Notifications...</p>
                </div>
              ) : filteredAlertsList.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 font-semibold">
                  No procurement notifications found matching selected tab.
                </div>
              ) : (
                filteredAlertsList.map((alertItem) => (
                  <div 
                    key={alertItem.id} 
                    className={`py-2 px-3 rounded-xl border flex items-start gap-2.5 text-left transition-all ${
                      alertItem.alert_type === 'Reorder Alert'
                        ? 'bg-amber-500/10 border-amber-500/20 dark:bg-amber-950/25 dark:border-amber-800/30 hover:bg-amber-500/15'
                        : 'bg-rose-500/10 border-rose-500/20 dark:bg-rose-950/25 dark:border-rose-800/30 hover:bg-rose-500/15'
                    }`}
                  >
                    <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                      alertItem.alert_type === 'Reorder Alert' 
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' 
                        : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                    }`}>
                      {alertItem.alert_type === 'Reorder Alert' ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                          {alertItem.product_name}
                        </span>
                        <Badge 
                          variant="outline"
                          className={
                            alertItem.urgency === 'Critical' || alertItem.urgency === 'Expiring Soon'
                              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border-none text-[8px] font-bold shrink-0 px-1.5 py-0'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-none text-[8px] font-bold shrink-0 px-1.5 py-0'
                          }
                        >
                          {alertItem.urgency}
                        </Badge>
                      </div>

                      {/* Full Sentence / Details */}
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug break-words">
                        {alertItem.details}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-0.5 text-[10px] font-semibold text-slate-500">
                        <span className="font-mono">{alertItem.product_code} • {alertItem.category}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">{alertItem.financial_impact}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </div>
        </Card>
      </div>

      {/* Location Inspection Dialog Modal */}
      <Dialog open={!!selectedLocation} onOpenChange={(open) => !open && setSelectedLocation(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center justify-between pr-4">
              <span>{selectedLocation?.location_name} ({selectedLocation?.store_code})</span>
              <span className="text-xs font-semibold text-emerald-600">{formatCurrency(selectedLocation?.stock_valuation ?? selectedLocation?.formatted_stock_valuation)}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Physical inventory balances registered in this location ({selectedLocation?.item_count || 0} Products)
            </DialogDescription>
          </DialogHeader>

          {selectedLocation && (
            <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto mt-2">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                    <TableHead className="text-xs font-semibold">SKU Code / Item Name</TableHead>
                    <TableHead className="text-xs font-semibold">Category</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Stock Qty</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Unit Cost</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Total Valuation</TableHead>
                    <TableHead className="text-xs font-semibold text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedLocation.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                        No products found in this warehouse.
                      </TableCell>
                    </TableRow>
                  ) : (
                    selectedLocation.items.map((item) => (
                      <TableRow key={item.product_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <TableCell className="text-xs font-medium">
                          <div className="font-semibold text-slate-900 dark:text-white">{item.product_name}</div>
                          <div className="text-[11px] text-slate-400">{item.product_code}</div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 dark:text-slate-300">
                          {item.category}
                        </TableCell>
                        <TableCell className="text-xs text-right font-medium text-slate-900 dark:text-white">
                          {item.stock_quantity} Pcs
                        </TableCell>
                        <TableCell className="text-xs text-right text-slate-500">
                          {formatCurrency(item.unit_cost)}
                        </TableCell>
                        <TableCell className="text-xs text-right font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(item.total_valuation ?? item.formatted_valuation)}
                        </TableCell>
                        <TableCell className="text-xs text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedItemId(item.product_id);
                              setSelectedItemName(item.product_name);
                            }}
                            className="h-8 px-2 text-rose-600 dark:text-rose-400"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" /> Ledger
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Stock Ledger Dialog Modal */}
      <Dialog open={ledgerModalOpen || !!selectedItemId} onOpenChange={(open) => {
        if (!open) {
          setSelectedItemId(null);
          setLedgerModalOpen(false);
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Database className="h-5 w-5 text-rose-500" />
              <span>Stock Ledger: {selectedItemName}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Material postings ledger for warehouse stock tracking.
            </DialogDescription>
          </DialogHeader>

          <div className="pt-2">
            {loadingLedger ? (
              <div className="flex justify-center items-center py-10">
                <RefreshCw className="h-8 w-8 text-rose-500 animate-spin" />
              </div>
            ) : ledgerData.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No recent material document postings recorded for this product.
              </div>
            ) : (
              <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                      <TableHead className="text-xs">Posting Date</TableHead>
                      <TableHead className="text-xs">Doc Ref</TableHead>
                      <TableHead className="text-xs">Activity</TableHead>
                      <TableHead className="text-xs text-right">Quantity</TableHead>
                      <TableHead className="text-xs text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ledgerData.map((row: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell className="text-xs text-slate-500">
                          {row.posting_date || row.date}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-slate-900 dark:text-white">
                          {row.document_ref || row.doc}
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="outline" className="text-[10px]">
                            {row.transaction_type || row.source}
                          </Badge>
                        </TableCell>
                        <TableCell className={`text-xs text-right font-medium ${Number(row.quantity) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {Number(row.quantity) >= 0 ? `+${row.quantity}` : row.quantity}
                        </TableCell>
                        <TableCell className="text-xs text-right font-bold text-slate-900 dark:text-white">
                          {row.balance_quantity}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
