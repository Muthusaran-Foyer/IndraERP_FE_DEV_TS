import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  FileText,
  Package,
  FileSpreadsheet,
  IndianRupee,
  Calendar,
  Layers,
  Sparkles,
  ChevronDown,
  Table as TableIcon
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type MetricType = 'total_orders' | 'shipments' | 'invoices' | 'payments' | 'outstanding' | 'all';

export interface MonthlyBreakdownItem {
  month: string;
  month_key: string;
  pos?: { count: number; amount: number; amount_formatted?: string };
  orders?: { count: number; amount: number; amount_formatted?: string };
  inward_shipments?: { count: number; amount: number; amount_formatted?: string };
  shipments?: { count: number; amount: number; amount_formatted?: string };
  vendor_invoices?: { count: number; amount: number; amount_formatted?: string };
  invoices?: { count: number; amount: number; amount_formatted?: string };
  payments_made?: { count: number; amount: number; amount_formatted?: string };
  payments_received?: { count: number; amount: number; amount_formatted?: string };
  payments?: { count: number; amount: number; amount_formatted?: string };
  payable_outstanding?: { amount: number; amount_formatted?: string };
  outstanding_balance?: { amount: number; amount_formatted?: string };
  outstanding?: { amount: number; amount_formatted?: string };
}

interface CardsSummaryChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  partyName: string;
  partyType?: 'customer' | 'supplier';
  data: MonthlyBreakdownItem[];
  isLoading?: boolean;
  initialMetric?: MetricType;
  year?: number;
  selectedCurrency?: string;
}

const METRIC_CONFIG = {
  customer: {
    total_orders: { label: 'Total Orders', color: '#2563eb', countKey: 'ordersCount', amountKey: 'ordersAmount', icon: FileText, bg: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
    shipments: { label: 'Shipments', color: '#d97706', countKey: 'shipmentsCount', amountKey: 'shipmentsAmount', icon: Package, bg: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
    invoices: { label: 'Invoices', color: '#9333ea', countKey: 'invoicesCount', amountKey: 'invoicesAmount', icon: FileSpreadsheet, bg: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
    payments: { label: 'Payments Received', color: '#059669', countKey: 'paymentsCount', amountKey: 'paymentsAmount', icon: IndianRupee, bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
    outstanding: { label: 'Outstanding Balance', color: '#e11d48', countKey: null, amountKey: 'outstandingAmount', icon: TrendingUp, bg: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  },
  supplier: {
    total_orders: { label: 'Total POs (YTD)', color: '#4f46e5', countKey: 'ordersCount', amountKey: 'ordersAmount', icon: FileText, bg: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
    shipments: { label: 'Inward Shipments', color: '#d97706', countKey: 'shipmentsCount', amountKey: 'shipmentsAmount', icon: Package, bg: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
    invoices: { label: 'Vendor Invoices', color: '#9333ea', countKey: 'invoicesCount', amountKey: 'invoicesAmount', icon: FileSpreadsheet, bg: 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
    payments: { label: 'Payments Made', color: '#059669', countKey: 'paymentsCount', amountKey: 'paymentsAmount', icon: IndianRupee, bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
    outstanding: { label: 'Payable Outstanding', color: '#e11d48', countKey: null, amountKey: 'outstandingAmount', icon: TrendingUp, bg: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300' },
  }
};

const getSymForCode = (code: string): string => {
  const map: Record<string, string> = { EUR: '€', INR: '₹', USD: '$', GBP: '£', AED: 'AED' };
  return map[code?.toUpperCase()] || code || '€';
};

const formatCurrencyValue = (val: number, currCode: string = 'EUR'): string => {
  const code = currCode === 'ALL' ? 'EUR' : currCode;
  if (code === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val || 0);
  }
  const sym = getSymForCode(code);
  return `${sym} ${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2
  }).format(val || 0)}`;
};

const formatYAxisTickByCurrency = (val: number, currCode: string = 'EUR'): string => {
  const code = currCode === 'ALL' ? 'EUR' : currCode;
  if (code === 'INR') {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${val}`;
  }
  const sym = getSymForCode(code);
  if (val >= 1000000) return `${sym}${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${sym}${(val / 1000).toFixed(0)}k`;
  return `${sym}${val}`;
};

export const CardsSummaryChartModal: React.FC<CardsSummaryChartModalProps> = ({
  isOpen,
  onClose,
  partyName,
  partyType = 'customer',
  data = [],
  isLoading = false,
  initialMetric = 'total_orders',
  year = new Date().getFullYear(),
  selectedCurrency = 'EUR'
}) => {
  const formatDynamicCurrency = (val: number) => formatCurrencyValue(val, selectedCurrency);
  const formatDynamicYAxis = (val: number) => formatYAxisTickByCurrency(val, selectedCurrency);
  const [selectedMetric, setSelectedMetric] = useState<MetricType>(initialMetric);
  const [valueType, setValueType] = useState<'amount' | 'count'>('amount');
  const [showTable, setShowTable] = useState<boolean>(false);

  const getMetricUnit = (count: number) => {
    let singular = 'item';
    let plural = 'items';
    if (selectedMetric === 'total_orders') {
      singular = partyType === 'supplier' ? 'PO' : 'order';
      plural = partyType === 'supplier' ? 'POs' : 'orders';
    } else if (selectedMetric === 'shipments') {
      singular = 'shipment';
      plural = 'shipments';
    } else if (selectedMetric === 'invoices') {
      singular = 'invoice';
      plural = 'invoices';
    } else if (selectedMetric === 'payments') {
      singular = 'payment';
      plural = 'payments';
    }
    return count === 1 ? singular : plural;
  };

  // Synchronize initialMetric when modal opens with a specific metric
  React.useEffect(() => {
    if (isOpen && initialMetric) {
      setSelectedMetric(initialMetric);
    }
  }, [isOpen, initialMetric]);

  const config = METRIC_CONFIG[partyType];

  // Normalized chart data with strict data validation
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];

    // Helper to sanitize and validate numeric values
    const sanitizeNum = (val: any): number => {
      if (val === null || val === undefined) return 0;
      if (typeof val === 'number') {
        return isNaN(val) || !isFinite(val) ? 0 : Math.max(0, val);
      }
      if (typeof val === 'string') {
        const cleaned = val.replace(/[^0-9.-]/g, '').trim();
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) || !isFinite(parsed) ? 0 : Math.max(0, parsed);
      }
      return 0;
    };

    return data.map(item => {
      const extractAmountAndCount = (obj1: any, obj2: any, directAmtKey?: string, directCntKey?: string) => {
        const activeObj = (obj1 && typeof obj1 === 'object') ? obj1 : ((obj2 && typeof obj2 === 'object') ? obj2 : null);

        if (activeObj && selectedCurrency && selectedCurrency !== 'ALL' && Array.isArray(activeObj.currency_breakdown)) {
          const match = activeObj.currency_breakdown.find(
            (b: any) => String(b?.currency || '').toUpperCase() === selectedCurrency.toUpperCase()
          );
          const sym = getSymForCode(selectedCurrency);
          return {
            amount: match ? sanitizeNum(match.raw_value) : 0,
            count: match ? Math.round(sanitizeNum(match.count ?? activeObj.count)) : 0,
            amountFormatted: match ? match.formatted_value : `${sym} 0`,
          };
        }

        let rawAmt: any = undefined;
        let rawCnt: any = undefined;

        if (obj1 && typeof obj1 === 'object') {
          const a = obj1.amount ?? obj1.total_amount ?? obj1.value ?? obj1.sum;
          const c = obj1.count ?? obj1.total_count ?? obj1.total ?? obj1.qty;
          if (a !== undefined || c !== undefined) {
            rawAmt = a;
            rawCnt = c;
          }
        } else if (typeof obj1 === 'number' || typeof obj1 === 'string') {
          rawAmt = obj1;
        }

        if (rawAmt === undefined && rawCnt === undefined) {
          if (obj2 && typeof obj2 === 'object') {
            rawAmt = obj2.amount ?? obj2.total_amount ?? obj2.value ?? obj2.sum;
            rawCnt = obj2.count ?? obj2.total_count ?? obj2.total ?? obj2.qty;
          } else if (typeof obj2 === 'number' || typeof obj2 === 'string') {
            rawAmt = obj2;
          }
        }

        if (rawAmt === undefined && directAmtKey && (item as any)[directAmtKey] !== undefined) {
          rawAmt = (item as any)[directAmtKey];
        }
        if (rawCnt === undefined && directCntKey && (item as any)[directCntKey] !== undefined) {
          rawCnt = (item as any)[directCntKey];
        }

        return {
          amount: sanitizeNum(rawAmt),
          count: Math.round(sanitizeNum(rawCnt)),
          amountFormatted: obj1?.amount_formatted || obj2?.amount_formatted || '',
        };
      };

      const isSupplier = partyType === 'supplier';

      const posObj = isSupplier
        ? (item.pos ?? (item as any).po ?? (item as any).purchase_orders)
        : (item.orders ?? item.pos);
      const posData = extractAmountAndCount(posObj, undefined, isSupplier ? 'pos_amount' : 'orders_amount', isSupplier ? 'pos_count' : 'orders_count');

      const shipmentsObj = isSupplier
        ? (item.inward_shipments ?? item.shipments)
        : item.shipments;
      const shipmentsData = extractAmountAndCount(shipmentsObj, undefined, 'shipments_amount', 'shipments_count');

      const invoicesObj = isSupplier
        ? (item.vendor_invoices ?? item.invoices)
        : item.invoices;
      const invoicesData = extractAmountAndCount(invoicesObj, undefined, 'invoices_amount', 'invoices_count');

      const paymentsObj = isSupplier
        ? (item.payments_made ?? (item as any).disbursements ?? (item as any).disbursement ?? item.payments)
        : (item.payments_received ?? item.payments);
      const paymentsData = extractAmountAndCount(paymentsObj, undefined, isSupplier ? 'payments_made_amount' : 'payments_received_amount', isSupplier ? 'payments_made_count' : 'payments_received_count');

      const outstandingObj = isSupplier
        ? (item.payable_outstanding ?? (item as any).outstanding)
        : (item.outstanding_balance ?? item.outstanding);
      const outstandingData = extractAmountAndCount(outstandingObj, undefined, isSupplier ? 'payable_outstanding_amount' : 'outstanding_amount');

      const monthName = item.month || item.month_key?.split('-')[1] || '';

      return {
        month: monthName,
        monthKey: item.month_key,
        ordersAmount: posData.amount,
        ordersCount: posData.count,
        ordersFormatted: posData.amountFormatted,
        shipmentsAmount: shipmentsData.amount,
        shipmentsCount: shipmentsData.count,
        shipmentsFormatted: shipmentsData.amountFormatted,
        invoicesAmount: invoicesData.amount,
        invoicesCount: invoicesData.count,
        invoicesFormatted: invoicesData.amountFormatted,
        paymentsAmount: paymentsData.amount,
        paymentsCount: paymentsData.count,
        paymentsFormatted: paymentsData.amountFormatted,
        outstandingAmount: outstandingData.amount,
        outstandingFormatted: outstandingData.amountFormatted,
      };
    });
  }, [data, partyType, selectedCurrency]);

  // Statistics calculation for the active metric
  const stats = useMemo(() => {
    if (chartData.length === 0) return { totalAmount: 0, totalCount: 0, peakMonth: 'N/A', avgAmount: 0 };

    if (selectedMetric === 'all') {
      const totalAmount = chartData.reduce((sum, d) => sum + d.ordersAmount + d.shipmentsAmount + d.invoicesAmount + d.paymentsAmount, 0);
      return { totalAmount, totalCount: 0, peakMonth: 'N/A', avgAmount: totalAmount / (chartData.length || 1) };
    }

    const metricConf = config[selectedMetric];
    const amountKey = metricConf.amountKey as keyof typeof chartData[0];
    const countKey = metricConf.countKey as (keyof typeof chartData[0] | null);

    let totalAmount = 0;
    let totalCount = 0;
    let maxVal = -1;
    let peakMonth = 'N/A';

    chartData.forEach(d => {
      const amt = Number(d[amountKey]) || 0;
      const cnt = countKey ? (Number(d[countKey]) || 0) : 0;
      totalAmount += amt;
      totalCount += cnt;

      const compVal = valueType === 'count' && countKey ? cnt : amt;
      if (compVal > maxVal && compVal > 0) {
        maxVal = compVal;
        peakMonth = d.month;
      }
    });

    const avgAmount = totalAmount / (chartData.length || 1);

    return { 
      totalAmount, 
      totalCount, 
      peakMonth: (totalAmount <= 0 || (countKey && totalCount <= 0)) ? 'N/A' : peakMonth, 
      avgAmount 
    };
  }, [chartData, selectedMetric, valueType, config]);

  // Helper to get descriptive empty state message for the active metric
  const getNoDataMessage = () => {
    if (selectedMetric === 'payments') {
      return partyType === 'supplier'
        ? `No payments made data is available for CY ${year}.`
        : `No payment data is available for CY ${year}.`;
    }
    if (selectedMetric === 'total_orders') {
      return partyType === 'supplier'
        ? `No purchase order data is available for CY ${year}.`
        : `No order data is available for CY ${year}.`;
    }
    if (selectedMetric === 'shipments') {
      return partyType === 'supplier'
        ? `No inward shipment data is available for CY ${year}.`
        : `No shipment data is available for CY ${year}.`;
    }
    if (selectedMetric === 'invoices') {
      return partyType === 'supplier'
        ? `No vendor invoice data is available for CY ${year}.`
        : `No invoice data is available for CY ${year}.`;
    }
    if (selectedMetric === 'outstanding') {
      return partyType === 'supplier'
        ? `No payable outstanding recorded for CY ${year}.`
        : `No outstanding balance recorded for CY ${year}.`;
    }
    return `No transaction records found for CY ${year}.`;
  };

  // Check if there is actual transaction data for the selected metric and view
  const hasTransactionData = useMemo(() => {
    if (!chartData || chartData.length === 0) return false;

    if (selectedMetric === 'all') {
      return chartData.some(d => 
        (Number(d.ordersAmount) || 0) > 0 || 
        (Number(d.shipmentsAmount) || 0) > 0 || 
        (Number(d.invoicesAmount) || 0) > 0 || 
        (Number(d.paymentsAmount) || 0) > 0 || 
        (Number(d.outstandingAmount) || 0) > 0
      );
    }

    const metricConf = config[selectedMetric];
    if (!metricConf) return false;

    // Strict validation: If the metric tracks count and total count is 0 or NaN, no records exist
    if (metricConf.countKey && (stats.totalCount <= 0 || isNaN(stats.totalCount))) {
      return false;
    }

    // Strict validation: If total amount is zero, negative or NaN, no records exist
    if (stats.totalAmount <= 0 || isNaN(stats.totalAmount)) {
      return false;
    }

    const amountKey = metricConf.amountKey as keyof typeof chartData[0];
    const countKey = metricConf.countKey as (keyof typeof chartData[0] | null);

    // Validate that at least one month has positive amount
    const hasAnyMonthAmount = chartData.some(d => (Number(d[amountKey]) || 0) > 0);
    if (!hasAnyMonthAmount) return false;

    // If metric tracks count, validate that at least one month has positive count
    if (countKey) {
      const hasAnyMonthCount = chartData.some(d => (Number(d[countKey]) || 0) > 0);
      if (!hasAnyMonthCount) return false;
    }

    // If viewing count mode and count is 0, no data exists
    if (valueType === 'count' && countKey) {
      return chartData.some(d => (Number(d[countKey]) || 0) > 0);
    }

    // If viewing amount mode and amount is 0, no data exists
    if (valueType === 'amount') {
      return chartData.some(d => (Number(d[amountKey]) || 0) > 0);
    }

    return true;
  }, [chartData, selectedMetric, valueType, config, stats.totalCount, stats.totalAmount]);

  // Overall check if there is any transaction across any month
  const hasAnyTransactionData = useMemo(() => {
    if (!chartData || chartData.length === 0) return false;
    return chartData.some(d => 
      Math.abs(d.ordersAmount) > 0 || 
      Math.abs(d.shipmentsAmount) > 0 || 
      Math.abs(d.invoicesAmount) > 0 || 
      Math.abs(d.paymentsAmount) > 0 || 
      Math.abs(d.outstandingAmount) > 0
    );
  }, [chartData]);

  // Custom Chart Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900/95 text-white p-3 rounded-lg shadow-xl border border-slate-700 text-xs backdrop-blur-sm z-50">
          <p className="font-bold text-slate-300 pb-1 border-b border-slate-700 mb-2 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            {label} ({year})
          </p>
          <div className="space-y-1.5">
            {payload.map((entry: any, index: number) => {
              const val = entry.value || 0;
              const formattedKey = String(entry.dataKey || '').replace('Amount', 'Formatted');
              const formattedFromApi = entry.payload?.[formattedKey];
              const formatted = entry.dataKey.includes('Count')
                ? `${val} ${getMetricUnit(val)}`
                : (formattedFromApi || formatDynamicCurrency(val));
              return (
                <div key={`item-${index}`} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: entry.color }} />
                    <span className="text-slate-400 font-medium">{entry.name}:</span>
                  </div>
                  <span className="font-bold font-mono text-white">{formatted}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    return null;
  };

  const activeConfig = selectedMetric !== 'all' ? config[selectedMetric] : null;
  const isCountSupported = selectedMetric !== 'all' && !!activeConfig?.countKey;

  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] overflow-y-auto p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
        <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-linear-to-br from-blue-500 to-indigo-600 text-white rounded-xl shadow-md">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Current Year Monthly Breakdown</span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-xs font-bold rounded-full">
                    CY {year}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 font-medium">
                  {partyType === 'customer' ? 'Customer' : 'Supplier'}: <strong className="text-slate-800 dark:text-slate-200">{partyName}</strong>
                </DialogDescription>
              </div>
            </div>

            {/* Value Type Toggle (Amount vs Count) */}
            {isCountSupported && (
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg self-start sm:self-auto text-xs">
                <button
                  type="button"
                  onClick={() => setValueType('amount')}
                  className={cn(
                    "px-3 py-1 rounded-md font-semibold text-xs transition-all",
                    valueType === 'amount'
                      ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  )}
                >
                  Amount (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setValueType('count')}
                  className={cn(
                    "px-3 py-1 rounded-md font-semibold text-xs transition-all",
                    valueType === 'count'
                      ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  )}
                >
                  Count
                </button>
              </div>
            )}
          </div>
        </DialogHeader>

        {/* Metric Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2">
          {(Object.keys(config) as Array<keyof typeof config>).map((key) => {
            const m = config[key];
            const Icon = m.icon;
            const isSelected = selectedMetric === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedMetric(key)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border",
                  isSelected
                    ? `${m.bg} border-current shadow-sm scale-100`
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSelectedMetric('all')}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border",
              selectedMetric === 'all'
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-sm"
                : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Combined Overview</span>
          </button>
        </div>

        {/* Quick KPI Stat Highlights */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Annual Total Amount</span>
            <div className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">
              {formatDynamicCurrency(stats.totalAmount)}
            </div>
          </div>
          {isCountSupported && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Annual Total Count</span>
              <div className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                {stats.totalCount} {getMetricUnit(stats.totalCount)}
              </div>
            </div>
          )}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Average</span>
            <div className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">
              {formatDynamicCurrency(stats.avgAmount)}
            </div>
          </div>
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Peak Month</span>
            <div className="text-base font-bold text-blue-600 dark:text-blue-400 mt-0.5 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{stats.peakMonth || 'N/A'}</span>
            </div>
          </div>
        </div>

        {/* Bar Chart Area */}
        <div className="p-4 bg-slate-50/50 dark:bg-slate-950/40 rounded-xl border border-slate-100 dark:border-slate-800 mt-2">
          {isLoading ? (
            <div className="h-75 flex flex-col items-center justify-center gap-2 text-slate-400">
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs font-medium">Loading annual card breakdown...</span>
            </div>
          ) : !hasTransactionData ? (
            <div className="h-75 flex flex-col items-center justify-center gap-2.5 text-center p-6">
              <div className="p-3 bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 rounded-full">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No data available
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  {getNoDataMessage()}
                </p>
              </div>
            </div>
          ) : (
            <div className="h-77.5 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 15, right: 15, left: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, 'auto']}
                    tickFormatter={valueType === 'amount' || selectedMetric === 'all' ? formatDynamicYAxis : (val) => String(val)}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                    width={65}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={false} />
                  {selectedMetric === 'all' ? (
                    <>
                      <Legend
                        wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }}
                        iconType="circle"
                      />
                      <Bar dataKey="ordersAmount" name={config.total_orders.label} fill={config.total_orders.color} radius={[4, 4, 0, 0]}>
                        {chartData.map((d, i) => (
                          <Cell key={`orders-cell-${i}`} fill={d.ordersAmount > 0 ? config.total_orders.color : 'transparent'} opacity={d.ordersAmount > 0 ? 1 : 0} />
                        ))}
                      </Bar>
                      <Bar dataKey="shipmentsAmount" name={config.shipments.label} fill={config.shipments.color} radius={[4, 4, 0, 0]}>
                        {chartData.map((d, i) => (
                          <Cell key={`shipments-cell-${i}`} fill={d.shipmentsAmount > 0 ? config.shipments.color : 'transparent'} opacity={d.shipmentsAmount > 0 ? 1 : 0} />
                        ))}
                      </Bar>
                      <Bar dataKey="invoicesAmount" name={config.invoices.label} fill={config.invoices.color} radius={[4, 4, 0, 0]}>
                        {chartData.map((d, i) => (
                          <Cell key={`invoices-cell-${i}`} fill={d.invoicesAmount > 0 ? config.invoices.color : 'transparent'} opacity={d.invoicesAmount > 0 ? 1 : 0} />
                        ))}
                      </Bar>
                      <Bar dataKey="paymentsAmount" name={config.payments.label} fill={config.payments.color} radius={[4, 4, 0, 0]}>
                        {chartData.map((d, i) => (
                          <Cell key={`payments-cell-${i}`} fill={d.paymentsAmount > 0 ? config.payments.color : 'transparent'} opacity={d.paymentsAmount > 0 ? 1 : 0} />
                        ))}
                      </Bar>
                    </>
                  ) : (
                    <Bar
                      dataKey={valueType === 'count' && activeConfig?.countKey ? activeConfig.countKey : (activeConfig?.amountKey || 'ordersAmount')}
                      name={activeConfig?.label || 'Value'}
                      fill={activeConfig?.color || '#2563eb'}
                      radius={[5, 5, 0, 0]}
                    >
                      {chartData.map((entry, index) => {
                        const rawVal = valueType === 'count' && activeConfig?.countKey 
                          ? entry[activeConfig.countKey as keyof typeof entry] 
                          : entry[activeConfig?.amountKey as keyof typeof entry || 'ordersAmount'];
                        const val = Number(rawVal) || 0;
                        return (
                          <Cell
                            key={`cell-${index}`}
                            fill={val > 0 ? (activeConfig?.color || '#2563eb') : 'transparent'}
                            opacity={val > 0 ? 1 : 0}
                          />
                        );
                      })}
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Toggle Detailed Month-by-Month Breakdown Table */}
        <div className="pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowTable(!showTable)}
            className="w-full justify-between text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <span className="flex items-center gap-2 font-bold">
              <TableIcon className="w-3.5 h-3.5" />
              {showTable ? 'Hide' : 'Show'} Month-by-Month Data Table
            </span>
            <ChevronDown className={cn("w-4 h-4 transition-transform", showTable && "rotate-180")} />
          </Button>

          {showTable && (
            <div className="mt-2 border rounded-xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-bold border-b">
                  <tr>
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3 text-right">{partyType === 'supplier' ? 'POs (₹)' : 'Orders (₹)'}</th>
                    <th className="py-2 px-3 text-right">{partyType === 'supplier' ? 'Inward Shipments (₹)' : 'Shipments (₹)'}</th>
                    <th className="py-2 px-3 text-right">{partyType === 'supplier' ? 'Vendor Invoices (₹)' : 'Invoices (₹)'}</th>
                    <th className="py-2 px-3 text-right">{partyType === 'supplier' ? 'Payments Made (₹)' : 'Payments (₹)'}</th>
                    <th className="py-2 px-3 text-right">{partyType === 'supplier' ? 'Payable Outstanding (₹)' : 'Outstanding (₹)'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {!hasAnyTransactionData ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 font-sans text-xs">
                        No transaction data available for CY {year}
                      </td>
                    </tr>
                  ) : (
                    chartData.map((d, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200">{d.month}</td>
                        <td className="py-2 px-3 text-right text-blue-600">{d.ordersFormatted || formatDynamicCurrency(d.ordersAmount)}</td>
                        <td className="py-2 px-3 text-right text-amber-600">{d.shipmentsFormatted || formatDynamicCurrency(d.shipmentsAmount)}</td>
                        <td className="py-2 px-3 text-right text-purple-600">{d.invoicesFormatted || formatDynamicCurrency(d.invoicesAmount)}</td>
                        <td className="py-2 px-3 text-right text-emerald-600">{d.paymentsFormatted || formatDynamicCurrency(d.paymentsAmount)}</td>
                        <td className="py-2 px-3 text-right text-rose-600">{d.outstandingFormatted || formatDynamicCurrency(d.outstandingAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
