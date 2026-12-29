import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  RefreshCw,
  Users,
  UserCheck2,
  UserPlus,
  Loader2,
  FileText,
  Eye,
  CheckSquare,
  PhoneCall,
  GitMerge,
  Megaphone,
  MapPin,
  CalendarDays,
  Target,
  MoreVertical,
  Tag,
  StickyNote,
  XCircle,
  CircleDot
} from 'lucide-react';
import { LeadFilterPopover, LeadFilterValues } from '@/components/marketing/lead/LeadFilterPopover';
import { LeadEmailModal } from '@/components/marketing/lead/LeadEmailModal';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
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
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStore } from '@/store/useStore';
import { useLeadStore } from '@/store/useLeadStore';
import { motion, AnimatePresence } from 'motion/react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Lead } from '@/types/marketing';
import { leadService } from '@/services/marketing/leadService';

export default function LeadsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const { deleteLead, updateLead } = useLeadStore();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);

  // Pagination state (matching Contacts)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Filter params state
  const [filterParams, setFilterParams] = useState<LeadFilterValues>({
    LeadId: '',
    LeadFirstName: '',
    LeadLastName: '',
    CompanyName: '',
    Lead_Owner: '',
    Country: '',
    City: '',
    LeadSource: '',
    Lead_Industry: '',
    Lead_Status: '',
    from: '',
    to: ''
  });

  const [pipelineData, setPipelineData] = useState<any>(null);

  // Details dialog state
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);

  // Email modal state
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailLead, setEmailLead] = useState<Lead | null>(null);

  const handleOpenEmailModal = (lead: Lead) => {
    setEmailLead(lead);
    setIsEmailModalOpen(true);
  };

  // Debounce search effect (500ms like Contacts)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, categoryFilter]);

  const fetchPipelineData = useCallback(async () => {
    try {
      const response = await leadService.getSalesPipeline();
      const payload = response?.data || response;
      if (payload?.success && payload?.data) {
        setPipelineData(payload.data);
      } else if (payload?.data) {
        setPipelineData(payload.data);
      } else {
        setPipelineData(payload);
      }
    } catch (err) {
      console.error("Failed to load pipeline data", err);
    }
  }, []);

  const getPipelineCount = useCallback((metric: string) => {
    const list = pipelineData?.SalesPipeline || [];
    const item = list.find((m: any) => m.Metric?.toLowerCase() === metric.toLowerCase());
    return item ? item.Count : 0;
  }, [pipelineData]);

  const fetchBackendLeads = useCallback(async (search?: string, category?: string) => {
    setLoading(true);
    try {
      const activeCategory = category !== undefined ? category : categoryFilter;
      let response;
      if (search && search.trim() !== '') {
        response = await leadService.searchLeads(search.trim(), activeCategory);
      } else {
        response = await leadService.getLeads(activeCategory);
      }
      const payloadData = response?.data || response;
      const results = payloadData?.results || (Array.isArray(payloadData) ? payloadData : []);
      const mappedLeads: Lead[] = results.map((item: any) => {
        const leadStatus = item.Lead_Status ? (item.Lead_Status.charAt(0).toUpperCase() + item.Lead_Status.slice(1)) : 'New';
        return {
          id: String(item.id || item.LeadId || ''),
          leadName: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          companyName: item.CompanyName || 'N/A',
          leadType: item.LeadType || 'From Web',
          leadCategory: item.LeadCategory || 'Customer',
          leadDescription: item.LeadDescription || '',
          leadSource: item.LeadSource || 'Website',
          contactPerson: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          email: item.EmailId || '',
          mobileNumber: item.PhoneNo || '',
          country: item.Country || '',
          state: item.State || '',
          city: item.City || '',
          addressLine1: item.AddressLine1 || '',
          status: leadStatus as any,
          score: item.LeadScore || 0,
          assignedTo: item.Lead_Owner || 'Sales Manager',
          createdAt: item.Created_Date ? item.Created_Date.split('T')[0] : (item.created_at ? item.created_at.split('T')[0] : new Date().toISOString().split('T')[0])
        };
      });
      setLeads(mappedLeads);
    } catch (err: any) {
      console.error("Failed to load leads:", err);
      toast.error("Failed to load leads from database");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    fetchBackendLeads(debouncedSearch, categoryFilter);
  }, [debouncedSearch, categoryFilter, fetchBackendLeads]);

  useEffect(() => {
    fetchPipelineData();
  }, [fetchPipelineData]);

  const handleApplyFilterValues = async (appliedFilters: LeadFilterValues) => {
    setLoading(true);

    const cleanedPayload: Record<string, any> = { page: 1 };
    Object.entries(appliedFilters).forEach(([key, val]) => {
      if (val && String(val).trim() !== '' && val !== 'All') {
        cleanedPayload[key] = val;
      }
    });
    if (categoryFilter && categoryFilter !== 'All') {
      cleanedPayload['LeadCategory'] = categoryFilter;
    }
    setFilterParams(prev => ({ ...prev, ...appliedFilters }));

    try {
      const response = await leadService.filterLeads(cleanedPayload);
      const payloadData = response?.data || response;
      const results = payloadData?.results || (Array.isArray(payloadData) ? payloadData : []);
      const mappedLeads: Lead[] = results.map((item: any) => {
        const leadStatus = item.Lead_Status ? (item.Lead_Status.charAt(0).toUpperCase() + item.Lead_Status.slice(1)) : 'New';
        return {
          id: String(item.id || item.LeadId || ''),
          leadName: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          companyName: item.CompanyName || 'N/A',
          leadType: item.LeadType || 'From Web',
          leadCategory: item.LeadCategory || 'Customer',
          leadDescription: item.LeadDescription || '',
          leadSource: item.LeadSource || 'Website',
          contactPerson: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          email: item.EmailId || '',
          mobileNumber: item.PhoneNo || '',
          country: item.Country || '',
          state: item.State || '',
          city: item.City || '',
          addressLine1: item.AddressLine1 || '',
          status: leadStatus as any,
          score: item.LeadScore || 0,
          assignedTo: item.Lead_Owner || 'Sales Manager',
          createdAt: item.Created_Date ? item.Created_Date.split('T')[0] : (item.created_at ? item.created_at.split('T')[0] : new Date().toISOString().split('T')[0])
        };
      });
      setLeads(mappedLeads);
      toast.success(`Filtered ${mappedLeads.length} leads successfully`);
    } catch (err: any) {
      console.error("Failed to filter leads:", err);
      toast.error("Failed to apply lead filters");
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilter = () => {
    setFilterParams({
      LeadId: '',
      LeadFirstName: '',
      LeadLastName: '',
      CompanyName: '',
      Lead_Owner: '',
      Country: '',
      City: '',
      LeadSource: '',
      Lead_Industry: '',
      Lead_Status: '',
      from: '',
      to: ''
    });
    setCategoryFilter('All');
    fetchBackendLeads(searchQuery, 'All');
  };

  const handleDeleteLead = (id: string) => {
    deleteLead(id);
    setLeads(prev => prev.filter(item => item.id !== id));
    setSelectedLeads(prev => prev.filter(item => item !== id));
    toast.success(`Lead #${id} deleted successfully.`);
  };

  const handleDeleteSelected = () => {
    selectedLeads.forEach(id => deleteLead(id));
    setLeads(prev => prev.filter(l => !selectedLeads.includes(l.id)));
    toast.success(`Deleted ${selectedLeads.length} leads successfully.`);
    setSelectedLeads([]);
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Build filter payload: if specific leads are selected, pass their ids
      // otherwise pass current active filters so backend exports the same view
      let exportPayload: Record<string, any> = {};
      if (selectedLeads.length > 0) {
        exportPayload = { ids: selectedLeads };
      } else {
        // Pass active filter params (non-empty values only)
        Object.entries(filterParams).forEach(([key, val]) => {
          if (val && String(val).trim() !== '' && val !== 'All') {
            exportPayload[key] = val;
          }
        });
        // Also pass current status & category filters if set
        if (statusFilter && statusFilter !== 'All') {
          exportPayload['Lead_Status'] = statusFilter;
        }
        if (categoryFilter && categoryFilter !== 'All') {
          exportPayload['LeadCategory'] = categoryFilter;
        }
      }
      await leadService.exportLeads(Object.keys(exportPayload).length > 0 ? exportPayload : undefined);
      toast.success(
        selectedLeads.length > 0
          ? `${selectedLeads.length} selected leads exported successfully!`
          : `Leads exported successfully!`
      );
    } catch (err: any) {
      console.error('Export failed:', err);
      toast.error('Failed to export leads. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      if (statusFilter === 'All') return true;
      return l.status?.toLowerCase() === statusFilter.toLowerCase();
    });
  }, [leads, statusFilter]);

  const totalCount = filteredLeads.length;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedLeads(paginatedLeads.map(l => l.id));
    } else {
      setSelectedLeads([]);
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedLeads(prev => [...prev, id]);
    } else {
      setSelectedLeads(prev => prev.filter(item => item !== id));
    }
  };

  const openDetailsDialog = (lead: Lead) => {
    setDetailLead(lead);
    setIsDetailsOpen(true);
  };

  // Helper for lead initials (clean, professional, matching Contacts)
  const getInitials = (name: string) => {
    const parts = (name || '').trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].substring(0, 2).toUpperCase();
    }
    return 'LD';
  };

  const getOwnerInitials = (owner: string) => {
    const parts = (owner || '').trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (owner || 'NA').substring(0, 2).toUpperCase();
  };

  // KPI calculations — Total, Open, Qualified, Unqualified
  const totalLeadsCount = pipelineData?.TotalLeads ?? leads.length;
  const openLeadsCount = getPipelineCount('open') || leads.filter(l =>
    ['New', 'Open', 'Contacted', 'Nurturing'].includes(l.status)
  ).length;
  const qualifiedLeadsCount = getPipelineCount('qualified') || leads.filter(l =>
    l.status?.toLowerCase() === 'qualified'
  ).length;
  const unqualifiedLeadsCount = getPipelineCount('disqualified') ||
    getPipelineCount('unqualified') ||
    leads.filter(l => l.status?.toLowerCase() === 'disqualified').length;

  const columns: ColumnConfig<Lead>[] = useMemo(() => [
    {
      key: 'leadName',
      header: 'Lead Person',
      sortable: true,
      width: 250,
      render: (lead: Lead) => (
        <div className="flex items-center gap-2.5">
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 shadow-xs"
            style={{ backgroundColor: primaryColor }}
          >
            {getInitials(lead.leadName)}
          </div>
          <div className="space-y-0.5 min-w-0">
            <NavLink
              to={`/marketing/leads/overview/${lead.id}`}
              className="text-xs font-bold text-slate-900 dark:text-white leading-tight hover:text-blue-600 dark:hover:text-blue-400 transition-colors block truncate max-w-[180px]"
              onClick={(e) => e.stopPropagation()}
            >
              {lead.leadName}
            </NavLink>
            {lead.email && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEmailModal(lead);
                }}
                className="text-[11px] text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 font-medium transition-colors cursor-pointer text-left"
                title="Click to compose email"
              >
                <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate max-w-[180px]">{lead.email}</span>
              </button>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'companyName',
      header: 'Company',
      sortable: true,
      width: 180,
      render: (lead: Lead) => (
        <div className="flex items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight truncate max-w-[150px]">
            {lead.companyName || '-'}
          </span>
        </div>
      )
    },
    {
      key: 'mobileNumber',
      header: 'Phone',
      sortable: true,
      width: 150,
      render: (lead: Lead) => (
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5 font-mono">
          {lead.mobileNumber ? (
            <a
              href={`tel:${lead.mobileNumber}`}
              className="flex items-center gap-1 hover:text-blue-600 transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <Phone className="h-3 w-3 text-slate-400" />
              <span>{lead.mobileNumber}</span>
            </a>
          ) : (
            <span className="text-slate-400 font-sans">-</span>
          )}
        </div>
      )
    },
    {
      key: 'leadCategory',
      header: 'Category',
      sortable: true,
      width: 110,
      render: (lead: Lead) => {
        const cat = lead.leadCategory || 'Customer';
        const styleClass =
          cat === 'Supplier'
            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
            : cat === 'Both'
              ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
              : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
        return (
          <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${styleClass}`}>
            {cat}
          </span>
        );
      }
    },
    {
      key: 'status',
      header: 'Lead Status',
      sortable: true,
      width: 130,
      render: (lead: Lead) => (
        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
          {lead.status}
        </span>
      )
    },
    {
      key: 'leadSource',
      header: 'Source',
      sortable: true,
      width: 130,
      render: (lead: Lead) => (
        <span className="inline-block text-[10px] font-semibold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded">
          {lead.leadSource || '-'}
        </span>
      )
    },
    {
      key: 'assignedTo',
      header: 'Owner',
      sortable: true,
      width: 160,
      render: (lead: Lead) => (
        <div className="flex items-center gap-1.5">
          <div className="h-6 w-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[9px] flex items-center justify-center border border-slate-200 dark:border-slate-700 shrink-0">
            {getOwnerInitials(lead.assignedTo)}
          </div>
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
            {lead.assignedTo || '-'}
          </span>
        </div>
      )
    },
    {
      key: 'createdAt',
      header: 'Created Date',
      sortable: true,
      width: 120,
      render: (lead: Lead) => (
        <span className="text-xs font-semibold text-slate-500 font-mono">
          {lead.createdAt}
        </span>
      )
    }
  ], [primaryColor]);

  const renderActions = (lead: Lead) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DropdownMenuLabel className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Lead Actions
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/leads/overview/${lead.id}`);
          }}
        >
          <Eye className="h-3.5 w-3.5 text-blue-600" /> View Details
        </DropdownMenuItem>

        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenEmailModal(lead);
          }}
        >
          <Mail className="h-3.5 w-3.5 text-blue-600" /> Send Email
        </DropdownMenuItem>

        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/leads/edit/${lead.id}`);
          }}
        >
          <Edit className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" /> Edit Lead
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2 cursor-pointer text-xs font-semibold">
            <RefreshCw className="h-3.5 w-3.5 text-slate-500" /> Change Status
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-40 dark:bg-slate-900">
            {(['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Converted', 'Disqualified', 'Nurturing'] as const).map((status) => (
              <DropdownMenuItem
                key={status}
                onClick={(e) => {
                  e.stopPropagation();
                  updateLead(lead.id, { status });
                  setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, status } : l));
                  toast.success(`Lead status updated to ${status}`);
                }}
                className="cursor-pointer text-xs font-medium"
              >
                {status}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/opportunities/create?leadId=${lead.id}`);
          }}
        >
          <Briefcase className="h-3.5 w-3.5 text-blue-600" /> Add Deal
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold text-rose-600 focus:text-rose-600"
          onClick={(e) => {
            e.stopPropagation();
            handleDeleteLead(lead.id);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete Lead
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left pb-16"
    >
      {/* Breadcrumb Navigation - Matching Contacts Style */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/marketing/leads">Marketing</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300">Leads</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card - Exact Contacts Style */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Leads Management
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalLeadsCount} LEADS REGISTERED
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input with Debounce & Clean Styling */}
            <div className="relative w-full sm:w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                name="indra_leads_search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Search by name, company, email..."
                className="pl-9 h-9 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs font-medium focus-visible:ring-1"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {loading && searchQuery && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                </div>
              )}
            </div>

            {/* Filter Popover */}
            <LeadFilterPopover
              initialFilters={filterParams}
              onApply={handleApplyFilterValues}
              onReset={handleResetFilter}
              primaryColor={primaryColor}
            />

            {/* Refresh Button */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => fetchBackendLeads(searchQuery)}
              className="h-9 w-9 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Refresh leads"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>

            {/* Export CSV button - Backend API integrated */}
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </button>

            {/* Create Lead Button - Matching Contacts */}
            <Button
              onClick={() => navigate('/marketing/leads/create')}
              style={{ backgroundColor: primaryColor }}
              className="text-white font-bold gap-2 h-9 text-xs shadow-sm rounded-xl px-4 uppercase tracking-wider cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Create Lead
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Cards - Total Leads, Open Leads, Qualified Leads, Unqualified Leads */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Leads */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Leads</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{totalLeadsCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">All registered leads</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Open Leads */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
              <CircleDot className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Open Leads</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{openLeadsCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active & in progress</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,15 Q25,30 50,10 T75,22 T100,8" fill="none" stroke="#9333ea" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Qualified Leads */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <UserCheck2 className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Qualified Leads</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{qualifiedLeadsCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Ready for proposal</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Unqualified Leads */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-500 dark:text-rose-400">
              <XCircle className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Unqualified Leads</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{unqualifiedLeadsCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Disqualified / dropped</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,10 Q30,25 60,12 T100,22" fill="none" stroke="#f43f5e" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Card - Matching Contacts Layout */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b pb-3 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-800 dark:text-white">Leads Register</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Showing {filteredLeads.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} leads
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Lead Category Filter Dropdown (API-backed) */}
            <Select value={categoryFilter} onValueChange={(val) => { if (val) setCategoryFilter(val); }}>
              <SelectTrigger className="w-[135px] h-8 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs rounded-xl font-medium">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Categories</SelectItem>
                <SelectItem value="Customer">Customer</SelectItem>
                <SelectItem value="Supplier">Supplier</SelectItem>
                <SelectItem value="Both">Both</SelectItem>
              </SelectContent>
            </Select>

            {/* Status Filter Dropdown */}
            <Select value={statusFilter} onValueChange={(val) => { if (val) setStatusFilter(val); }}>
              <SelectTrigger className="w-[140px] h-8 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs rounded-xl font-medium">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="New">New</SelectItem>
                <SelectItem value="Contacted">Contacted</SelectItem>
                <SelectItem value="Qualified">Qualified</SelectItem>
                <SelectItem value="Proposal Sent">Proposal Sent</SelectItem>
                <SelectItem value="Negotiation">Negotiation</SelectItem>
                <SelectItem value="Converted">Converted</SelectItem>
                <SelectItem value="Disqualified">Disqualified</SelectItem>
                <SelectItem value="Nurturing">Nurturing</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Multi-Select Action Bar (clean, subtle design) */}
        <AnimatePresence>
          {selectedLeads.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-3 p-2.5 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {selectedLeads.length} lead{selectedLeads.length > 1 ? 's' : ''} selected
                </span>
                <span className="text-slate-300 dark:text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedLeads([])}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Clear selection
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExport}
                  className="h-7 text-xs font-semibold gap-1.5 border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <Download className="h-3 w-3" /> Export Selected
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteSelected}
                  className="h-7 text-xs font-semibold gap-1.5 text-rose-600 hover:text-rose-700 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/20 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" /> Delete Selected
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading State */}
        {loading && (
          <div className="py-16 text-center text-slate-400">
            <div className="flex flex-col items-center gap-2.5">
              <div className="h-7 w-7 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-500">Loading lead records...</span>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredLeads.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed rounded-xl bg-slate-50/50 dark:bg-slate-950/40 dark:border-slate-800">
            <div className="bg-slate-100 dark:bg-slate-800 p-3.5 rounded-full mb-3 text-slate-400">
              <FileText className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Leads Found</h3>
            <p className="text-xs text-slate-400 max-w-[280px] text-center mt-1">
              We couldn't find any leads matching your search or status filter.
            </p>
          </div>
        )}

        {/* DESKTOP TABLE VIEW (Visible on md and up - ReusableTable matching Accounts) */}
        <div className="hidden md:block relative">
          <ReusableTable
            columns={columns}
            data={paginatedLeads}
            actions={renderActions}
            selectable={true}
            selectedRows={leads.filter(l => selectedLeads.includes(l.id))}
            onRowSelectChange={(rows) => setSelectedLeads(rows.map(r => r.id))}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalCount}
            loading={loading}
            compact={true}
            maxHeight="360px"
            showRowsPerPage={true}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>

        {/* MOBILE RESPONSIVE CARDS VIEW (Matching Contacts) */}
        {!loading && filteredLeads.length > 0 && (
          <div className="block md:hidden space-y-3">
            {paginatedLeads.map((lead) => (
              <div
                key={lead.id}
                className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                {/* Mobile Card Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {getInitials(lead.leadName)}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {lead.leadName}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {lead.status}
                        </span>
                        <span className={`inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border ${
                          lead.leadCategory === 'Supplier'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            : lead.leadCategory === 'Both'
                              ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                              : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                        }`}>
                          {lead.leadCategory || 'Customer'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger render={
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-700">
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </Button>
                    } />
                    <DropdownMenuContent align="end" className="w-40 dark:bg-slate-900">
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold"
                        onClick={() => navigate(`/marketing/leads/overview/${lead.id}`)}
                      >
                        <Eye className="h-3.5 w-3.5 text-blue-600" /> View
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold"
                        onClick={() => handleOpenEmailModal(lead)}
                      >
                        <Mail className="h-3.5 w-3.5 text-blue-600" /> Send Email
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold"
                        onClick={() => navigate(`/marketing/leads/edit/${lead.id}`)}
                      >
                        <Edit className="h-3.5 w-3.5 text-slate-600" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold"
                        onClick={() => navigate(`/marketing/opportunities/create?leadId=${lead.id}`)}
                      >
                        <Briefcase className="h-3.5 w-3.5 text-blue-600" /> Add Deal
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold text-rose-600"
                        onClick={() => handleDeleteLead(lead.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Mobile Card Body */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" /> Company:
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase truncate max-w-[200px]">
                      {lead.companyName || '-'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="text-slate-500 font-medium">Source:</span>
                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{lead.leadSource || '-'}</span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="text-slate-500 font-medium">Owner:</span>
                    <span className="text-slate-700 dark:text-slate-300 font-semibold">{lead.assignedTo || '-'}</span>
                  </div>

                  {/* Direct Communication Buttons for Mobile */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEmailModal(lead)}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold border border-blue-200 dark:border-blue-900/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" /> Email
                    </button>

                    {/* Add Notes button (replaced Call) */}
                    <button
                      type="button"
                      onClick={() => navigate(`/marketing/leads/overview/${lead.id}#notes`)}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-semibold border border-amber-200 dark:border-amber-900/50 hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      <StickyNote className="h-3.5 w-3.5 shrink-0" /> Add Notes
                    </button>
                  </div>
                </div>

                {/* Mobile Card Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 font-mono">
                    <Calendar className="h-3 w-3" /> {lead.createdAt}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold text-blue-600 border-blue-200 dark:border-blue-900"
                      onClick={() => navigate(`/marketing/leads/overview/${lead.id}`)}
                    >
                      <Eye className="h-3 w-3 mr-1" /> View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold text-rose-600 border-rose-200 dark:border-rose-900"
                      onClick={() => handleDeleteLead(lead.id)}
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Bar (Mobile Only - Desktop handled by ReusableTable) */}
        <div className="flex md:hidden flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-3 border-t dark:border-slate-800 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Show</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                setPageSize(Number(val));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-[70px] text-xs font-semibold">
                <SelectValue placeholder="10" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
            <span>entries per page</span>
          </div>

          <div className="flex items-center gap-2">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                disabled={currentPage <= 1 || loading}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className="h-8 w-8 cursor-pointer"
              >
                <span className="sr-only">Previous Page</span>
                &lt;
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={currentPage >= totalPages || loading}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="h-8 w-8 cursor-pointer"
              >
                <span className="sr-only">Next Page</span>
                &gt;
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* View Lead Details Modal */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="max-w-xl dark:bg-slate-900 border dark:border-slate-800">
          {detailLead && (
            <div className="space-y-6">
              <DialogHeader className="flex flex-row items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      {detailLead.status}
                    </span>
                    <span className="text-xs text-slate-400 font-mono font-semibold">ID: {detailLead.id}</span>
                  </div>
                  <DialogTitle className="text-xl font-bold dark:text-white">{detailLead.leadName}</DialogTitle>
                  <p className="text-xs text-slate-400 font-semibold">{detailLead.companyName}</p>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lead Score</span>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-extrabold font-mono mt-1 text-center min-w-[50px]">
                    <span className="text-slate-700 dark:text-slate-300">
                      {detailLead.score}
                    </span>
                  </div>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-4 border-y dark:border-slate-850 py-4 text-sm">
                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Primary Contact</label>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{detailLead.contactPerson}</span>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Email Address</label>
                    {detailLead.email ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDetailsOpen(false);
                          handleOpenEmailModal(detailLead);
                        }}
                        className="text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1.5 mt-0.5 cursor-pointer text-left"
                        title="Click to compose email"
                      >
                        <Mail className="h-3.5 w-3.5" /> {detailLead.email}
                      </button>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Mobile Number</label>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mt-0.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" /> {detailLead.mobileNumber}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Assigned Owner</label>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="h-6 w-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[9px] flex items-center justify-center border border-slate-200 dark:border-slate-700">
                        {getOwnerInitials(detailLead.assignedTo)}
                      </div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{detailLead.assignedTo}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lead Source</label>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mt-1">
                      <Target className="h-3.5 w-3.5 text-slate-400" /> {detailLead.leadSource}
                    </span>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Created Date</label>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mt-1">
                      <CalendarDays className="h-3.5 w-3.5 text-slate-400" /> {new Date(detailLead.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Address details */}
              <div className="space-y-1.5 text-sm">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Location / Address</label>
                <p className="text-slate-600 dark:text-slate-400 flex items-start gap-1.5 font-medium leading-relaxed">
                  <MapPin className="h-4.5 w-4.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    {[detailLead.addressLine1, detailLead.city, detailLead.state, detailLead.country].filter(Boolean).join(', ') || 'No address provided'}
                  </span>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsDetailsOpen(false);
                    handleOpenEmailModal(detailLead);
                  }}
                  className="font-bold px-4 text-xs text-blue-600 border-blue-200 dark:border-blue-900 gap-1.5 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" /> Compose Email
                </Button>
                <Button
                  onClick={() => setIsDetailsOpen(false)}
                  className="font-bold px-5 text-xs text-white cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                >
                  Close details
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Email Composer Modal for Leads */}
      <LeadEmailModal
        open={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        lead={emailLead}
      />
    </motion.div>
  );
}