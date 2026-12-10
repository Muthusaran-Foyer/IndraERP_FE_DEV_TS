import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Building,
  DollarSign,
  TrendingUp,
  Calendar,
  AlertCircle,
  Trophy,
  ExternalLink,
  Package,
  User,
  Eye,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useOpportunityStore } from '@/store/useOpportunityStore';
import { dealService, DealFilterPayload } from '@/services/marketing/dealService';
import { Opportunity } from '@/types/marketing';
import { OpportunityFilterPopover, OpportunityFilterValues } from '@/components/marketing/opportunity/OpportunityFilterPopover';

const getDealJsonProductCount = (dealJson: any): number => {
  if (!dealJson) return 0;
  let parsed = dealJson;
  if (typeof dealJson === 'string') {
    try {
      parsed = JSON.parse(dealJson);
    } catch {
      return 0;
    }
  }
  if (Array.isArray(parsed)) {
    return parsed.length;
  }
  if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.products)) {
      return parsed.products.length;
    }
    if (Array.isArray(parsed.items)) {
      return parsed.items.length;
    }
    if (parsed.products && typeof parsed.products === 'object') {
      return 1;
    }
  }
  return 0;
};

const mapDealToOpportunity = (deal: any): Opportunity => {
  let stage: Opportunity['stage'] = 'Qualification';
  if (deal.Deal_Stage) {
    const s = deal.Deal_Stage.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (s === 'qualification') stage = 'Qualification';
    else if (s === 'proposal' || s === 'proposalsent') stage = 'Proposal';
    else if (s === 'negotiation') stage = 'Negotiation';
    else if (s === 'closedwon' || s === 'won') stage = 'Closed Won';
    else if (s === 'closedlost' || s === 'lost') stage = 'Closed Lost';
  }

  const amount = deal.Amount || deal.Deal_Value || 0;
  const probability = parseInt(deal.Deal_Probablity || '0', 10) || 0;
  const expectedClose = deal.ExpClosing_Date ? deal.ExpClosing_Date.split('T')[0] : (deal.Expected_Close_Date ? deal.Expected_Close_Date.split('T')[0] : '');
  const createdAt = deal.Won_Deal_Date || deal.Created_Date || '';

  const leadName = deal.Lead_Name || (deal.Lead_Id ? (
    typeof deal.Lead_Id === 'object'
      ? (`${deal.Lead_Id.LeadFirstName || ''} ${deal.Lead_Id.LeadLastName || ''}`.trim() || deal.Lead_Id.CompanyName || deal.Lead_Id.LeadId || '')
      : ''
  ) : '') || deal.Account_Name || '';

  const dealCode = deal.Deal_Code || deal.Deal_Id || '';
  const dealType = deal.Deal_Type || 'New Business';
  const dealOwner = deal.Deal_Owner || 'Unassigned';
  const dealJsonCount = getDealJsonProductCount(deal.Deal_Json);

  return {
    id: String(deal.id || deal.Deal_Id || ''),
    name: deal.Deal_Name || 'Untitled Deal',
    account: deal.Account_Name || deal.Company || leadName || '',
    stage,
    amount,
    probability,
    expectedClose,
    assignedRep: dealOwner,
    createdAt,
    dealCode,
    dealType,
    leadName,
    dealOwner,
    dealJsonCount,
    email: deal.Lead_Id?.EmailId || '',
    mobileNumber: deal.Lead_Id?.PhoneNo || '',
    city: deal.Lead_Id?.City || '',
    state: deal.Lead_Id?.State || '',
    country: deal.Lead_Id?.Country || '',
    industry: deal.Lead_Id?.Lead_Industry || '',
    website: deal.Lead_Id?.WebsiteURL || '',
    description: deal.Deal_Note || '',
    tags: deal.Lead_Id?.Tags || [],
    rating: deal.Lead_Id?.Ratings || 0,
    companySize: deal.Lead_Id?.LeadNoOfEmployees ? String(deal.Lead_Id.LeadNoOfEmployees) : '',
    annualRevenue: deal.Lead_Id?.LeadCompanyTurnOver || 0,
    noOfEmployees: deal.Lead_Id?.LeadNoOfEmployees || 0,
    activities: [],
    tasksList: [],
    notesList: [],
    documentsList: [],
    raw: deal
  };
};

export default function OpportunitiesPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const { opportunities, setOpportunities } = useOpportunityStore();
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [filterParams, setFilterParams] = useState<OpportunityFilterValues>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchDeals = useCallback(async () => {
    setLoading(true);
    try {
      const response = await dealService.getDeals();
      const rawData = response?.data?.results || response?.data || response?.results || (Array.isArray(response) ? response : []);
      const mapped = (Array.isArray(rawData) ? rawData : []).map(mapDealToOpportunity);
      setOpportunities(mapped);
    } catch (err) {
      console.error("Failed to load deals", err);
      toast.error("Failed to fetch opportunities from server.");
    } finally {
      setLoading(false);
    }
  }, [setOpportunities]);

  const [kpiData, setKpiData] = useState<{
    Total_Deals: number;
    Total_Pipeline_Value: number;
    Won_Deals: number;
    Lost_Deals: number;
  } | null>(null);

  const fetchKPIs = useCallback(async () => {
    try {
      const response = await dealService.getDealKPIs();
      if (response && response.success && response.data && response.data.data) {
        setKpiData(response.data.data);
      }
    } catch (err) {
      console.error("Failed to load KPIs", err);
    }
  }, []);

  useEffect(() => {
    fetchDeals();
    fetchKPIs();
  }, [fetchDeals, fetchKPIs]);

  // Integration for /api/DealSearch/
  const handleSearchSubmit = async (query: string) => {
    if (!query || query.trim() === '') {
      fetchDeals();
      return;
    }
    setLoading(true);
    try {
      const response = await dealService.searchDeals(query);
      const rawData = response?.data?.results || response?.data || response?.results || (Array.isArray(response) ? response : []);
      const mapped = (Array.isArray(rawData) ? rawData : []).map(mapDealToOpportunity);
      setOpportunities(mapped);
    } catch (err) {
      console.error("Failed to search deals", err);
      toast.error("Failed to search deals from server");
    } finally {
      setLoading(false);
    }
  };

  // Integration for /api/DealFilter/
  const handleApplyFilterValues = async (appliedFilters: OpportunityFilterValues) => {
    setLoading(true);
    const cleanedPayload: DealFilterPayload = { page: 1 };
    Object.entries(appliedFilters).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== '' && val !== 'All') {
        (cleanedPayload as any)[key] = val;
      }
    });

    setFilterParams(appliedFilters);

    try {
      const response = await dealService.filterDeals(cleanedPayload);
      const payloadData = response?.data || response;
      const results = payloadData?.results || (Array.isArray(payloadData) ? payloadData : []);
      const mapped = results.map(mapDealToOpportunity);
      setOpportunities(mapped);
      toast.success(`Filtered ${mapped.length} opportunities successfully`);
    } catch (err) {
      console.error("Failed to filter deals", err);
      toast.error("Failed to apply deal filters");
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilter = () => {
    setFilterParams({});
    setStageFilter('All');
    setSearchQuery('');
    fetchDeals();
  };

  const handleMarkClosedWon = async (opp: Opportunity) => {
    try {
      const payload: any = {
        ...(opp.raw || {}),
        Deal_Stage: 'Closed Won',
        Deal_Probablity: '100%',
        Probability_Id: 100,
        Won_Deal_Date: new Date().toISOString().split('T')[0],
        Updated_By: parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '30030', 10)
      };

      if (payload.Lead_Id && typeof payload.Lead_Id === 'object') {
        payload.Lead_Id = payload.Lead_Id.id;
      }
      if (payload.Created_By && typeof payload.Created_By === 'object') {
        payload.Created_By = payload.Created_By.id;
      }
      if (payload.Updated_By && typeof payload.Updated_By === 'object') {
        payload.Updated_By = payload.Updated_By.id;
      }

      await dealService.updateDeal(opp.id, payload);
      toast.success(`Opportunity ${opp.id} Won!`);
      fetchDeals();
      fetchKPIs();
    } catch (err) {
      console.error(err);
      toast.error('Failed to mark opportunity as won');
    }
  };

  const handleDeleteOpportunity = async (id: string | number) => {
    try {
      await dealService.deleteDeal(id);
      toast.success(`Opportunity ${id} has been deleted.`);
      fetchDeals();
      fetchKPIs();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete opportunity');
    }
  };

  const handleExport = () => {
    const headers = ['Deal Code', 'Deal Name', 'Deal Type', 'Lead Name', 'Account', 'Stage', 'Deal Owner', 'Deal_Json Count', 'Amount (EUR)', 'Probability (%)', 'Expected Close', 'Created At'];
    const data = opportunities.map(o => [
      `"${o.dealCode || o.id}"`,
      `"${o.name}"`,
      `"${o.dealType || 'New Business'}"`,
      `"${o.leadName || ''}"`,
      `"${o.account || ''}"`,
      `"${o.stage}"`,
      `"${o.dealOwner || o.assignedRep}"`,
      o.dealJsonCount ?? 0,
      o.amount,
      o.probability,
      `"${o.expectedClose}"`,
      `"${o.createdAt}"`
    ]);
    const csvContent = [headers.join(','), ...data.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'opportunities.csv';
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Opportunities pipeline exported successfully!');
  };

  const filteredOpps = opportunities.filter(o => {
    const matchesStage = stageFilter === 'All' || o.stage === stageFilter;
    return matchesStage;
  });

  const stageStyles: Record<string, string> = {
    Qualification: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
    Proposal: 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800',
    Negotiation: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800',
    'Closed Won': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
    'Closed Lost': 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800'
  };

  useEffect(() => {
    setPage(1);
  }, [stageFilter, searchQuery]);

  const paginatedOpps = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOpps.slice(start, start + pageSize);
  }, [filteredOpps, page, pageSize]);

  const columns: ColumnConfig<Opportunity>[] = useMemo(() => [
    {
      key: 'dealCode',
      header: 'Deal Code',
      sortable: true,
      width: 120,
      render: (opp: Opportunity) => (
        <span
          className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:underline cursor-pointer"
          onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}
        >
          {opp.dealCode || opp.id}
        </span>
      )
    },
    {
      key: 'name',
      header: 'Deal / Opportunity Name',
      sortable: true,
      width: 220,
      render: (opp: Opportunity) => (
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-slate-400 font-semibold shrink-0" />
          <span
            className="hover:underline cursor-pointer font-bold text-slate-800 dark:text-slate-200 truncate"
            onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}
          >
            {opp.name}
          </span>
        </div>
      )
    },
    {
      key: 'dealType',
      header: 'Deal Type',
      sortable: true,
      width: 130,
      render: (opp: Opportunity) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          {opp.dealType || 'New Business'}
        </span>
      )
    },
    {
      key: 'leadName',
      header: 'Lead / Account',
      sortable: true,
      width: 200,
      render: (opp: Opportunity) => (
        <div className="flex items-center gap-2">
          <Building className="h-4 w-4 text-slate-400 shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
              {opp.leadName || opp.account || '—'}
            </span>
            {opp.account && opp.leadName && opp.account !== opp.leadName && (
              <span className="text-[11px] text-slate-400 truncate">{opp.account}</span>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'stage',
      header: 'Deal Stage',
      sortable: true,
      width: 140,
      render: (opp: Opportunity) => (
        <Badge variant="outline" className={stageStyles[opp.stage]}>
          {opp.stage}
        </Badge>
      )
    },
    {
      key: 'dealOwner',
      header: 'Deal Owner',
      sortable: true,
      width: 150,
      render: (opp: Opportunity) => (
        <div className="flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate">
            {opp.dealOwner || opp.assignedRep || 'Unassigned'}
          </span>
        </div>
      )
    },
    {
      key: 'dealJsonCount',
      header: 'Products / Items',
      sortable: true,
      width: 130,
      align: 'center',
      render: (opp: Opportunity) => (
        <Badge variant="secondary" className="font-mono text-xs font-semibold gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          <Package className="h-3 w-3 text-slate-500" />
          <span>{opp.dealJsonCount ?? 0} {(opp.dealJsonCount ?? 0) === 1 ? 'item' : 'items'}</span>
        </Badge>
      )
    },
    {
      key: 'amount',
      header: 'Value (EUR)',
      sortable: true,
      width: 130,
      align: 'right',
      render: (opp: Opportunity) => (
        <span className="font-extrabold text-slate-900 dark:text-white font-mono">
          €{opp.amount.toLocaleString()}
        </span>
      )
    },
    {
      key: 'probability',
      header: 'Probability',
      sortable: true,
      width: 120,
      align: 'center',
      render: (opp: Opportunity) => (
        <div className="flex flex-col items-center justify-center">
          <span className="font-bold text-slate-800 dark:text-white font-mono">{opp.probability}%</span>
          <div className="w-12 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
            <div
              className="h-full rounded-full"
              style={{
                width: `${opp.probability}%`,
                backgroundColor: opp.probability >= 75 ? '#10b981' : opp.probability >= 40 ? '#f59e0b' : '#ef4444'
              }}
            />
          </div>
        </div>
      )
    },
    {
      key: 'expectedClose',
      header: 'Expected Close',
      sortable: true,
      width: 130,
      render: (opp: Opportunity) => (
        <div className="flex items-center gap-1 text-sm font-semibold text-slate-600 dark:text-slate-400 font-mono">
          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          {opp.expectedClose || '—'}
        </div>
      )
    }
  ], [navigate]);

  const renderActions = (opp: Opportunity) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DropdownMenuLabel className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Deal Actions
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/opportunities/overview/${opp.id}`);
          }}
        >
          <Eye className="h-4 w-4 text-blue-600" /> View Deal Overview
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/opportunities/edit/${opp.id}`);
          }}
        >
          <Edit className="h-4 w-4 text-slate-600 dark:text-slate-400" /> Edit Deal Details
        </DropdownMenuItem>
        {opp.stage !== 'Closed Won' && (
          <DropdownMenuItem
            className="gap-2 cursor-pointer text-xs font-semibold text-emerald-600"
            onClick={(e) => {
              e.stopPropagation();
              handleMarkClosedWon(opp);
            }}
          >
            <CheckCircle className="h-4 w-4" /> Mark as Closed Won
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold text-rose-600 focus:text-rose-600"
          onClick={(e) => {
            e.stopPropagation();
            handleDeleteOpportunity(opp.id);
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete Opportunity
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Indra</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Marketing</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Opportunities</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header Section */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Opportunities Pipeline</h1>
          <p className="text-muted-foreground text-sm">Track sales deals, estimate revenues, and calculate win rates.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-full md:w-[260px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search opportunities..."
              className="pl-10 h-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 font-medium"
              value={searchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                handleSearchSubmit(val);
              }}
            />
          </div>

          <Select value={stageFilter} onValueChange={(val) => {
            const selected = val || 'All';
            setStageFilter(selected);
            if (selected !== 'All') {
              handleApplyFilterValues({ Deal_Stage: selected });
            } else {
              handleResetFilter();
            }
          }}>
            <SelectTrigger className="w-[160px] bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
              <SelectValue placeholder="All Stages" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Stages</SelectItem>
              <SelectItem value="Qualification">Qualification</SelectItem>
              <SelectItem value="Proposal">Proposal</SelectItem>
              <SelectItem value="Negotiation">Negotiation</SelectItem>
              <SelectItem value="Closed Won">Closed Won</SelectItem>
              <SelectItem value="Closed Lost">Closed Lost</SelectItem>
            </SelectContent>
          </Select>

          {/* Advanced Filter Popover */}
          <OpportunityFilterPopover
            initialFilters={filterParams}
            onApply={handleApplyFilterValues}
            onReset={handleResetFilter}
            primaryColor={primaryColor}
          />

          <Button
            style={{ backgroundColor: primaryColor }}
            className="text-white font-bold gap-2"
            onClick={() => navigate('/marketing/opportunities/create')}
          >
            <Plus className="h-4 w-4" /> Create Opportunity
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border dark:border-slate-800 rounded-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Opportunities</p>
          <p className="text-3xl font-extrabold font-mono mt-1 text-slate-800 dark:text-white">
            {kpiData?.Total_Deals ?? 0}
          </p>
        </div>
        <div className="p-4 bg-blue-50/55 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 rounded-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-500">Total Pipeline Value</p>
          <p className="text-3xl font-extrabold font-mono mt-1 text-blue-700 dark:text-blue-400">
            €{(kpiData?.Total_Pipeline_Value ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-500">Won Deals</p>
          <p className="text-3xl font-extrabold font-mono mt-1 text-emerald-700 dark:text-emerald-400">
            {kpiData?.Won_Deals ?? 0}
          </p>
        </div>
        <div className="p-4 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 rounded-xl">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-500">Lost Deals</p>
          <p className="text-3xl font-extrabold font-mono mt-1 text-rose-700 dark:text-rose-400">
            {kpiData?.Lost_Deals ?? 0}
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-background/50 border dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4 border-b pb-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white">Deals Status</h2>
          <Button variant="outline" onClick={handleExport} className="h-9 px-4 gap-2 border-slate-200 dark:border-slate-700">
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>

        {/* DESKTOP TABLE VIEW (Visible on md and up - ReusableTable matching Accounts) */}
        <div className="hidden md:block relative">
          <ReusableTable
            columns={columns}
            data={paginatedOpps}
            actions={renderActions}
            page={page}
            pageSize={pageSize}
            totalRecords={filteredOpps.length}
            loading={loading}
            compact={true}
            maxHeight="360px"
            showRowsPerPage={true}
            onChangePage={(p) => setPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setPage(1);
            }}
          />
        </div>

        {/* MOBILE RESPONSIVE CARDS VIEW (Visible only on mobile screens < md) */}
        <div className="block md:hidden space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-6 w-6 rounded" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredOpps.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
              <AlertCircle className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-50" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Deals Found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto">
                No deals found matching current search or filter.
              </p>
            </div>
          ) : (
            filteredOpps.map((opp) => (
              <div
                key={opp.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
              >
                {/* Header: Deal Code, Stage & Actions */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:underline cursor-pointer"
                        onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}
                      >
                        {opp.dealCode || opp.id}
                      </span>
                      <Badge variant="outline" className={stageStyles[opp.stage]}>
                        {opp.stage}
                      </Badge>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {opp.dealType || 'New Business'}
                      </span>
                    </div>
                    <h3
                      className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight hover:underline cursor-pointer truncate flex items-center gap-1.5"
                      onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}
                      title={opp.name}
                    >
                      <TrendingUp className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{opp.name}</span>
                    </h3>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger render={
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 shrink-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    } />
                    <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800">
                      <DropdownMenuLabel>Deal Actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-medium" onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}>
                        <ExternalLink className="h-4 w-4 text-slate-500" /> View Overview
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => navigate(`/marketing/opportunities/edit/${opp.id}`)}>
                        <Edit className="h-4 w-4" /> Edit Details
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => handleMarkClosedWon(opp)}>
                        <Trophy className="h-4 w-4 text-emerald-600" /> Mark Closed Won
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="gap-2 cursor-pointer text-rose-600" onClick={() => handleDeleteOpportunity(opp.id)}>
                        <Trash2 className="h-4 w-4" /> Delete Opportunity
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Details */}
                <div className="space-y-1.5 text-xs py-1">
                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                      <Building className="h-3 w-3 shrink-0" /> Lead / Account:
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title={opp.leadName || opp.account || '—'}>
                      {opp.leadName || opp.account || '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                      <User className="h-3 w-3 shrink-0" /> Deal Owner:
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {opp.dealOwner || opp.assignedRep || 'Unassigned'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                      <Package className="h-3 w-3 shrink-0" /> Products / Items:
                    </span>
                    <Badge variant="secondary" className="font-mono text-[10px] font-semibold gap-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {opp.dealJsonCount ?? 0} {(opp.dealJsonCount ?? 0) === 1 ? 'item' : 'items'}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                      <Calendar className="h-3 w-3 shrink-0" /> Expected Close:
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-400">
                      {opp.expectedClose || '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-medium">Prob:</span>
                      <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">{opp.probability}%</span>
                      <div className="w-12 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${opp.probability}%`,
                            backgroundColor: opp.probability >= 75 ? '#10b981' : opp.probability >= 40 ? '#f59e0b' : '#ef4444'
                          }}
                        />
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                        €{opp.amount.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer: Quick Overview link */}
                <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                    onClick={() => navigate(`/marketing/opportunities/overview/${opp.id}`)}
                  >
                    <ExternalLink className="h-3 w-3 mr-1" /> View Overview
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}
