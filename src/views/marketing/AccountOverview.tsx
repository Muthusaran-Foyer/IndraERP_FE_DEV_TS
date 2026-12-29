import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { companyMasterService } from '@/services/config/companyMasterService';
import {
  Search,
  Plus,
  MapPin,
  Phone,
  Mail,
  Globe,
  MoreHorizontal,
  FileText,
  MessageCircle,
  PhoneCall,
  CalendarDays,
  ArrowUpRight,
  Package,
  FileSpreadsheet,
  IndianRupee,
  Clock,
  Edit,
  ArrowLeft,
  Paperclip,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AccountAttachmentsPanel from './AccountAttachmentsPanel';
import { AccountContactsPanel, AccountBanksPanel, AccountBankDetailsCards, AccountContactsCollapsibleSection } from '@/components/common/AccountContactsBanksPanel';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Skeleton } from '@/components/ui/skeleton';
import { useStore } from '@/store/useStore';
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

// --- Mock Data ---

const BusinessTypeBadge = ({ type }: { type?: string }) => {
  const label = (type || '').toLowerCase() === 'store' ? 'Store' : (type ? 'Trading' : '-');
  if (label === '-') return <span>-</span>;
  const cls =
    label === 'Store'
      ? 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/30 dark:text-violet-300 dark:border-violet-800'
      : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
  const s = (status || '').toLowerCase();
  let bg = "bg-slate-100 text-slate-700 border-slate-200";
  if (["confirmed", "paid", "delivered", "approved", "auto approved", "invoiced"].includes(s)) {
    bg = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (["shipped", "in transit", "dispatched", "scheduled"].includes(s)) {
    bg = "bg-blue-50 text-blue-700 border-blue-200";
  } else if (["part paid", "partially paid", "pending", "unpaid"].includes(s)) {
    bg = "bg-amber-50 text-amber-700 border-amber-200";
  } else if (["cancelled", "rejected"].includes(s)) {
    bg = "bg-rose-50 text-rose-700 border-rose-200";
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${bg}`}>
      {status}
    </span>
  );
};

const normalizeTrendData = (rawTrend: any): any[] => {
  if (Array.isArray(rawTrend)) {
    return rawTrend;
  }
  if (rawTrend && typeof rawTrend === 'object' && Array.isArray(rawTrend.labels)) {
    return rawTrend.labels.map((label: string, idx: number) => ({
      name: label,
      orders: Array.isArray(rawTrend.orders) ? (Number(rawTrend.orders[idx]) || 0) : 0,
      payments: Array.isArray(rawTrend.payments) ? (Number(rawTrend.payments[idx]) || 0) : 0
    }));
  }
  return [];
};

function CustomerOverviewContent({ account, hideHeader, overviewDetails, overviewFinancials, overviewInteractions, kpiPeriod = 'ytd', setKpiPeriod }: { account: any, hideHeader?: boolean, overviewDetails?: any, overviewFinancials?: any, overviewInteractions?: any, kpiPeriod?: string, setKpiPeriod?: (p: string) => void }) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [detailTab, setDetailTab] = React.useState<'order' | 'shipments' | 'invoice' | 'analytics' | 'contacts' | 'bank' | 'attachments'>('order');
  const [selectedKpiCurrency, setSelectedKpiCurrency] = React.useState<string>('ALL');
  const [viewAllType, setViewAllType] = React.useState<'orders' | 'shipments' | 'invoices' | null>(null);
  const [viewAllPage, setViewAllPage] = React.useState<number>(1);
  const [viewAllSearch, setViewAllSearch] = React.useState<string>('');
  const [isAddNoteOpen, setIsAddNoteOpen] = React.useState<boolean>(false);
  const [noteContent, setNoteContent] = React.useState<string>('');
  const [isSavingNote, setIsSavingNote] = React.useState<boolean>(false);

  const customerIdNum = Number(account?.id || account?.com_id || 0);

  const { data: viewAllResp, isFetching: isViewAllLoading } = useQuery({
    queryKey: ['customerOverviewRecords', customerIdNum, viewAllType, viewAllPage, viewAllSearch],
    queryFn: async () => {
      if (!customerIdNum || !viewAllType) return null;
      const res = await companyMasterService.getCustomerOverviewRecords({
        customer_id: customerIdNum,
        record_type: viewAllType,
        page: viewAllPage,
        page_size: 10,
        search: viewAllSearch,
      });
      return res?.data || res;
    },
    enabled: !!customerIdNum && !!viewAllType,
  });

  const openViewAll = (type: 'orders' | 'shipments' | 'invoices') => {
    setViewAllType(type);
    setViewAllPage(1);
    setViewAllSearch('');
  };

  const details = overviewDetails?.data || overviewDetails;
  const financials = overviewFinancials?.data?.kpi_cards ? overviewFinancials.data : overviewFinancials?.data || overviewFinancials;
  const interactions = overviewInteractions?.data?.timeline ? overviewInteractions.data : overviewInteractions?.data || overviewInteractions;

  const payBreakdownByCurr = financials?.kpi_cards?.payment_breakdown_by_currency || {};
  const activePayInfo =
    selectedKpiCurrency !== 'ALL' && payBreakdownByCurr[selectedKpiCurrency]
      ? payBreakdownByCurr[selectedKpiCurrency]
      : financials?.payments_overview || null;

  const activePayCurrCode = activePayInfo?.currency_code || financials?.kpi_cards?.outstanding_balance?.currency_code || 'INR';
  const activePayCurrSym = activePayInfo?.currency_symbol || financials?.kpi_cards?.outstanding_balance?.currency_symbol;

  const rawPie = activePayInfo?.breakdown || financials?.kpi_cards?.payment_breakdown;
  const pieData = Array.isArray(rawPie) && rawPie.length > 0 ? rawPie : [
    { name: 'Paid', value: 0, color: '#10b981' },
    { name: 'Pending', value: 0, color: '#f59e0b' },
    { name: 'Overdue', value: 0, color: '#ef4444' }
  ];
  const totalPieVal = pieData.reduce((acc: number, curr: any) => acc + (Number(curr.value) || 0), 0);
  const totalReceivablesNum = activePayInfo?.total_receivables ?? financials?.kpi_cards?.outstanding_balance?.amount ?? 0;

  const rawTrendObj = financials?.business_trend;
  const activeTrendObj =
    selectedKpiCurrency !== 'ALL' && rawTrendObj?.by_currency?.[selectedKpiCurrency]
      ? rawTrendObj.by_currency[selectedKpiCurrency]
      : rawTrendObj;
  const trendData = normalizeTrendData(activeTrendObj);
  const activeTrendCurrCode = activeTrendObj?.currency_code || activePayCurrCode;
  const activeTrendCurrSym = activeTrendObj?.currency_symbol || activePayCurrSym;

  const formatCompactChartVal = (val: number, code?: string, symbol?: string) => {
    const sym = getCurrencySym(code, symbol);
    const abs = Math.abs(val);
    if (abs >= 1_000_000) return `${sym}${(val / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sym}${(val / 1_000).toFixed(0)}K`;
    return `${sym}${val}`;
  };

  const handleSaveNote = async () => {
    if (!customerIdNum || !noteContent.trim()) return;
    setIsSavingNote(true);
    try {
      await companyMasterService.createCustomerOverviewNote({
        customer_id: customerIdNum,
        content: noteContent.trim(),
      });
      toast.success('Note added successfully');
      setNoteContent('');
      setIsAddNoteOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['accountOverviewInteractions'] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to add note');
    } finally {
      setIsSavingNote(false);
    }
  };

  const getCurrencySym = (code?: string, symbol?: string) => {
    if (symbol && symbol.trim()) return symbol.trim();
    const upper = String(code || 'INR').trim().toUpperCase();
    if (upper === 'EUR' || upper === 'EURO') return '€';
    if (upper === 'USD') return '$';
    if (upper === 'GBP') return '£';
    if (upper === 'INR') return '₹';
    return upper;
  };

  const formatRowCurrency = (val: any, currencyCode?: string, currencySymbol?: string) => {
    const sym = getCurrencySym(currencyCode, currencySymbol);
    if (val === undefined || val === null || isNaN(Number(val))) return `${sym} 0.00`;
    const upper = String(currencyCode || 'INR').trim().toUpperCase();
    const locale = upper === 'INR' ? 'en-IN' : 'en-US';
    return `${sym} ${Number(val).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatCurrency = (val: any) => {
    if (val === undefined || val === null || isNaN(Number(val))) return '₹ 0';
    return '₹ ' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const currencyOptions = React.useMemo(() => {
    const opts: Array<{ code: string; label: string; symbol?: string }> = [{ code: 'ALL', label: 'All Currencies' }];
    const seen = new Set<string>(['ALL']);
    const cards = [
      financials?.kpi_cards?.total_orders,
      financials?.kpi_cards?.shipments,
      financials?.kpi_cards?.invoices,
    ];
    cards.forEach((card) => {
      if (Array.isArray(card?.currency_breakdown)) {
        card.currency_breakdown.forEach((cb: any) => {
          const code = String(cb.currency || '').trim().toUpperCase();
          if (!code || seen.has(code)) return;
          seen.add(code);
          const sym = getCurrencySym(code, cb.currency_symbol);
          opts.push({ code, symbol: sym, label: `${code} (${sym})` });
        });
      }
    });
    return opts;
  }, [financials]);

  const getKpiDisplay = (kpiCard: any) => {
    const breakdown: any[] = Array.isArray(kpiCard?.currency_breakdown) ? kpiCard.currency_breakdown : [];
    if (selectedKpiCurrency !== 'ALL' && breakdown.length > 0) {
      const matched = breakdown.find(
        (cb) => String(cb.currency || '').toUpperCase() === selectedKpiCurrency.toUpperCase()
      );
      const sym = getCurrencySym(selectedKpiCurrency);
      return {
        count: matched ? (matched.order_count ?? matched.count ?? 0) : 0,
        items: matched
          ? [matched]
          : [{ currency: selectedKpiCurrency, currency_symbol: sym, formatted_value: `${sym} 0`, order_count: 0 }],
      };
    }
    if (breakdown.length > 0) {
      return {
        count: kpiCard?.count ?? 0,
        items: breakdown,
      };
    }
    return {
      count: kpiCard?.count ?? 0,
      items: [{ currency: 'INR', currency_symbol: '₹', formatted_value: formatCurrency(kpiCard?.amount), order_count: kpiCard?.count ?? 0 }],
    };
  };

  const getTrendSpan = (trend: any) => {
    if (trend === undefined || trend === null || isNaN(Number(trend))) return null;
    const num = Number(trend);
    const isPositive = num >= 0;
    return (
      <span className={`text-[10px] font-bold flex items-center ${isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
        <ArrowUpRight className={`h-3 w-3 ${!isPositive ? 'rotate-90' : ''}`} /> {isPositive ? '+' : ''}{num.toFixed(2)}%
      </span>
    );
  };

  const getOutstandingAmount = () => {
    if (interactions?.notes) {
      const note = interactions.notes.find((n: any) => n.content.toLowerCase().includes('outstanding receivables') || n.content.toLowerCase().includes('receivables balance'));
      if (note) {
        const match = note.content.match(/(?:₹|Rs\.?)\s*([0-9,.]+)/i);
        if (match) return `₹ ${match[1]}`;
      }
    }
    return null;
  };

  const getOverdueAmount = () => {
    if (interactions?.notes) {
      const note = interactions.notes.find((n: any) => n.content.toLowerCase().includes('overdue amount'));
      if (note) {
        const match = note.content.match(/(?:₹|Rs\.?)\s*([0-9,.]+)/i);
        if (match) return `Overdue: ₹ ${match[1]}`;
      }
    }
    return null;
  };

  const outstandingAmountRaw = getOutstandingAmount();
  const overdueAmountRaw = getOverdueAmount();
  const hasOutstanding = outstandingAmountRaw !== null;
  const outstandingVal = outstandingAmountRaw || '₹ 0';
  const overdueVal = overdueAmountRaw || 'Overdue: ₹ 0';

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      {!hideHeader && (
        <>
          <div>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Marketing</BreadcrumbPage>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Accounts</BreadcrumbPage>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Overview</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Customer Overview</h1>
                <p className="text-muted-foreground text-sm">View detailed insights, orders, and interactions for this customer.</p>
              </div>
            </div>
          </div>
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg w-fit mb-4">
            <span className="px-4 py-2 text-sm font-medium rounded-md bg-white dark:bg-slate-950 text-blue-600 shadow-sm select-none font-bold">
              Customer Dashboard
            </span>
          </div>
        </>
      )}

      {/* Customer Header Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-3 sm:p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-4 sm:gap-6">

          <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 lg:w-[38%]">
            {/* Logo */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg bg-white border flex flex-col items-center justify-center p-2 shadow-sm">
              <div className="text-center font-bold text-blue-800 text-xs sm:text-sm leading-tight max-w-full truncate">
                {details?.display_name || account?.com_displayname || 'Indra'}
              </div>
              <div className="text-blue-600 text-[11px] sm:text-xs">Textiles</div>
            </div>

            {/* Main Info */}
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-xl font-bold text-slate-800 dark:text-white break-words">{details?.name || account?.com_name || 'N/A'}</h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded shrink-0">
                  {details?.status || 'Active'}
                </span>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold rounded shrink-0">
                  Customer
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium pb-1.5">{details?.customer_type || account?.com_type || 'Textile Trading Company'}</p>

              <div className="space-y-1.5 text-xs text-slate-600 font-medium">
                <div className="flex items-start gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" /> <span className="break-words">{details?.address || [account?.com_city, account?.com_state, account?.com_country === 101 ? 'India' : account?.com_country].filter(Boolean).join(', ') || 'N/A'}</span></div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> <span className="break-all">{details?.phone || account?.com_phone || 'N/A'}</span></div>
                <div className="flex items-center gap-2 text-blue-600"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> <span className="break-all">{details?.email || account?.com_email || 'N/A'}</span></div>
                <div className="flex items-center gap-2 text-blue-600"><Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" /> <span className="break-all">{details?.website || account?.com_web || 'N/A'}</span></div>
              </div>
            </div>
          </div>

          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6 text-xs border-t lg:border-t-0 pt-3 lg:pt-0">
            <div className="space-y-2.5 sm:space-y-4">
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Customer Code</span><span className="font-medium break-all">: {details?.customer_code || account?.com_code || 'N/A'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Customer Type</span><span className="font-medium break-words">: {details?.customer_type || account?.com_type || 'Trading'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">UST ID</span><span className="font-medium break-all">: {details?.gst_no || account?.com_ustid || 'N/A'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">TAX NO.</span><span className="font-medium break-all">: {details?.pan_no || account?.tax_no || 'N/A'}</span></div>
            </div>
            <div className="space-y-2.5 sm:space-y-4">
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Primary Contact</span><span className="font-medium break-words">: {details?.primary_contact || 'N/A'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Designation</span><span className="font-medium break-words">: {details?.designation || 'N/A'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Phone</span><span className="font-medium break-all">: {details?.phone || 'N/A'}</span></div>
              <div className="grid grid-cols-[105px_1fr] gap-2"><span className="text-slate-500">Email</span><span className="font-medium text-blue-600 break-all">: {details?.email || 'N/A'}</span></div>
            </div>
          </div>

        </div>
        <AccountBankDetailsCards
          className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800"
          banks={details?.banks || []}
        />
      </div>

      <AccountContactsCollapsibleSection
        contacts={details?.contacts || []}
        defaultOpen={true}
      />

      {/* KPI Period & Currency Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Key Metrics ({kpiPeriod === 'all' ? 'All Time' : kpiPeriod === 'ytd' ? `YTD ${new Date().getFullYear()}` : kpiPeriod})
        </span>
        <div className="flex flex-wrap items-center gap-3">
          {setKpiPeriod && (
            <div className="flex items-center gap-2">
              <label htmlFor="customer-kpi-period" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Period:
              </label>
              <select
                id="customer-kpi-period"
                value={kpiPeriod}
                onChange={(e) => setKpiPeriod(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ytd">YTD ({new Date().getFullYear()})</option>
                {(Array.isArray(financials?.available_years) ? financials.available_years : [])
                  .filter((yr: number) => Number(yr) !== new Date().getFullYear())
                  .map((yr: number) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                <option value="all">All Time</option>
              </select>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="customer-kpi-currency" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Currency:
            </label>
            <select
              id="customer-kpi-currency"
              value={selectedKpiCurrency}
              onChange={(e) => setSelectedKpiCurrency(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {currencyOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Orders */}
        {(() => {
          const disp = getKpiDisplay(financials?.kpi_cards?.total_orders);
          const periodSuffix = kpiPeriod === 'all' ? 'All Time' : kpiPeriod === 'ytd' ? 'YTD' : kpiPeriod;
          return (
            <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border p-3.5 rounded-xl shadow-sm flex flex-col gap-2 justify-between relative min-h-[104px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <FileText className="h-4 w-4 text-blue-500 p-0.5 border border-blue-200 bg-blue-50 rounded shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-tight">Total Orders ({periodSuffix})</span>
                </div>
                {financials?.kpi_cards?.total_orders?.trend !== undefined
                  ? getTrendSpan(financials.kpi_cards.total_orders.trend)
                  : null}
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-bold leading-none text-slate-900 dark:text-white">{disp.count}</h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {disp.items.map((cb: any, idx: number) => (
                    <span
                      key={cb.currency || idx}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>{cb.formatted_value}</span>
                      {selectedKpiCurrency === 'ALL' && disp.items.length > 1 && cb.order_count !== undefined && (
                        <span className="text-[10px] text-slate-500">({cb.order_count})</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Card 2: Shipments */}
        {(() => {
          const disp = getKpiDisplay(financials?.kpi_cards?.shipments);
          const periodSuffix = kpiPeriod === 'all' ? 'All Time' : kpiPeriod === 'ytd' ? 'YTD' : kpiPeriod;
          return (
            <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border p-3.5 rounded-xl shadow-sm flex flex-col gap-2 justify-between relative min-h-[104px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Package className="h-4 w-4 text-amber-500 p-0.5 border border-amber-200 bg-amber-50 rounded shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-tight">Shipments ({periodSuffix})</span>
                </div>
                {financials?.kpi_cards?.shipments?.trend !== undefined
                  ? getTrendSpan(financials.kpi_cards.shipments.trend)
                  : null}
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-bold leading-none text-slate-900 dark:text-white">{disp.count}</h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {disp.items.map((cb: any, idx: number) => (
                    <span
                      key={cb.currency || idx}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>{cb.formatted_value}</span>
                      {selectedKpiCurrency === 'ALL' && disp.items.length > 1 && cb.order_count !== undefined && (
                        <span className="text-[10px] text-slate-500">({cb.order_count})</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Card 3: Invoices */}
        {(() => {
          const disp = getKpiDisplay(financials?.kpi_cards?.invoices);
          const periodSuffix = kpiPeriod === 'all' ? 'All Time' : kpiPeriod === 'ytd' ? 'YTD' : kpiPeriod;
          return (
            <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border p-3.5 rounded-xl shadow-sm flex flex-col gap-2 justify-between relative min-h-[104px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <FileSpreadsheet className="h-4 w-4 text-purple-500 p-0.5 border border-purple-200 bg-purple-50 rounded shrink-0" />
                  <span className="text-[10px] font-bold uppercase tracking-tight">Invoices ({periodSuffix})</span>
                </div>
                {financials?.kpi_cards?.invoices?.trend !== undefined
                  ? getTrendSpan(financials.kpi_cards.invoices.trend)
                  : null}
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-bold leading-none text-slate-900 dark:text-white">{disp.count}</h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {disp.items.map((cb: any, idx: number) => (
                    <span
                      key={cb.currency || idx}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>{cb.formatted_value}</span>
                      {selectedKpiCurrency === 'ALL' && disp.items.length > 1 && cb.order_count !== undefined && (
                        <span className="text-[10px] text-slate-500">({cb.order_count})</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Card 4: Last Order Info */}
        <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border p-3.5 rounded-xl shadow-sm flex flex-col gap-2 justify-between relative min-h-[104px]">
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Clock className="h-4 w-4 text-emerald-500 p-0.5 border border-emerald-200 bg-emerald-50 rounded shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Last Order</span>
          </div>
          <div className="flex justify-between flex-col items-start leading-tight">
            <h3 className="text-[13px] font-black text-slate-800 dark:text-white truncate max-w-full">
              {financials?.kpi_cards?.last_order?.order_no || 'N/A'}
            </h3>
            <span className="text-[10px] text-slate-500 font-bold mt-1">
              Date: {financials?.kpi_cards?.last_order?.date || 'N/A'}
            </span>
          </div>
        </div>
      </div>

      {/* Detail Tabs Selector */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-px mt-4 mb-2 overflow-x-auto">
        <div className="flex gap-4 sm:gap-6 whitespace-nowrap min-w-max">
          {(['order', 'shipments', 'invoice', 'analytics', 'contacts', 'bank', 'attachments'] as const).map((tab) => {
            const contactsCount = Array.isArray(details?.contacts) ? details.contacts.length : 0;
            const banksCount = Array.isArray(details?.banks) ? details.banks.length : 0;
            const label =
              tab === 'order'
                ? 'Order'
                : tab === 'contacts'
                  ? `Contacts (${contactsCount})`
                  : tab === 'bank'
                    ? `Bank Details (${banksCount})`
                    : tab === 'attachments'
                      ? 'Attachments'
                      : tab.charAt(0).toUpperCase() + tab.slice(1);
            const isActive = detailTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setDetailTab(tab)}
                className={`pb-3 text-sm font-semibold relative transition-colors ${
                  isActive
                    ? 'text-slate-900 dark:text-white font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
                style={isActive ? { color: primaryColor } : {}}
              >
                {label}
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ backgroundColor: primaryColor }} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {detailTab === 'order' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
              <h3 className="font-bold text-sm">Latest Orders</h3>
              <button type="button" onClick={() => openViewAll('orders')} className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline">View All</button>
            </div>
            <div className="flex-1 overflow-x-auto">
              <Table className="min-w-[840px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800">
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Order Date</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Customer PO No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Supplier SC No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Supplier Name</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.latest_orders?.length ? (
                    financials.latest_orders.map((o: any, i: number) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.order_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.order_date || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.customer_po_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.supplier_sc_no || '-'}</TableCell>
                        <TableCell className="py-2.5 max-w-[200px] truncate" title={o.supplier_name || ''}>{o.supplier_name || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Auto Approved'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-4 text-slate-500">No orders found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'shipments' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
              <h3 className="font-bold text-sm">Recent Shipments</h3>
              <button type="button" onClick={() => openViewAll('shipments')} className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline">View All</button>
            </div>
            <div className="flex-1 overflow-x-auto">
              <Table className="min-w-[740px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800">
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Shipment No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Ship Date</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Carrier</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.recent_shipments?.length ? (
                    financials.recent_shipments.map((o: any, i: number) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.shipment_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.order_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.ship_date || '-'}</TableCell>
                        <TableCell className="py-2.5 max-w-[180px] truncate" title={o.carrier || ''}>{o.carrier || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Auto Approved'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-4 text-slate-500">No shipments found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'invoice' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
              <h3 className="font-bold text-sm">Recent Invoices</h3>
              <button type="button" onClick={() => openViewAll('invoices')} className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline">View All</button>
            </div>
            <div className="flex-1 overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800">
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Invoice No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Shipment ID</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 whitespace-nowrap">Invoice Date</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.recent_invoices?.length ? (
                    financials.recent_invoices.map((o: any, i: number) => (
                      <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.invoice_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.shipment_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.order_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.invoice_date || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Unpaid'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-4 text-slate-500">No invoices found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'analytics' && (
          <div className="space-y-4">
            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Payments Overview Pie */}
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
                  <h3 className="font-bold text-sm">
                    Payments Overview
                    <span className="ml-1.5 text-[10px] font-semibold text-slate-400">({activePayCurrCode})</span>
                  </h3>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-center gap-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-center">
                    <div className="w-[100px] h-[100px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={30}
                            outerRadius={45}
                            paddingAngle={2}
                            dataKey="value"
                            stroke="none"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val: number) => formatRowCurrency(val, activePayCurrCode, activePayCurrSym)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex-1 w-full space-y-2">
                      {pieData.map(d => (
                        <div key={d.name} className="flex justify-between items-center gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }}></div>
                            <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{d.name}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 whitespace-nowrap text-right">
                            {formatRowCurrency(d.value, activePayCurrCode, activePayCurrSym)} ({totalPieVal > 0 ? Math.round(d.value / totalPieVal * 100) : 0}%)
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 mt-1 border-t dark:border-slate-800 flex justify-between items-center text-xs bg-slate-50 dark:bg-slate-900/50 p-2 rounded">
                    <span className="font-bold text-slate-700 dark:text-slate-300">Total Receivables</span>
                    <span className="font-bold text-sm">{formatRowCurrency(totalReceivablesNum, activePayCurrCode, activePayCurrSym)}</span>
                  </div>
                </div>
              </div>

              {/* Business Trend Line Chart */}
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
                  <h3 className="font-bold text-sm">
                    Business Trend <span className="font-normal text-slate-500">(Last 12 Months)</span>
                    <span className="ml-1.5 text-[10px] font-semibold text-slate-400">({activeTrendCurrCode})</span>
                  </h3>
                </div>
                <div className="p-3 flex-1 min-h-[200px]">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={10} />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        tickFormatter={(val) => formatCompactChartVal(Number(val), activeTrendCurrCode, activeTrendCurrSym)}
                      />
                      <Tooltip formatter={(val: number) => [formatRowCurrency(val, activeTrendCurrCode, activeTrendCurrSym), '']} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                      <Line type="monotone" dataKey="orders" name="Orders" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                      <Line type="monotone" dataKey="payments" name="Payments" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top Products Table */}
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
                  <h3 className="font-bold text-sm">Top Products</h3>
                </div>
                <div className="flex-1 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b dark:border-slate-800">
                        <TableHead className="text-[10px] h-8 font-bold text-slate-500">Product</TableHead>
                        <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right">Qty Sold</TableHead>
                        <TableHead className="text-[10px] h-8 font-bold text-slate-500 text-right pr-4">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {financials?.top_products?.length ? (
                        financials.top_products.map((p: any, i: number) => (
                          <TableRow key={i} className="border-b-0 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <TableCell className="py-2.5 font-medium text-slate-700 dark:text-slate-300 max-w-[150px] truncate" title={p.product_name}>{p.product_name}</TableCell>
                            <TableCell className="py-2.5 text-right whitespace-nowrap">{Number(p.qty_sold).toLocaleString()}</TableCell>
                            <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap font-medium">
                              {formatRowCurrency(p.amount, p.currency_code, p.currency_symbol)}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-4 text-slate-500">No products found</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>

            {/* Footer block: Notes and Open Tasks */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
                  <h3 className="font-bold text-sm">Notes</h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs gap-1"
                    onClick={() => setIsAddNoteOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  {interactions?.notes ? (
                    <div className="space-y-3 flex-1 overflow-y-auto max-h-[200px]">
                      {interactions.notes.map((n: any, i: number) => (
                        <div key={i} className="border-b dark:border-slate-800 pb-2 last:border-0 last:pb-0 text-xs space-y-1">
                          <p className="text-slate-700 dark:text-slate-300 font-medium">{n.content}</p>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>By: {n.author}</span>
                            <span>{n.date}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                        <p>Preferred payment terms: <span className="font-medium text-slate-800 dark:text-slate-200">30 Days Credit</span></p>
                        <p>Special pricing applicable for bulk orders above 20,000 meters.</p>
                        <p className="font-bold text-slate-800 dark:text-slate-200">Quality standards: As per ISO 9001:2015</p>
                      </div>
                      <div className="pt-3 text-[10px] text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-800">
                        Last updated by NR Patnaik on 02 Jul 2026, 05:30 PM
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-3 border-b dark:border-slate-800">
                  <h3 className="font-bold text-sm">Open Tasks</h3>
                  <a href="#" className="text-xs text-blue-600 dark:text-blue-400 font-medium">View All</a>
                </div>
                <div className="p-4 space-y-4 overflow-y-auto max-h-[220px]">
                  {interactions?.open_tasks ? (
                    interactions.open_tasks.map((t: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-2 text-xs border-b dark:border-slate-800 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-start gap-2">
                          <input type="checkbox" className="mt-1 h-3 w-3 rounded border-slate-300" defaultChecked={t.status === 'Completed'} />
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium block">{t.title}</span>
                            <span className="text-[9px] text-slate-400">{t.task_number}</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[9px] text-slate-500">Due: {t.due_date}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            t.priority === 'High' ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30' : 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30'
                          }`}>{t.priority}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">Follow up for outstanding payment</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[10px] text-slate-500">Due: 10 Jul 2026</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600 border border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30">High</span>
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">Confirm receipt of shipment SHP/26/0745</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[10px] text-slate-500">Due: 06 Jul 2026</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30">Medium</span>
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex items-start gap-2">
                          <div className="mt-0.5 w-3 h-3 border border-slate-300 rounded-sm shrink-0 flex items-center justify-center"></div>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">Share new price list for Q3</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[10px] text-slate-500">Due: 08 Jul 2026</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30">Medium</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'contacts' && (
          <AccountContactsPanel contacts={details?.contacts || []} />
        )}

        {detailTab === 'bank' && (
          <AccountBanksPanel banks={details?.banks || []} />
        )}

        {detailTab === 'attachments' && (
          <AccountAttachmentsPanel accountId={details?.id || account?.id} />
        )}
      </div>

      {/* Add Note Dialog */}
      <Dialog open={isAddNoteOpen} onOpenChange={setIsAddNoteOpen}>
        <DialogContent className="max-w-md w-[95vw] p-4 sm:p-6 gap-4">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Add Customer Note</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={4}
              placeholder="Write a note about this customer..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddNoteOpen(false)}
                disabled={isSavingNote}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveNote}
                disabled={isSavingNote || !noteContent.trim()}
              >
                {isSavingNote ? 'Saving...' : 'Save Note'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View All Paginated Records Dialog */}
      <Dialog open={!!viewAllType} onOpenChange={(open) => { if (!open) setViewAllType(null); }}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[85vh] flex flex-col p-4 sm:p-6 gap-4">
          <DialogHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pr-6">
            <DialogTitle className="text-base sm:text-lg font-bold">
              {viewAllType === 'orders' ? 'All Orders' : viewAllType === 'shipments' ? 'All Shipments' : 'All Invoices'}
            </DialogTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={viewAllSearch}
                onChange={(e) => {
                  setViewAllSearch(e.target.value);
                  setViewAllPage(1);
                }}
                placeholder="Search records..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-auto border rounded-lg dark:border-slate-800">
            {isViewAllLoading ? (
              <div className="p-6 space-y-2">
                {[...Array(5)].map((_, idx) => (
                  <Skeleton key={idx} className="h-8 w-full" />
                ))}
              </div>
            ) : viewAllType === 'orders' ? (
              <Table className="min-w-[840px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Order Date</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Customer PO No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Supplier SC No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Supplier Name</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewAllResp?.results?.length ? (
                    viewAllResp.results.map((o: any, i: number) => (
                      <TableRow key={i} className="text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.order_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.order_date || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.customer_po_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.supplier_sc_no || '-'}</TableCell>
                        <TableCell className="py-2.5 max-w-[200px] truncate" title={o.supplier_name || ''}>{o.supplier_name || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Auto Approved'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-slate-500 text-xs">No orders found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            ) : viewAllType === 'shipments' ? (
              <Table className="min-w-[740px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Shipment No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Ship Date</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Carrier</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewAllResp?.results?.length ? (
                    viewAllResp.results.map((o: any, i: number) => (
                      <TableRow key={i} className="text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.shipment_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.order_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.ship_date || '-'}</TableCell>
                        <TableCell className="py-2.5 max-w-[180px] truncate" title={o.carrier || ''}>{o.carrier || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Auto Approved'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-slate-500 text-xs">No shipments found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            ) : (
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Invoice No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Business Type</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Shipment ID</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Order No</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 whitespace-nowrap">Invoice Date</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right whitespace-nowrap">Amount</TableHead>
                    <TableHead className="text-[10px] h-9 font-bold text-slate-500 text-right pr-4 whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewAllResp?.results?.length ? (
                    viewAllResp.results.map((o: any, i: number) => (
                      <TableRow key={i} className="text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <TableCell className="py-2.5 text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">{o.invoice_no}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap"><BusinessTypeBadge type={o.business_type || o.module} /></TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.shipment_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">{o.order_no || '-'}</TableCell>
                        <TableCell className="py-2.5 whitespace-nowrap">{o.invoice_date || '-'}</TableCell>
                        <TableCell className="py-2.5 text-right whitespace-nowrap font-medium">
                          <span>{formatRowCurrency(o.amount, o.currency_code, o.currency_symbol)}</span>
                          {o.currency_code && (
                            <span className="ml-1.5 px-1 py-0.5 text-[9px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {o.currency_code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-2.5 text-right pr-4 whitespace-nowrap"><StatusBadge status={o.status || 'Unpaid'} /></TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-slate-500 text-xs">No invoices found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Total: <strong className="text-slate-800 dark:text-slate-200">{viewAllResp?.total_count ?? 0}</strong> records
              {' '}(Page <strong className="text-slate-800 dark:text-slate-200">{viewAllResp?.page ?? viewAllPage}</strong> of <strong className="text-slate-800 dark:text-slate-200">{viewAllResp?.total_pages ?? 1}</strong>)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                disabled={viewAllPage <= 1 || isViewAllLoading}
                onClick={() => setViewAllPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                disabled={viewAllPage >= (viewAllResp?.total_pages ?? 1) || isViewAllLoading}
                onClick={() => setViewAllPage((p) => p + 1)}
              >
                Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SupplierOverviewContent({ account, hideHeader, overviewDetails, overviewFinancials, overviewInteractions }: { account: any, hideHeader?: boolean, overviewDetails?: any, overviewFinancials?: any, overviewInteractions?: any }) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const [detailTab, setDetailTab] = React.useState<'order' | 'shipments' | 'invoice' | 'analytics' | 'contacts' | 'bank' | 'attachments'>('order');

  const details = overviewDetails?.data || overviewDetails;
  const financials = overviewFinancials?.data?.kpi_cards ? overviewFinancials.data : overviewFinancials?.data || overviewFinancials;
  const interactions = overviewInteractions?.data?.timeline ? overviewInteractions.data : overviewInteractions?.data || overviewInteractions;

  const formatCurrency = (val: any) => {
    if (val === undefined || val === null || isNaN(Number(val))) return '₹ 0';
    return '₹ ' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const getTrendSpan = (trend: any) => {
    if (trend === undefined || trend === null || isNaN(Number(trend))) return null;
    const num = Number(trend);
    const isPositive = num >= 0;
    return (
      <span className={`text-[10px] font-bold flex items-center ${isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
        <ArrowUpRight className={`h-3 w-3 ${!isPositive ? 'rotate-90' : ''}`} /> {isPositive ? '+' : ''}{num.toFixed(2)}%
      </span>
    );
  };

  const getOutstandingAmount = () => {
    if (interactions?.notes) {
      const note = interactions.notes.find((n: any) => n.content.toLowerCase().includes('outstanding receivables') || n.content.toLowerCase().includes('receivables balance'));
      if (note) {
        const match = note.content.match(/(?:₹|Rs\.?)\s*([0-9,.]+)/i);
        if (match) return `₹ ${match[1]}`;
      }
    }
    return null;
  };

  const getOverdueAmount = () => {
    if (interactions?.notes) {
      const note = interactions.notes.find((n: any) => n.content.toLowerCase().includes('overdue amount'));
      if (note) {
        const match = note.content.match(/(?:₹|Rs\.?)\s*([0-9,.]+)/i);
        if (match) return `Overdue: ₹ ${match[1]}`;
      }
    }
    return null;
  };

  const outstandingAmountRaw = getOutstandingAmount();
  const overdueAmountRaw = getOverdueAmount();
  const hasOutstanding = outstandingAmountRaw !== null;
  const outstandingVal = outstandingAmountRaw || '₹ 0';
  const overdueVal = overdueAmountRaw || 'Overdue: ₹ 0';

  const BusinessTypeBadge = ({ type }: { type?: string }) => {
  const label = (type || '').toLowerCase() === 'store' ? 'Store' : (type ? 'Trading' : '-');
  if (label === '-') return <span>-</span>;
  const cls =
    label === 'Store'
      ? 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/30 dark:text-violet-300 dark:border-violet-800'
      : 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
    const isSuccess = ["Confirmed", "Paid", "Delivered"].includes(status);
    const isInfo = ["Shipped", "In Transit"].includes(status);
    const colorClass = isSuccess ? "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30" : (isInfo ? "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30" : "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30");
    return <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${colorClass}`}>{status}</span>;
  };

  const rawPie = financials?.kpi_cards?.payment_breakdown || financials?.payments_overview?.breakdown;
  const pieData = Array.isArray(rawPie) && rawPie.length > 0 ? rawPie : (() => {
    const p = financials?.payments_overview;
    if (p) {
      const paid = Number(p.paid) || 0;
      const partPaid = Number(p.part_paid) || 0;
      const overdue = Number(p.overdue) || 0;
      const total = paid + partPaid + overdue;
      if (total > 0) {
        return [
          { name: 'Paid', value: Math.round((paid / total) * 100), color: '#10b981' },
          { name: 'Part Paid', value: Math.round((partPaid / total) * 100), color: '#f59e0b' },
          { name: 'Overdue', value: Math.round((overdue / total) * 100), color: '#ef4444' }
        ];
      }
    }
    return [
      { name: 'Paid', value: 0, color: '#10b981' },
      { name: 'Part Paid', value: 0, color: '#f59e0b' },
      { name: 'Overdue', value: 0, color: '#ef4444' }
    ];
  })();

  const trendData = normalizeTrendData(financials?.business_trend);

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {!hideHeader && (
        <>
          <div>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Suppliers</BreadcrumbPage>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Supplier Overview</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Supplier Overview</h1>
                <p className="text-muted-foreground text-sm">View detailed insights, orders, and interactions for this supplier.</p>
              </div>
            </div>
          </div>
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg w-fit mb-4">
            <span className="px-4 py-2 text-sm font-medium rounded-md bg-white dark:bg-slate-950 text-blue-600 shadow-sm select-none font-bold">
              Supplier Dashboard
            </span>
          </div>
        </>
      )}

      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex items-start gap-5 lg:w-[35%]">
            <div className="w-20 h-20 shrink-0 rounded-lg bg-white border flex flex-col items-center justify-center p-2 shadow-sm text-red-600">
              <div className="text-center font-bold text-xs leading-tight max-w-full truncate">
                {details?.display_name || account?.com_displayname || 'Supplier'}
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-800 dark:text-white">{details?.name || account?.com_name || 'N/A'}</h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded">
                  {details?.status || 'Active'}
                </span>
                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 border border-amber-200 text-[10px] font-bold rounded">
                  Supplier
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium pb-2">{details?.customer_type || account?.com_type || 'Textile Supplier'}</p>
              <div className="space-y-1.5 text-xs text-slate-600 font-medium">
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {details?.address || [account?.com_city, account?.com_state, account?.com_country === 101 ? 'India' : account?.com_country].filter(Boolean).join(', ') || 'N/A'}</div>
                <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {details?.phone || account?.com_phone || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {details?.email || account?.com_email || 'N/A'}</div>
                <div className="flex items-center gap-2 text-blue-600"><Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {details?.website || account?.com_web || 'N/A'}</div>
              </div>
            </div>
          </div>
          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>
          <div className="flex-1 flex gap-6 text-xs">
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Code</span><span className="font-medium">: {details?.customer_code || account?.com_code || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Supplier Type</span><span className="font-medium">: {details?.customer_type || account?.com_type || 'Fabric Supplier'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">UST ID</span><span className="font-medium">: {details?.gst_no || account?.com_ustid || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">TAX NO.</span><span className="font-medium">: {details?.pan_no || account?.tax_no || 'N/A'}</span></div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Primary Contact</span><span className="font-medium">: {details?.primary_contact || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Designation</span><span className="font-medium">: {details?.designation || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Phone</span><span className="font-medium">: {details?.phone || 'N/A'}</span></div>
              <div className="grid grid-cols-[100px_1fr] gap-2"><span className="text-slate-500">Email</span><span className="font-medium text-blue-600">: {details?.email || 'N/A'}</span></div>
            </div>
          </div>
        </div>
        <AccountBankDetailsCards
          className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800"
          banks={details?.banks || []}
        />
      </div>

      <AccountContactsCollapsibleSection
        contacts={details?.contacts || []}
        defaultOpen={true}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileText className="h-4 w-4 text-blue-500 p-0.5 border border-blue-200 bg-blue-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Total POs (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">{financials?.kpi_cards?.total_orders?.count ?? 0}</h3>
              <span className="text-[10px] text-slate-500 font-medium">{financials?.kpi_cards?.total_orders?.amount !== undefined ? formatCurrency(financials.kpi_cards.total_orders.amount) : '₹ 0'}</span>
            </div>
            {financials?.kpi_cards?.total_orders?.trend !== undefined ? getTrendSpan(financials.kpi_cards.total_orders.trend) : null}
          </div>
        </div>
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Package className="h-4 w-4 text-amber-500 p-0.5 border border-amber-200 bg-amber-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Shipments (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">{financials?.kpi_cards?.shipments?.count ?? 0}</h3>
              <span className="text-[10px] text-slate-500 font-medium">{financials?.kpi_cards?.shipments?.amount !== undefined ? formatCurrency(financials.kpi_cards.shipments.amount) : '₹ 0'}</span>
            </div>
            {financials?.kpi_cards?.shipments?.trend !== undefined ? getTrendSpan(financials.kpi_cards.shipments.trend) : null}
          </div>
        </div>
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <FileSpreadsheet className="h-4 w-4 text-purple-500 p-0.5 border border-purple-200 bg-purple-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Invoices (YTD)</span>
          </div>
          <div className="flex justify-between items-end">
            <div className="flex flex-col">
              <h3 className="text-lg font-bold leading-none">{financials?.kpi_cards?.invoices?.count ?? 0}</h3>
              <span className="text-[10px] text-slate-500 font-medium">{financials?.kpi_cards?.invoices?.amount !== undefined ? formatCurrency(financials.kpi_cards.invoices.amount) : '₹ 0'}</span>
            </div>
            {financials?.kpi_cards?.invoices?.trend !== undefined ? getTrendSpan(financials.kpi_cards.invoices.trend) : null}
          </div>
        </div>
        <div className="bg-white border p-3 rounded-xl shadow-sm flex flex-col gap-1.5 justify-center relative overflow-hidden h-25">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Clock className="h-4 w-4 text-emerald-500 p-0.5 border border-emerald-200 bg-emerald-50 rounded" />
            <span className="text-[10px] font-bold uppercase tracking-tight">Last Order</span>
          </div>
          <div className="flex justify-between flex-col items-start leading-tight">
            <h3 className="text-[13px] font-black text-slate-800 dark:text-white truncate max-w-full">{financials?.kpi_cards?.last_order?.order_no || 'N/A'}</h3>
            <span className="text-[10px] text-slate-500 font-bold mt-1">Date: {financials?.kpi_cards?.last_order?.date || 'N/A'}</span>
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 dark:border-slate-800 pb-px mt-4 mb-2 overflow-x-auto">
        <div className="flex gap-4 sm:gap-6 whitespace-nowrap min-w-max">
          {(['order', 'shipments', 'invoice', 'analytics', 'contacts', 'bank', 'attachments'] as const).map((tab) => {
            const contactsCount = Array.isArray(details?.contacts) ? details.contacts.length : 0;
            const banksCount = Array.isArray(details?.banks) ? details.banks.length : 0;
            const label =
              tab === 'order'
                ? 'Order'
                : tab === 'contacts'
                  ? `Contacts (${contactsCount})`
                  : tab === 'bank'
                    ? `Bank Details (${banksCount})`
                    : tab === 'attachments'
                      ? 'Attachments'
                      : tab.charAt(0).toUpperCase() + tab.slice(1);
            const isActive = detailTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setDetailTab(tab)}
                className={`pb-3 text-sm font-semibold relative transition-colors ${isActive ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
                style={isActive ? { color: primaryColor } : {}}
              >
                {label}
                {isActive && <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ backgroundColor: primaryColor }} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {detailTab === 'order' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b dark:border-slate-800">
              <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Recent Purchase Orders</h3>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
            </div>
            <div className="p-0 flex-1 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-900">
                  <TableRow className="dark:border-slate-800">
                    <TableHead className="text-[10px] h-8">PO No</TableHead>
                    <TableHead className="text-[10px] h-8">PO Date</TableHead>
                    <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                    <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.latest_orders ? (
                    financials.latest_orders.map((o: any, i: number) => (
                      <TableRow key={i} className="dark:border-slate-800/50">
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600 dark:text-blue-400">{o.order_no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600 dark:text-slate-400">{o.order_date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{formatCurrency(o.amount)}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <StatusBadge status="Confirmed" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-4 text-slate-500">No orders found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'shipments' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b dark:border-slate-800">
              <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Recent Shipments</h3>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
            </div>
            <div className="p-0 flex-1 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-900">
                  <TableRow className="dark:border-slate-800">
                    <TableHead className="text-[10px] h-8">Shipment No</TableHead>
                    <TableHead className="text-[10px] h-8">Ship Date</TableHead>
                    <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                    <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.recent_shipments ? (
                    financials.recent_shipments.map((o: any, i: number) => (
                      <TableRow key={i} className="dark:border-slate-800/50">
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600 dark:text-blue-400">{o.shipment_no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600 dark:text-slate-400">{o.ship_date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{formatCurrency(o.amount)}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <StatusBadge status={o.status || 'Delivered'} />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-4 text-slate-500">No shipments found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'invoice' && (
          <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b dark:border-slate-800">
              <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Recent Invoices</h3>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
            </div>
            <div className="p-0 flex-1 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 dark:bg-slate-900">
                  <TableRow className="dark:border-slate-800">
                    <TableHead className="text-[10px] h-8">Invoice No</TableHead>
                    <TableHead className="text-[10px] h-8">Invoice Date</TableHead>
                    <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                    <TableHead className="text-[10px] h-8 text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financials?.recent_invoices ? (
                    financials.recent_invoices.map((o: any, i: number) => (
                      <TableRow key={i} className="dark:border-slate-800/50">
                        <TableCell className="text-[11px] py-2 font-medium text-blue-600 dark:text-blue-400">{o.invoice_no}</TableCell>
                        <TableCell className="text-[11px] py-2 text-slate-600 dark:text-slate-400">{o.invoice_date}</TableCell>
                        <TableCell className="text-[11px] py-2 text-right">{formatCurrency(o.amount)}</TableCell>
                        <TableCell className="text-[11px] py-2 text-center">
                          <StatusBadge status={o.status || 'Paid'} />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-4 text-slate-500">No invoices found</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {detailTab === 'analytics' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[300px]">
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm flex flex-col h-full animate-fade-in">
                <div className="flex items-center justify-between p-4 pb-2 border-b dark:border-slate-800">
                  <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Payments Overview</h3>
                </div>
                <div className="flex-1 flex p-2">
                  <div className="w-[120px] relative flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          innerRadius={30}
                          outerRadius={50}
                          paddingAngle={2}
                          dataKey="value"
                          stroke="none"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 flex flex-col justify-center gap-3 pl-2">
                    {pieData.map((d: any, i: number) => (
                      <div key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded" style={{ backgroundColor: d.color }}></div><span className="text-[11px] text-slate-600 dark:text-slate-400">{d.name}</span></div>
                        <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200">{d.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-3 border-t dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between rounded-b-xl">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Total Payments Made</span>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {formatCurrency(financials?.payments_overview?.total_payments_made || financials?.kpi_cards?.payments_made?.amount || 0)}
                  </span>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm flex flex-col h-full animate-fade-in">
                <div className="flex items-center justify-between p-4 pb-2 border-b dark:border-slate-800 animate-fade-in">
                  <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Business Trend (Last 12 Months)</h3>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View Report</span>
                </div>
                <div className="flex-1 p-2 pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} tickFormatter={(val) => `${val}L`} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} labelStyle={{ fontWeight: 'bold', color: '#1e293b', marginBottom: '4px' }} itemStyle={{ fontSize: '11px', padding: '2px 0' }} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                      <Line type="monotone" dataKey="orders" name="PO Amount" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                      <Line type="monotone" dataKey="payments" name="Payment Amount" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: '#10b981', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm overflow-hidden flex flex-col h-full animate-fade-in">
                <div className="flex items-center justify-between p-4 border-b dark:border-slate-800">
                  <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Top Supplied Items</h3>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
                </div>
                <div className="p-0 flex-1 overflow-y-auto">
                  <Table>
                    <TableHeader className="bg-slate-50 dark:bg-slate-900 sticky top-0">
                      <TableRow className="dark:border-slate-800">
                        <TableHead className="text-[10px] h-8">Item</TableHead>
                        <TableHead className="text-[10px] h-8 text-right">Qty Supplied</TableHead>
                        <TableHead className="text-[10px] h-8 text-right">Amount (₹)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {financials?.top_products ? (
                        financials.top_products.map((p: any, i: number) => (
                          <TableRow key={i} className="dark:border-slate-800/50">
                            <TableCell className="text-[11px] py-2 font-medium text-slate-700 dark:text-slate-300 max-w-[150px] truncate" title={p.product_name}>{p.product_name}</TableCell>
                            <TableCell className="text-[11px] py-2 text-slate-600 dark:text-slate-400 text-right">{Number(p.qty_sold).toLocaleString()}</TableCell>
                            <TableCell className="text-[11px] py-2 text-right font-medium text-slate-800 dark:text-slate-200">{formatCurrency(p.amount)}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-4 text-slate-500">No products found</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-fade-in">
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Supplier Notes</h3>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
                </div>
                {interactions?.notes ? (
                  <div className="space-y-3 overflow-y-auto max-h-[150px]">
                    {interactions.notes.map((n: any, i: number) => (
                      <div key={i} className="border-b dark:border-slate-800 pb-2 last:border-0 last:pb-0 text-xs space-y-1">
                        <p className="text-slate-700 dark:text-slate-300 font-medium">{n.content}</p>
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>By: {n.author}</span>
                          <span>{n.date}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <ul className="space-y-3 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-4">
                      <li>Preferred supplier for cotton & blended fabrics.</li>
                      <li>Quality rating: A (Excellent)</li>
                      <li>Average lead time: 7 - 10 days</li>
                      <li>Payment terms: 30 Days Credit</li>
                    </ul>
                    <div className="mt-4 text-[9px] text-slate-400">
                      Last updated by NR Patnaik on 02 Jul 2026, 05:25 PM
                    </div>
                  </>
                )}
              </div>
              <div className="bg-white dark:bg-slate-900 dark:border-slate-800 border rounded-xl shadow-sm p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[13px] font-bold text-slate-800 dark:text-slate-200">Open Tasks</h3>
                  <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 cursor-pointer">View All</span>
                </div>
                <div className="space-y-3 overflow-y-auto max-h-[170px]">
                  {interactions?.open_tasks ? (
                    interactions.open_tasks.map((t: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-2 text-xs border-b dark:border-slate-800 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-start gap-2">
                          <input type="checkbox" className="mt-1 h-3 w-3 rounded border-slate-300" defaultChecked={t.status === 'Completed'} />
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium block">{t.title}</span>
                            <span className="text-[9px] text-slate-400">{t.task_number}</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[9px] text-slate-500">Due: {t.due_date}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            t.priority === 'High' ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-900/30' : 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30'
                          }`}>{t.priority}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    [
                      { text: 'Confirm delivery of SHP/26/0651', due: '03 Jul 2026', priority: 'High', color: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-950/20 dark:border-red-900/30' },
                      { text: 'Follow up on overdue amount', due: '05 Jul 2026', priority: 'High', color: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-950/20 dark:border-red-900/30' },
                      { text: 'Approve quality report for Grey Fabric batch', due: '07 Jul 2026', priority: 'Medium', color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/20 dark:border-amber-900/30' },
                    ].map((task, i) => (
                      <div key={i} className="flex items-start gap-2 border-b dark:border-slate-800 pb-2 last:border-0 last:pb-0">
                        <input type="checkbox" className="mt-1 h-3 w-3 rounded border-slate-300" />
                        <div className="flex-1">
                          <p className="text-[11px] text-slate-700 dark:text-slate-300">{task.text}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="text-[9px] text-slate-400">Due: {task.due}</span>
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${task.color}`}>{task.priority}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'contacts' && (
          <AccountContactsPanel contacts={details?.contacts || []} />
        )}

        {detailTab === 'bank' && (
          <AccountBanksPanel banks={details?.banks || []} />
        )}

        {detailTab === 'attachments' && (
          <AccountAttachmentsPanel accountId={details?.id || account?.id} />
        )}
      </div>
    </div>
  );
}



function CombinedOverviewContent({ account, overviewDetails, overviewFinancials, overviewInteractions, activeTab, setActiveTab, kpiPeriod, setKpiPeriod }: { account: any, overviewDetails?: any, overviewFinancials?: any, overviewInteractions?: any, activeTab: 'customer' | 'supplier', setActiveTab: (tab: 'customer' | 'supplier') => void, kpiPeriod?: string, setKpiPeriod?: (p: string) => void }) {
  const navigate = useNavigate();

  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Accounts</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Combined Overview</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className="h-9 w-9 text-slate-500 hover:text-slate-700" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Account Overview</h1>
            <p className="text-muted-foreground text-sm">View detailed insights for this customer & supplier.</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg w-fit mb-4">
        <button
          onClick={() => setActiveTab('customer')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'customer' ? 'bg-white dark:bg-slate-950 text-blue-600 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300'}`}
        >
          Customer Dashboard
        </button>
        <button
          onClick={() => setActiveTab('supplier')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'supplier' ? 'bg-white dark:bg-slate-950 text-blue-600 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300'}`}
        >
          Supplier Dashboard
        </button>
      </div>

      <div className="-mx-2 -mt-4">
        {activeTab === 'customer' ? (
          <CustomerOverviewContent account={account} hideHeader={true} overviewDetails={overviewDetails} overviewFinancials={overviewFinancials} overviewInteractions={overviewInteractions} kpiPeriod={kpiPeriod} setKpiPeriod={setKpiPeriod} />
        ) : (
          <SupplierOverviewContent account={account} hideHeader={true} overviewDetails={overviewDetails} overviewFinancials={overviewFinancials} overviewInteractions={overviewInteractions} />
        )}
      </div>
    </div>
  );
}

function AccountOverviewSkeleton() {
  return (
    <div className="flex-1 space-y-4 p-2 bg-slate-50/50 dark:bg-slate-950/50 w-full overflow-x-hidden min-h-screen">
      {/* Breadcrumbs */}
      <Skeleton className="h-4 w-64 mb-4 mt-2" />

      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
        </div>
      </div>

      {/* Profile Card */}
      <div className="bg-white border dark:bg-slate-900 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex items-start gap-5 lg:w-[35%]">
            <Skeleton className="w-20 h-20 shrink-0 rounded-lg" />
            <div className="space-y-2 w-full">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="space-y-2 mt-4">
                <Skeleton className="h-3 w-5/6" />
                <Skeleton className="h-3 w-4/6" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            </div>
          </div>
          <div className="hidden lg:block w-px bg-slate-200 my-2"></div>
          <div className="flex-1 flex gap-6">
            <div className="space-y-4 w-1/2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
            <div className="space-y-4 w-1/2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>

      {/* Tables/Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <Skeleton className="h-[400px] w-full rounded-xl" />
        </div>
        <div className="lg:col-span-1">
          <Skeleton className="h-[400px] w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function AccountOverview() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = React.useState<'customer' | 'supplier'>('customer');
  const [kpiPeriod, setKpiPeriod] = React.useState<string>('ytd');

  const { data: account, isLoading: isAccountLoading } = useQuery({
    queryKey: ['account', id],
    queryFn: async () => {
      if (!id) return null;
      const response = await companyMasterService.getCompanyById(id);
      const data = response?.data || response;
      return data?.results?.[0] || (Array.isArray(data) ? data[0] : data) || null;
    },
    enabled: !!id
  });

  React.useEffect(() => {
    if (account) {
      if (Number(account.cust_supp) === 1) {
        setActiveTab('supplier');
      } else {
        setActiveTab('customer');
      }
    }
  }, [account]);

  const { data: overviewDetails, isLoading: isDetailsLoading } = useQuery({
    queryKey: ['accountOverviewDetails', id, activeTab],
    queryFn: async () => {
      if (!id) return null;
      const toDate = new Date().toISOString().split('T')[0];
      const fromDate = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split('T')[0];
      const payload: any = {
        from_date: fromDate,
        to_date: toDate
      };
      if (activeTab === 'supplier') {
        payload.supplier_id = parseInt(String(id), 10);
      } else {
        payload.customer_id = parseInt(String(id), 10);
      }
      const response = activeTab === 'supplier'
        ? await companyMasterService.getSupplierOverviewDetails(payload)
        : await companyMasterService.getCustomerOverviewDetails(payload);
      return response?.data || response;
    },
    enabled: !!id
  });

  const { data: overviewFinancials, isLoading: isFinancialsLoading } = useQuery({
    queryKey: ['accountOverviewFinancials', id, activeTab, kpiPeriod],
    queryFn: async () => {
      if (!id) return null;
      const toDate = new Date().toISOString().split('T')[0];
      const fromDate = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split('T')[0];
      const payload: any = {
        from_date: fromDate,
        to_date: toDate,
        period: kpiPeriod
      };
      if (activeTab === 'supplier') {
        payload.supplier_id = parseInt(String(id), 10);
      } else {
        payload.customer_id = parseInt(String(id), 10);
      }
      const response = activeTab === 'supplier'
        ? await companyMasterService.getSupplierOverviewFinancials(payload)
        : await companyMasterService.getCustomerOverviewFinancials(payload);
      return response?.data || response;
    },
    placeholderData: (prev: any) => prev,
    enabled: !!id
  });

  const { data: overviewInteractions, isLoading: isInteractionsLoading } = useQuery({
    queryKey: ['accountOverviewInteractions', id, activeTab],
    queryFn: async () => {
      if (!id) return null;
      const toDate = new Date().toISOString().split('T')[0];
      const fromDate = new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split('T')[0];
      const payload: any = {
        from_date: fromDate,
        to_date: toDate
      };
      if (activeTab === 'supplier') {
        payload.supplier_id = parseInt(String(id), 10);
      } else {
        payload.customer_id = parseInt(String(id), 10);
      }
      const response = activeTab === 'supplier'
        ? await companyMasterService.getSupplierOverviewInteractions(payload)
        : await companyMasterService.getCustomerOverviewInteractions(payload);
      return response?.data || response;
    },
    enabled: !!id
  });

  if (isAccountLoading || isDetailsLoading || isFinancialsLoading || isInteractionsLoading) {
    return <AccountOverviewSkeleton />;
  }

  if (Number(account?.cust_supp) === 2) {
    return <CombinedOverviewContent account={account} overviewDetails={overviewDetails} overviewFinancials={overviewFinancials} overviewInteractions={overviewInteractions} activeTab={activeTab} setActiveTab={setActiveTab} kpiPeriod={kpiPeriod} setKpiPeriod={setKpiPeriod} />;
  }

  if (Number(account?.cust_supp) === 1) {
    return <SupplierOverviewContent account={account} overviewDetails={overviewDetails} overviewFinancials={overviewFinancials} overviewInteractions={overviewInteractions} />;
  }

  return <CustomerOverviewContent account={account} overviewDetails={overviewDetails} overviewFinancials={overviewFinancials} overviewInteractions={overviewInteractions} kpiPeriod={kpiPeriod} setKpiPeriod={setKpiPeriod} />;
}
