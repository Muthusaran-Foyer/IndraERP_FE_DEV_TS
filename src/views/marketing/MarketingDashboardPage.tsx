import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  Users, 
  Building2, 
  Target, 
  TrendingUp, 
  ArrowUpRight, 
  PhoneCall, 
  DollarSign,
  RefreshCw,
  Plus,
  Search,
  ExternalLink,
  Award,
  Layers,
  Sparkles,
  PieChart as PieChartIcon,
  BarChart3,
  Calendar,
  Briefcase,
  ChevronRight,
  Filter,
  CheckCircle2,
  Clock,
  Globe
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { NavLink, useNavigate } from 'react-router-dom';
import { leadService } from '@/services/marketing/leadService';
import { dealService } from '@/services/marketing/dealService';
import { toast } from 'sonner';

// Curated modern palette for charts
const SOURCE_PALETTE = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#64748b'];
const STAGE_COLORS: Record<string, string> = {
  'qualification': '#3b82f6',
  'proposal': '#8b5cf6',
  'negotiation': '#f59e0b',
  'closed won': '#10b981',
  'won': '#10b981',
  'closed lost': '#ef4444',
  'lost': '#ef4444',
  'other': '#94a3b8'
};

export default function MarketingDashboardPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  // Loading and error states
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Raw API Data
  const [leadsList, setLeadsList] = useState<any[]>([]);
  const [dealsList, setDealsList] = useState<any[]>([]);
  const [pipelineData, setPipelineData] = useState<any>(null);
  const [dealKPIs, setDealKPIs] = useState<any>(null);

  // Filters State
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'leads' | 'deals' | 'industries'>('leads');

  // Fetch all live marketing data
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      // 1. Fetch leads list
      const leadsRes: any = await leadService.getLeads().catch(err => {
        console.warn("Failed to load leads list:", err);
        return [];
      });
      const leadsRaw = leadsRes?.data?.results || leadsRes?.results || (Array.isArray(leadsRes?.data) ? leadsRes.data : (Array.isArray(leadsRes) ? leadsRes : []));
      setLeadsList(Array.isArray(leadsRaw) ? leadsRaw : []);

      // 2. Fetch deals list
      const dealsRes: any = await dealService.getDeals().catch(err => {
        console.warn("Failed to load deals list:", err);
        return [];
      });
      const dealsRaw = dealsRes?.data?.results || dealsRes?.data || dealsRes?.results || (Array.isArray(dealsRes) ? dealsRes : []);
      setDealsList(Array.isArray(dealsRaw) ? dealsRaw : []);

      // 3. Fetch sales pipeline summary
      const pipeRes: any = await leadService.getSalesPipeline(isRefresh).catch(err => {
        console.warn("Failed to load sales pipeline metrics:", err);
        return null;
      });
      const pipeData = pipeRes?.data || pipeRes;
      setPipelineData(pipeData?.data || pipeData);

      // 4. Fetch Deal screen KPIs
      const kpisRes: any = await dealService.getDealKPIs().catch(err => {
        console.warn("Failed to load deal KPIs:", err);
        return null;
      });
      if (kpisRes?.data?.data) {
        setDealKPIs(kpisRes.data.data);
      } else if (kpisRes?.data) {
        setDealKPIs(kpisRes.data);
      }

      if (isRefresh) {
        toast.success("Marketing dashboard updated with latest live data");
      }
    } catch (error) {
      console.error("Dashboard data load error:", error);
      toast.error("Error loading marketing data from server");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Unique list of owners for filter
  const availableOwners = useMemo(() => {
    const owners = new Set<string>();
    leadsList.forEach(l => {
      if (l.Lead_Owner && l.Lead_Owner.trim()) owners.add(l.Lead_Owner.trim());
    });
    dealsList.forEach(d => {
      if (d.Deal_Owner && d.Deal_Owner.trim()) owners.add(d.Deal_Owner.trim());
    });
    return Array.from(owners);
  }, [leadsList, dealsList]);

  // Helper date filter
  const isWithinPeriod = useCallback((dateStr?: string | null) => {
    if (!dateStr || periodFilter === 'all') return true;
    const itemDate = new Date(dateStr);
    if (isNaN(itemDate.getTime())) return true;
    const now = new Date();

    if (periodFilter === '30days') {
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return itemDate >= past30;
    }
    if (periodFilter === 'this_month') {
      return itemDate.getFullYear() === now.getFullYear() && itemDate.getMonth() === now.getMonth();
    }
    if (periodFilter === 'this_year') {
      return itemDate.getFullYear() === now.getFullYear();
    }
    return true;
  }, [periodFilter]);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leadsList.filter(lead => {
      if (ownerFilter !== 'all' && lead.Lead_Owner !== ownerFilter) return false;
      if (!isWithinPeriod(lead.Created_Date || lead.created_at)) return false;
      return true;
    });
  }, [leadsList, ownerFilter, isWithinPeriod]);

  // Filtered Deals
  const filteredDeals = useMemo(() => {
    return dealsList.filter(deal => {
      if (ownerFilter !== 'all' && deal.Deal_Owner !== ownerFilter) return false;
      if (!isWithinPeriod(deal.Created_Date || deal.ExpClosing_Date || deal.Won_Deal_Date)) return false;
      return true;
    });
  }, [dealsList, ownerFilter, isWithinPeriod]);

  // Currency Formatter
  const formatCurrency = (val: number | string | undefined | null) => {
    const num = Number(val) || 0;
    return num.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  };

  // 1. Executive KPIs (Dynamically calculated from filtered live records)
  const totalLeadsCount = filteredLeads.length;
  const totalDealsCount = filteredDeals.length;
  const totalPipelineValue = filteredDeals.reduce((sum, d) => sum + (Number(d.Amount) || 0), 0);
  
  const wonDeals = filteredDeals.filter(d => {
    const stage = (d.Deal_Stage || '').toLowerCase();
    const type = (d.Deal_Type || '').toLowerCase();
    return stage.includes('won') || type.includes('won');
  });
  const wonDealsCount = wonDeals.length;
  const wonDealsValue = wonDeals.reduce((sum, d) => sum + (Number(d.Amount) || 0), 0);
  
  const conversionRate = totalLeadsCount > 0 
    ? Math.round((totalDealsCount / totalLeadsCount) * 100) 
    : 0;

  const winRate = totalDealsCount > 0 
    ? Math.round((wonDealsCount / totalDealsCount) * 100) 
    : 0;

  const avgDealValue = totalDealsCount > 0 
    ? Math.round(totalPipelineValue / totalDealsCount) 
    : 0;

  // 2. Lead Source Distribution (Real breakdown)
  const leadSourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredLeads.forEach(lead => {
      const src = lead.LeadSource && lead.LeadSource.trim() !== '' ? lead.LeadSource.trim() : 'Website / Direct';
      counts[src] = (counts[src] || 0) + 1;
    });

    const entries = Object.entries(counts).map(([name, value], idx) => ({
      name,
      value,
      percentage: totalLeadsCount > 0 ? Math.round((value / totalLeadsCount) * 100) : 0,
      color: SOURCE_PALETTE[idx % SOURCE_PALETTE.length]
    }));

    return entries.sort((a, b) => b.value - a.value);
  }, [filteredLeads, totalLeadsCount]);

  // 3. Lead Funnel by Status (Real breakdown)
  const leadStatusFunnel = useMemo(() => {
    const statusMap: Record<string, number> = {};
    filteredLeads.forEach(lead => {
      let st = (lead.Lead_Status || 'Open').toLowerCase().trim();
      st = st.charAt(0).toUpperCase() + st.slice(1);
      statusMap[st] = (statusMap[st] || 0) + 1;
    });

    return Object.entries(statusMap).map(([status, count]) => ({
      status,
      count
    })).sort((a, b) => b.count - a.count);
  }, [filteredLeads]);

  // 4. Sales Pipeline by Deal Stage (Real breakdown)
  const dealStagesPipeline = useMemo(() => {
    const stageMap: Record<string, { count: number; value: number }> = {};
    filteredDeals.forEach(deal => {
      let stage = (deal.Deal_Stage || 'Qualification').trim();
      if (!stageMap[stage]) {
        stageMap[stage] = { count: 0, value: 0 };
      }
      stageMap[stage].count += 1;
      stageMap[stage].value += Number(deal.Amount) || 0;
    });

    return Object.entries(stageMap).map(([stage, info]) => {
      const stageKey = stage.toLowerCase();
      let color = STAGE_COLORS.other;
      for (const [k, c] of Object.entries(STAGE_COLORS)) {
        if (stageKey.includes(k)) {
          color = c;
          break;
        }
      }
      const pctOfTotal = totalPipelineValue > 0 ? Math.round((info.value / totalPipelineValue) * 100) : 0;
      return {
        stage,
        count: info.count,
        value: info.value,
        pct: pctOfTotal,
        color
      };
    }).sort((a, b) => b.value - a.value);
  }, [filteredDeals, totalPipelineValue]);

  // 5. Team Rep Performance (Leads & Deals by Owner)
  const ownerPerformance = useMemo(() => {
    const reps: Record<string, { leads: number; deals: number; value: number }> = {};
    filteredLeads.forEach(l => {
      const owner = l.Lead_Owner?.trim() || 'Unassigned';
      if (!reps[owner]) reps[owner] = { leads: 0, deals: 0, value: 0 };
      reps[owner].leads += 1;
    });
    filteredDeals.forEach(d => {
      const owner = d.Deal_Owner?.trim() || 'Unassigned';
      if (!reps[owner]) reps[owner] = { leads: 0, deals: 0, value: 0 };
      reps[owner].deals += 1;
      reps[owner].value += Number(d.Amount) || 0;
    });

    return Object.entries(reps).map(([owner, stat]) => ({
      owner,
      leads: stat.leads,
      deals: stat.deals,
      value: stat.value
    })).sort((a, b) => b.value - a.value);
  }, [filteredLeads, filteredDeals]);

  // 6. Industries Breakdown
  const industryBreakdown = useMemo(() => {
    const indMap: Record<string, { count: number; turnover: number }> = {};
    filteredLeads.forEach(l => {
      const ind = l.Lead_Industry?.trim() || 'General / Unspecified';
      if (!indMap[ind]) indMap[ind] = { count: 0, turnover: 0 };
      indMap[ind].count += 1;
      indMap[ind].turnover += Number(l.LeadCompanyTurnOver) || 0;
    });

    return Object.entries(indMap).map(([industry, data]) => ({
      industry,
      count: data.count,
      turnover: data.turnover
    })).sort((a, b) => b.count - a.count);
  }, [filteredLeads]);

  // Search in tables
  const displayedLeads = useMemo(() => {
    if (!tableSearch.trim()) return filteredLeads.slice(0, 10);
    const q = tableSearch.toLowerCase().trim();
    return filteredLeads.filter(l => {
      const name = `${l.LeadFirstName || ''} ${l.LeadLastName || ''}`.toLowerCase();
      const comp = (l.CompanyName || '').toLowerCase();
      const src = (l.LeadSource || '').toLowerCase();
      const owner = (l.Lead_Owner || '').toLowerCase();
      return name.includes(q) || comp.includes(q) || src.includes(q) || owner.includes(q);
    }).slice(0, 10);
  }, [filteredLeads, tableSearch]);

  const displayedDeals = useMemo(() => {
    if (!tableSearch.trim()) return filteredDeals.slice(0, 10);
    const q = tableSearch.toLowerCase().trim();
    return filteredDeals.filter(d => {
      const name = (d.Deal_Name || '').toLowerCase();
      const acc = (d.Account_Name || '').toLowerCase();
      const owner = (d.Deal_Owner || '').toLowerCase();
      const stage = (d.Deal_Stage || '').toLowerCase();
      return name.includes(q) || acc.includes(q) || owner.includes(q) || stage.includes(q);
    }).slice(0, 10);
  }, [filteredDeals, tableSearch]);

  const getStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s.includes('won') || s.includes('converted')) return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400';
    if (s.includes('lost') || s.includes('unqualified')) return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400';
    if (s.includes('proposal')) return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400';
    if (s.includes('qualified') || s.includes('contacted')) return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400';
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400';
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left pb-12"
    >
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/marketing/leads">Marketing</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Dashboard</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header with Title and Global Actions */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Marketing Analytics Dashboard
            </h1>
            <Badge variant="outline" className="text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30">
              Live Data
            </Badge>
          </div>
          <p className="text-muted-foreground text-xs md:text-sm mt-1">
            Real-time performance metrics across inbound lead acquisition, sales pipeline, and deal conversions.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Filter */}
          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="w-[140px] h-9 text-xs border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <SelectValue placeholder="Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="this_month">This Month</SelectItem>
              <SelectItem value="30days">Last 30 Days</SelectItem>
              <SelectItem value="this_year">This Year</SelectItem>
            </SelectContent>
          </Select>

          {/* Owner Filter */}
          {availableOwners.length > 0 && (
            <Select value={ownerFilter} onValueChange={setOwnerFilter}>
              <SelectTrigger className="w-[150px] h-9 text-xs border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <SelectValue placeholder="Owner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Owners</SelectItem>
                {availableOwners.map(owner => (
                  <SelectItem key={owner} value={owner}>{owner}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Refresh Button */}
          <Button 
            variant="outline"
            size="sm"
            onClick={() => loadDashboardData(true)}
            disabled={refreshing}
            className="h-9 px-3 gap-1.5 text-xs font-semibold border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {/* New Lead Quick Action */}
          <Button 
            size="sm"
            onClick={() => navigate('/marketing/leads/create')}
            className="h-9 px-3.5 text-xs font-bold gap-1.5 text-white shadow-xs"
            style={{ backgroundColor: primaryColor }}
          >
            <Plus className="h-3.5 w-3.5" /> New Lead
          </Button>

          {/* New Deal Quick Action */}
          <Button 
            variant="outline"
            size="sm"
            onClick={() => navigate('/marketing/opportunities/create')}
            className="h-9 px-3.5 text-xs font-bold gap-1.5 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> New Deal
          </Button>
        </div>
      </div>

      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* Total Leads */}
        <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden relative">
          <div className="h-1 w-full bg-blue-500 absolute top-0 left-0" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Qualified Leads
            </CardTitle>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/50 rounded-lg">
              <Users className="h-4 w-4 text-blue-600" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
              {loading ? '...' : totalLeadsCount}
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500 font-medium">
                {totalDealsCount} converted to deals
              </span>
              <Badge variant="outline" className="text-[10px] font-bold bg-blue-50 text-blue-700 border-blue-200">
                {conversionRate}% rate
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Total Pipeline Value */}
        <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden relative">
          <div className="h-1 w-full bg-emerald-500 absolute top-0 left-0" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Pipeline Value
            </CardTitle>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 rounded-lg">
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
              {loading ? '...' : formatCurrency(totalPipelineValue)}
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500 font-medium">
                Across {totalDealsCount} opportunities
              </span>
              <span className="text-emerald-600 font-bold flex items-center text-[11px]">
                <ArrowUpRight className="h-3 w-3 mr-0.5" /> Active
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Deals Won & Win Rate */}
        <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden relative">
          <div className="h-1 w-full bg-purple-500 absolute top-0 left-0" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Closed / Won Deals
            </CardTitle>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/50 rounded-lg">
              <Award className="h-4 w-4 text-purple-600" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
              {loading ? '...' : wonDealsCount}
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500 font-medium truncate">
                {formatCurrency(wonDealsValue)} won
              </span>
              <Badge variant="outline" className="text-[10px] font-bold bg-purple-50 text-purple-700 border-purple-200">
                {winRate}% win rate
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Average Deal Value */}
        <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden relative">
          <div className="h-1 w-full bg-amber-500 absolute top-0 left-0" />
          <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Avg Deal Size
            </CardTitle>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/50 rounded-lg">
              <TrendingUp className="h-4 w-4 text-amber-600" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
              {loading ? '...' : formatCurrency(avgDealValue)}
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-500 font-medium">
                {industryBreakdown.length} target sectors
              </span>
              <span className="text-slate-400 font-mono text-[11px]">
                ERP Linked
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Charts Grid (Lead Sources & Lead Funnel) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lead Sources Donut Chart */}
        <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-blue-500" />
                  Inbound Lead Sources
                </CardTitle>
                <CardDescription className="text-xs">
                  Distribution of leads acquired across marketing channels.
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-[10px] font-mono">
                {leadSourceData.length} channels
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {leadSourceData.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-slate-400">
                <Globe className="h-8 w-8 mb-2 stroke-1" />
                <p className="text-xs">No lead source records found.</p>
              </div>
            ) : (
              <div className="flex flex-col justify-between">
                <div className="h-[200px] w-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={leadSourceData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {leadSourceData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(val: any, name: any) => [`${val} leads`, name]}
                        contentStyle={{ 
                          borderRadius: '8px', 
                          border: 'none', 
                          backgroundColor: '#0f172a',
                          color: '#fff',
                          fontSize: '12px',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.15)' 
                        }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Metric */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-extrabold text-slate-800 dark:text-white font-mono leading-none">
                      {totalLeadsCount}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">
                      Total Leads
                    </span>
                  </div>
                </div>

                {/* Sources Legend */}
                <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                  {leadSourceData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between p-1.5 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-slate-600 dark:text-slate-400 truncate text-[11px] font-medium">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs ml-2">
                        {item.value} <span className="text-[10px] font-normal text-slate-400">({item.percentage}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lead Funnel by Status Bar Chart */}
        <Card className="lg:col-span-2 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-500" />
                  Lead Funnel & Qualification Stages
                </CardTitle>
                <CardDescription className="text-xs">
                  Live counts of inbound leads progressing through qualification and outreach.
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate('/marketing/leads')}
                className="text-xs text-blue-600 dark:text-blue-400 h-8 gap-1 hover:underline font-semibold"
              >
                View Leads Directory <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="h-[290px] pt-4">
            {leadStatusFunnel.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                <Layers className="h-8 w-8 mb-2 stroke-1" />
                <p className="text-xs">No status data available.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={leadStatusFunnel} margin={{ top: 10, right: 20, left: -10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-slate-100 dark:stroke-slate-800" vertical={false} />
                  <XAxis 
                    dataKey="status" 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip 
                    formatter={(val: any) => [`${val} leads`, 'Count']}
                    contentStyle={{ 
                      borderRadius: '8px', 
                      border: 'none', 
                      backgroundColor: '#0f172a',
                      color: '#fff',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)' 
                    }} 
                  />
                  <Bar 
                    dataKey="count" 
                    fill={primaryColor} 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Deal Pipeline by Stage & Team Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deal Pipeline Value by Stage */}
        <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <Target className="h-4 w-4 text-purple-500" />
                  Deal Pipeline Breakdown by Stage
                </CardTitle>
                <CardDescription className="text-xs">
                  Active opportunities and financial value across sales milestones.
                </CardDescription>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate('/marketing/opportunities')}
                className="text-xs text-purple-600 dark:text-purple-400 h-8 gap-1 hover:underline font-semibold"
              >
                View Deals Board <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-1">
            {dealStagesPipeline.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Target className="h-8 w-8 mx-auto mb-2 stroke-1" />
                <p className="text-xs">No deals recorded in pipeline yet.</p>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => navigate('/marketing/opportunities/create')}
                  className="mt-3 text-xs font-semibold"
                >
                  Create First Deal
                </Button>
              </div>
            ) : (
              dealStagesPipeline.map((stageItem) => (
                <div key={stageItem.stage} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: stageItem.color }} />
                      <span className="text-slate-800 dark:text-slate-200 font-bold">
                        {stageItem.stage}
                      </span>
                      <span className="text-[11px] text-slate-400 font-normal">
                        ({stageItem.count} {stageItem.count === 1 ? 'deal' : 'deals'})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(stageItem.value)}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        ({stageItem.pct}%)
                      </span>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500" 
                      style={{ 
                        width: `${Math.max(stageItem.pct, 3)}%`, 
                        backgroundColor: stageItem.color 
                      }} 
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Rep & Ownership Marketing Performance */}
        <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-amber-500" />
                  Lead & Deal Ownership Performance
                </CardTitle>
                <CardDescription className="text-xs">
                  Team members managing inbound marketing leads and deal conversions.
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-[10px]">
                {ownerPerformance.length} reps
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            {ownerPerformance.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Users className="h-8 w-8 mx-auto mb-2 stroke-1" />
                <p className="text-xs">No team owner assignments found.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ownerPerformance.map((rep, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-8 w-8 border border-slate-200 dark:border-slate-700">
                        <AvatarFallback className="text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {getInitials(rep.owner)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {rep.owner}
                        </p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span>{rep.leads} {rep.leads === 1 ? 'lead' : 'leads'} assigned</span>
                          <span>•</span>
                          <span>{rep.deals} {rep.deals === 1 ? 'deal' : 'deals'}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold font-mono text-slate-900 dark:text-white">
                        {formatCurrency(rep.value)}
                      </p>
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Pipeline Value
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Operational Data Table (Tabs for Recent Leads, High-Value Deals, Industries) */}
      <Card className="border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/60 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('leads')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  activeTab === 'leads' 
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Recent Leads ({filteredLeads.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('deals')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  activeTab === 'deals' 
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                High-Value Deals ({filteredDeals.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('industries')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${
                  activeTab === 'industries' 
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Target Industries ({industryBreakdown.length})
              </button>
            </div>

            {/* In-table Search */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder={`Search ${activeTab}...`}
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="h-8 pl-8 text-xs border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {/* TAB 1: Recent Leads Table */}
          {activeTab === 'leads' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Lead Name / Contact</th>
                    <th className="py-3 px-3">Company</th>
                    <th className="py-3 px-3">Source</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Owner</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {displayedLeads.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No leads match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    displayedLeads.map((lead) => {
                      const fullName = `${lead.LeadFirstName || ''} ${lead.LeadLastName || ''}`.trim() || 'Unnamed Lead';
                      return (
                        <tr key={lead.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                            <div>
                              <p className="font-bold">{fullName}</p>
                              {lead.EmailId && (
                                <p className="text-[11px] text-slate-400 font-normal">{lead.EmailId}</p>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                            {lead.CompanyName || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant="outline" className="text-[10px] font-medium bg-slate-50 dark:bg-slate-800">
                              {lead.LeadSource || 'Website'}
                            </Badge>
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant="outline" className={`text-[10px] font-semibold ${getStatusBadge(lead.Lead_Status)}`}>
                              {lead.Lead_Status || 'Open'}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">
                            {lead.Lead_Owner || 'Unassigned'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/marketing/leads/overview/${lead.id}`)}
                              className="h-7 text-xs font-bold gap-1 text-blue-600 dark:text-blue-400 hover:bg-blue-50"
                            >
                              Overview <ExternalLink className="h-3 w-3" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: High-Value Deals Table */}
          {activeTab === 'deals' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Deal Name</th>
                    <th className="py-3 px-3">Account / Company</th>
                    <th className="py-3 px-3">Linked Product</th>
                    <th className="py-3 px-3">Deal Value</th>
                    <th className="py-3 px-3">Stage</th>
                    <th className="py-3 px-3">Owner</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {displayedDeals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No deals match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    displayedDeals.map((deal) => {
                      const linkedProd = deal.Deal_Json?.product?.productName || deal.Deal_Json?.products?.[0]?.productName || 'General Product';
                      return (
                        <tr key={deal.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                            {deal.Deal_Name}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                            {deal.Account_Name || '—'}
                          </td>
                          <td className="py-3 px-3 text-slate-500 truncate max-w-[180px]">
                            {linkedProd}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                            {formatCurrency(deal.Amount)}
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant="outline" className={`text-[10px] font-semibold ${getStatusBadge(deal.Deal_Stage)}`}>
                              {deal.Deal_Stage || 'Qualification'}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-medium">
                            {deal.Deal_Owner || 'Unassigned'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (deal.Lead_Id) {
                                  navigate(`/marketing/leads/overview/${deal.Lead_Id}`);
                                } else {
                                  navigate('/marketing/opportunities');
                                }
                              }}
                              className="h-7 text-xs font-bold gap-1 text-purple-600 dark:text-purple-400 hover:bg-purple-50"
                            >
                              Details <ExternalLink className="h-3 w-3" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Target Industries Table */}
          {activeTab === 'industries' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Industry Sector</th>
                    <th className="py-3 px-3">Lead Count</th>
                    <th className="py-3 px-3">Reported Turnover</th>
                    <th className="py-3 px-3">Share of Leads</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {industryBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No industry records available.
                      </td>
                    </tr>
                  ) : (
                    industryBreakdown.map((item, idx) => {
                      const share = totalLeadsCount > 0 ? Math.round((item.count / totalLeadsCount) * 100) : 0;
                      return (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-slate-400" />
                            {item.industry}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {item.count} leads
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                            {item.turnover > 0 ? formatCurrency(item.turnover) : '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-24 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                <div className="bg-blue-500 h-full rounded-full" style={{ width: `${share}%` }} />
                              </div>
                              <span className="font-mono text-[11px] text-slate-500">{share}%</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate('/marketing/leads')}
                              className="h-7 text-xs font-semibold text-slate-500 hover:text-slate-900"
                            >
                              Explore Leads <ChevronRight className="h-3 w-3" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
