import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, Variants } from 'motion/react';
import {
  AlertTriangle,
  AlertCircle,
  Clock,
  CheckCircle2,
  TrendingUp,
  Download,
  RefreshCw,
  Eye,
  Building2,
  ShieldAlert,
  Calendar,
  Layers,
  ArrowUpRight,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Filter,
  CheckCircle,
  PieChart as PieChartIcon,
  BarChart3,
  Timer
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { toast } from 'sonner';

import { useStore } from '@/store/useStore';
import { complaintService } from '@/services/complaintService';
import { 
  ComplaintDashboardStats, 
  DashboardRecentComplaint 
} from '@/types/complaint';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ComplaintModuleHeader } from './ComplaintModuleHeader';
import { cn } from '@/lib/utils';

// Color Palette for Categories & Distribution
const CATEGORY_COLORS = [
  '#f43f5e', // Rose
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#64748b', // Slate
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring' as const,
      damping: 24,
      stiffness: 300,
    },
  },
};

export default function ComplaintDashboardPage() {
  const navigate = useNavigate();
  const { primaryColor, mode } = useStore();
  const isDark = mode === 'dark';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<ComplaintDashboardStats | null>(null);

  // Period and Module Filter States
  const [selectedPeriod, setSelectedPeriod] = useState<'7d' | '30d' | '90d' | '6m' | 'all'>('6m');
  const [selectedModule, setSelectedModule] = useState<'all' | 'Trading' | 'Store'>('all');
  const [isExporting, setIsExporting] = useState(false);

  // Fetch Dashboard Analytics
  const loadDashboardData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const filters: any = {};
      if (selectedModule !== 'all') {
        filters.complaint_type = selectedModule;
      }

      // Calculate period dates
      if (selectedPeriod !== 'all') {
        const now = new Date();
        now.setHours(23, 59, 59, 999);
        const past = new Date();
        if (selectedPeriod === '7d') past.setDate(now.getDate() - 7);
        else if (selectedPeriod === '30d') past.setDate(now.getDate() - 30);
        else if (selectedPeriod === '90d') past.setDate(now.getDate() - 90);
        else if (selectedPeriod === '6m') {
          past.setMonth(now.getMonth() - 6);
          past.setDate(1);
        }
        past.setHours(0, 0, 0, 0);
        filters.dateFrom = past;
        filters.dateTo = now;
      }

      const res = await complaintService.getDashboardStats(filters, isManualRefresh);
      const rawRes: any = res;
      const dashboardStats = rawRes?.kpis ? rawRes : (rawRes?.data?.kpis ? rawRes.data : rawRes?.data || rawRes);
      setData(dashboardStats);
      if (isManualRefresh) {
        toast.success('Complaint analytics updated');
      }
    } catch (err: any) {
      console.error('Failed to load complaint dashboard stats:', err);
      toast.error('Could not refresh complaint telemetry');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod, selectedModule]);

  // Export CSV Action
  const handleExportCSV = async () => {
    if (isExporting) return;
    try {
      setIsExporting(true);
      const filters: any = {};
      if (selectedModule !== 'all') filters.complaint_type = selectedModule;
      if (selectedPeriod !== 'all') {
        const now = new Date();
        now.setHours(23, 59, 59, 999);
        const past = new Date();
        if (selectedPeriod === '7d') past.setDate(now.getDate() - 7);
        else if (selectedPeriod === '30d') past.setDate(now.getDate() - 30);
        else if (selectedPeriod === '90d') past.setDate(now.getDate() - 90);
        else if (selectedPeriod === '6m') {
          past.setMonth(now.getMonth() - 6);
          past.setDate(1);
        }
        past.setHours(0, 0, 0, 0);
        filters.dateFrom = past;
        filters.dateTo = now;
      }
      const blob = await complaintService.exportComplaints(filters);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `complaints_analytics_${selectedModule.toLowerCase()}_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Complaint intelligence report exported successfully');
    } catch (err: any) {
      console.error('Failed to export CSV report:', err);
      toast.error('Failed to export CSV report');
    } finally {
      setIsExporting(false);
    }
  };

  const kpis = data?.kpis || {
    total: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    rejected: 0,
    resolution_rate: 0,
    avg_resolution_days: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  // Custom Chart Tooltips
  const CustomAreaTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-3 shadow-lg backdrop-blur-md text-xs">
          <p className="font-bold text-slate-800 dark:text-slate-100 mb-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
            {label} 2026 Trend
          </p>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primaryColor }} />
                Total Registered:
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{payload[0]?.value || 0}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Resolved:
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{payload[1]?.value || 0}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Open / Action:
              </span>
              <span className="font-bold text-rose-600 dark:text-rose-400">{payload[2]?.value || 0}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const p = payload[0];
      return (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-2.5 shadow-lg backdrop-blur-md text-xs">
          <p className="font-bold text-slate-900 dark:text-slate-100">{p.name}</p>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-semibold text-slate-800 dark:text-slate-200">{p.value} complaints</span> ({p.payload?.percentage || 0}%)
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto min-h-screen">
      {/* Unified Module Navigation Header */}
      <ComplaintModuleHeader
        title="Complaints Analytics & Insights"
        subtitle="Real-time incident tracking, root cause diagnostics, supplier quality scorecards, and resolution velocity."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="gap-2 border-slate-200 dark:border-slate-800 cursor-pointer shadow-xs"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={isExporting}
              className="gap-2 border-slate-200 dark:border-slate-800 cursor-pointer shadow-xs"
            >
              <Download className={cn('w-3.5 h-3.5', isExporting && 'animate-pulse')} />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        }
      />

      {/* Filter Control Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        {/* Module Scope Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 px-2 shrink-0">
            <Layers className="w-3.5 h-3.5" /> Scope:
          </span>
          {(['all', 'Trading', 'Store'] as const).map((mod) => (
            <button
              key={mod}
              onClick={() => setSelectedModule(mod)}
              className={cn(
                'px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0',
                selectedModule === mod
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              {mod === 'all' ? 'All Modules' : mod}
            </button>
          ))}
        </div>

        {/* Time Window Buttons */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 px-2 shrink-0">
            <Calendar className="w-3.5 h-3.5" /> Period:
          </span>
          {([
            { id: '7d', label: '7D' },
            { id: '30d', label: '30D' },
            { id: '90d', label: '90D' },
            { id: '6m', label: '6M' },
            { id: 'all', label: 'All' },
          ] as const).map((period) => (
            <button
              key={period.id}
              onClick={() => setSelectedPeriod(period.id)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                selectedPeriod === period.id
                  ? 'text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
              style={selectedPeriod === period.id ? { backgroundColor: primaryColor } : undefined}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-6 animate-pulse">
          {/* Skeleton KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col justify-between">
                <div className="h-3 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-8 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="h-2.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
              </div>
            ))}
          </div>

          {/* Skeleton Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between">
              <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-72 w-full bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
            </div>
            <div className="h-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between">
              <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-56 w-56 mx-auto rounded-full bg-slate-100 dark:bg-slate-800/50" />
              <div className="h-8 w-full bg-slate-100 dark:bg-slate-800/50 rounded" />
            </div>
          </div>

          {/* Skeleton Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between">
              <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="space-y-3 mt-4">
                {[...Array(4)].map((_, j) => (
                  <div key={j} className="h-10 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
                ))}
              </div>
            </div>
            <div className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col justify-between">
              <div className="h-4 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="grid grid-cols-3 gap-4 mt-4">
                {[...Array(3)].map((_, j) => (
                  <div key={j} className="h-28 bg-slate-100 dark:bg-slate-800/50 rounded-xl" />
                ))}
              </div>
              <div className="h-10 bg-slate-100 dark:bg-slate-800/50 rounded-xl mt-4" />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Cards Grid */}
          <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
      >
        {/* Total Complaints */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Volume
            </span>
            <div 
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {kpis.total}
            </h3>
            <Badge variant="outline" className="text-[10px] font-semibold text-slate-500">
              {selectedModule === 'all' ? 'All Types' : selectedModule}
            </Badge>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Cumulative registered disputes</p>
        </motion.div>

        {/* Open & Action Needed */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/60 dark:border-rose-900/40 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
              Open / Action
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-rose-600 dark:text-rose-400">
              {kpis.open}
            </h3>
            <span className="text-xs font-semibold text-rose-500 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-full">
              {kpis.total > 0 ? `${Math.round((kpis.open / kpis.total) * 100)}%` : '0%'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Awaiting investigation</p>
        </motion.div>

        {/* Under Investigation */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/60 dark:border-amber-900/40 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              In Review
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              {kpis.in_progress}
            </h3>
            <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full">
              In Flight
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Supplier response pending</p>
        </motion.div>

        {/* Resolution Rate */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/60 dark:border-emerald-900/40 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Resolution
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {kpis.resolution_rate}%
            </h3>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {kpis.resolved} closed
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-700"
              style={{ width: `${Math.min(kpis.resolution_rate, 100)}%` }}
            />
          </div>
        </motion.div>

        {/* Avg Resolution Turnaround */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Turnaround
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {kpis.avg_resolution_days}
            </h3>
            <span className="text-xs font-semibold text-sky-600 bg-sky-50 dark:bg-sky-950/50 px-2 py-0.5 rounded-full">
              Days avg
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Dispute to settlement time</p>
        </motion.div>

        {/* Critical & High Priority */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Severe Risk
            </span>
            <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <h3 className="text-3xl font-extrabold text-red-600 dark:text-red-400">
              {kpis.critical + kpis.high}
            </h3>
            <span className="text-xs font-semibold text-red-600 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded-full">
              {kpis.critical} Critical
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{kpis.high} High priority cases</p>
        </motion.div>
      </motion.div>

      {/* Primary Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 6-Month Trajectory Area Chart (2 Cols) */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" style={{ color: primaryColor }} />
                Resolution Velocity & Monthly Volume
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comparison of newly registered disputes vs settled & closed cases
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryColor }} />
                Registered
              </span>
              <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Resolved
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data?.monthly_trend || []}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="primaryGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={primaryColor} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={primaryColor} stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} opacity={0.6} />
                <XAxis 
                  dataKey="month" 
                  stroke={isDark ? '#94a3b8' : '#64748b'} 
                  fontSize={11} 
                  tickLine={false} 
                />
                <YAxis 
                  stroke={isDark ? '#94a3b8' : '#64748b'} 
                  fontSize={11} 
                  tickLine={false} 
                  allowDecimals={false} 
                />
                <Tooltip content={<CustomAreaTooltip />} />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke={primaryColor}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#primaryGradient)"
                  name="Total"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#emeraldGradient)"
                  name="Resolved"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Root Cause & Category Donut Chart (1 Col) */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-violet-500" />
              Category & Root Cause
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Breakdown of defect types and complaint reasons
            </p>
          </div>

          <div className="h-56 relative my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.category_distribution || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="count"
                  nameKey="category"
                >
                  {(data?.category_distribution || []).map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      stroke={isDark ? '#1e293b' : '#ffffff'}
                      strokeWidth={2}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            {/* Center Stat inside Donut */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
                {kpis.total}
              </span>
              <span className="text-[10px] uppercase font-semibold text-slate-400">
                Cases
              </span>
            </div>
          </div>

          {/* Category Badges Legend */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {(data?.category_distribution || []).slice(0, 6).map((item, idx) => (
              <div 
                key={item.category} 
                className="flex items-center justify-between p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60"
              >
                <span className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-300 font-medium">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                  />
                  <span className="truncate">{item.category}</span>
                </span>
                <span className="font-bold text-slate-900 dark:text-slate-100 ml-1">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secondary Analytics Row: Priority Matrix & Module Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Priority Matrix */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                Severity & Risk Priority Distribution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active dispute distribution by urgency level
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            {[
              { label: 'Critical', count: kpis.critical, color: '#ef4444', desc: 'Urgent production stoppage' },
              { label: 'High', count: kpis.high, color: '#f59e0b', desc: 'Significant quality defect' },
              { label: 'Medium', count: kpis.medium, color: '#3b82f6', desc: 'Packaging or delivery deviation' },
              { label: 'Low', count: kpis.low, color: '#64748b', desc: 'Minor clerical or document issue' },
            ].map((p) => {
              const pct = kpis.total > 0 ? Math.round((p.count / kpis.total) * 100) : 0;
              return (
                <div key={p.label} className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.label} Severity
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {p.count} <span className="text-slate-400 font-normal">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: p.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Module Type Distribution (Trading, Store) */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-500" />
                Operational Module Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Complaints distribution across business workflows
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            {(data?.module_distribution || [
              { name: 'Trading', count: 0 },
              { name: 'Agency', count: 0 },
              { name: 'Store', count: 0 }
            ]).map((mod, idx) => {
              const bgColors = [
                'from-rose-500/10 to-rose-500/5 text-rose-600 border-rose-200/60 dark:border-rose-900/40',
                'from-blue-500/10 to-blue-500/5 text-blue-600 border-blue-200/60 dark:border-blue-900/40',
                'from-emerald-500/10 to-emerald-500/5 text-emerald-600 border-emerald-200/60 dark:border-emerald-900/40',
              ];
              const pct = kpis.total > 0 ? Math.round((mod.count / kpis.total) * 100) : 0;
              return (
                <div
                  key={mod.name}
                  className={cn(
                    'p-4 rounded-xl border bg-gradient-to-br flex flex-col justify-between',
                    bgColors[idx % bgColors.length]
                  )}
                >
                  <span className="text-xs font-bold uppercase tracking-wider">{mod.name}</span>
                  <div className="mt-4">
                    <span className="text-2xl font-black text-slate-900 dark:text-slate-100">
                      {mod.count}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">{pct}% of incidents</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">💡 Process Recommendation:</span>{' '}
            Trading and Store complaints carry direct inventory liabilities. Review Root Cause Analysis (RCA) records before approving supplier credit notes.
          </div>
        </div>
      </div>

      {/* Operational Scorecards: Top Problem Suppliers & Top Affected Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Suppliers Quality Scorecard */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-500" />
                Supplier Defect Telemetry & Scorecard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Suppliers with the highest quality dispute counts
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/complaints/list')}
              className="text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              View in Register
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-5">Supplier</th>
                  <th className="py-3 px-3 text-center">Incidents</th>
                  <th className="py-3 px-3 text-center">Resolution</th>
                  <th className="py-3 px-5 text-right">Risk Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {(data?.top_suppliers || []).map((s) => {
                  let riskBadge = (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400">
                      Healthy
                    </span>
                  );
                  if (s.resolution_rate < 40) {
                    riskBadge = (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400">
                        High Risk
                      </span>
                    );
                  } else if (s.resolution_rate < 70) {
                    riskBadge = (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400">
                        Moderate
                      </span>
                    );
                  }

                  return (
                    <tr 
                      key={s.id} 
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                      onClick={() => navigate(`/complaints/list?supplier=${s.name}`)}
                    >
                      <td className="py-3.5 px-5">
                        <span className="font-bold text-slate-900 dark:text-slate-100 block truncate max-w-[200px]">
                          {s.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{s.code}</span>
                      </td>
                      <td className="py-3.5 px-3 text-center font-extrabold text-slate-900 dark:text-slate-100">
                        {s.count}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {s.resolution_rate}%
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {riskBadge}
                      </td>
                    </tr>
                  );
                })}

                {(!data?.top_suppliers || data.top_suppliers.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      No supplier quality disputes recorded in selected scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Affected Customers */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-500" />
                Customer Impact & Frequency
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Customers most impacted by delivery or quality defects
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/complaints/list')}
              className="text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              View in Register
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-5">Customer Account</th>
                  <th className="py-3 px-3 text-center">Incident Count</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {(data?.top_customers || []).map((c) => (
                  <tr 
                    key={c.id} 
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    onClick={() => navigate(`/complaints/list?customer=${c.name}`)}
                  >
                    <td className="py-3.5 px-5">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block truncate max-w-[240px]">
                        {c.name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">{c.code}</span>
                    </td>
                    <td className="py-3.5 px-3 text-center font-extrabold text-slate-900 dark:text-slate-100">
                      {c.count}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px] gap-1 px-2.5 border-slate-200 dark:border-slate-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/complaints/list?customer=${c.name}`);
                        }}
                      >
                        Inspect
                        <ChevronRight className="w-3 h-3" />
                      </Button>
                    </td>
                  </tr>
                ))}

                {(!data?.top_customers || data.top_customers.length === 0) && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">
                      No customer quality incidents recorded in selected scope.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Live Incident Stream: Recent Complaints Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              Live Quality Incident Stream
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Latest complaints logged into the ERP system
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => navigate('/complaints/create')}
              size="sm"
              className="text-xs font-semibold text-white shadow-xs gap-1.5 cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Register New Complaint
            </Button>
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-5">Complaint No & Date</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-3 text-center">Category</th>
                <th className="py-3 px-3 text-center">Priority</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {(data?.recent_complaints || []).map((rc) => {
                let priorityPill = (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {rc.priority}
                  </span>
                );
                if (rc.priority === 'Critical') {
                  priorityPill = (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200/60 dark:bg-red-950/40 dark:text-red-400">
                      Critical
                    </span>
                  );
                } else if (rc.priority === 'High') {
                  priorityPill = (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400">
                      High
                    </span>
                  );
                }

                let statusBadge = (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {rc.status}
                  </span>
                );
                if (rc.status === 'Open') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      Open
                    </span>
                  );
                } else if (rc.status === 'Settled' || rc.status === 'Closed' || rc.status === 'Resolved') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400">
                      <CheckCircle className="w-3 h-3 text-emerald-500" />
                      {rc.status}
                    </span>
                  );
                } else if (rc.status === 'Under Investigation' || rc.status === 'Supplier Responded') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400">
                      <Clock className="w-3 h-3 text-amber-500" />
                      In Review
                    </span>
                  );
                } else if (rc.status === 'Rejected') {
                  statusBadge = (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200/60 dark:bg-red-950/40 dark:text-red-400">
                      Rejected
                    </span>
                  );
                }

                return (
                  <tr
                    key={rc.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    onClick={() => navigate(`/complaints/overview/${rc.id}`)}
                  >
                    <td className="py-3.5 px-5">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 block">
                        {rc.complaint_no}
                      </span>
                      <span className="text-[10px] text-slate-400">{rc.complaint_date}</span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200 max-w-[220px] truncate">
                      {rc.subject || 'Quality deviation report'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 max-w-[150px] truncate">
                      {rc.customer_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 max-w-[150px] truncate">
                      {rc.supplier_name}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[10px]">
                        {rc.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center">{priorityPill}</td>
                    <td className="py-3.5 px-3 text-center">{statusBadge}</td>
                    <td className="py-3.5 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/complaints/overview/${rc.id}`)}
                        className="h-7 w-7 p-0 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        title="View Investigation Overview"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}

              {(!data?.recent_complaints || data.recent_complaints.length === 0) && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No recent complaints logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive Cards View */}
        <div className="block md:hidden p-3 space-y-3">
          {(data?.recent_complaints || []).map((rc) => (
            <div
              key={rc.id}
              onClick={() => navigate(`/complaints/overview/${rc.id}`)}
              className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2 shadow-2xs cursor-pointer hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div>
                  <span className="font-bold text-xs text-blue-600 dark:text-blue-400 block">{rc.complaint_no}</span>
                  <span className="text-[10px] text-slate-400 font-mono">{rc.complaint_date}</span>
                </div>
                <Badge variant="outline" className="text-[10px] font-medium">
                  {rc.status}
                </Badge>
              </div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">{rc.subject}</p>
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1">
                <span className="truncate max-w-[180px]">Customer: <strong className="text-slate-800 dark:text-slate-200">{rc.customer_name}</strong></span>
                <span className="text-[10px] font-bold uppercase text-slate-500">{rc.priority}</span>
              </div>
            </div>
          ))}
          {(!data?.recent_complaints || data.recent_complaints.length === 0) && (
            <div className="py-6 text-center text-xs text-slate-400">
              No recent complaints logged yet.
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
