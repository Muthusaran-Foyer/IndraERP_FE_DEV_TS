import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { companyMasterService } from '@/services/config/companyMasterService';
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
  UserCheck,
  Factory,
  Loader2,
  FileText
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface ContactItem {
  id: string;
  title: string;
  name: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  company: string;
  companyId: string;
  companyType?: string;
  email: string;
  phone: string;
  mobile: string;
  fax: string;
  remarks: string;
  createdAt: string;
}

interface KPIData {
  totalContacts: number;
  linkedCompanies: number;
  customerContacts: number;
  supplierContacts: number;
}

export default function ContactsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Debounced search state
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [isExporting, setIsExporting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // KPI Metrics
  const [kpi, setKpi] = useState<KPIData>({
    totalContacts: 0,
    linkedCompanies: 0,
    customerContacts: 0,
    supplierContacts: 0,
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  // DEBOUNCE EFFECT: Wait 500ms after user stops typing before setting debouncedSearch
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Reset to page 1 whenever debounced search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  // Fetch KPI metrics
  const fetchKPI = useCallback(async () => {
    try {
      const res: any = await companyMasterService.getContactsKPI();
      const data = res?.data || res;
      if (data && typeof data.total_contacts !== 'undefined') {
        setKpi({
          totalContacts: Number(data.total_contacts || 0),
          linkedCompanies: Number(data.linked_companies || 0),
          customerContacts: Number(data.customer_contacts || 0),
          supplierContacts: Number(data.supplier_contacts || 0),
        });
      }
    } catch (err) {
      console.error('Failed to load contact KPIs:', err);
    }
  }, []);

  useEffect(() => {
    fetchKPI();
  }, [fetchKPI, refreshKey]);

  // MAIN DATA FETCHING EFFECT: Only runs on debouncedSearch, currentPage, or refreshKey changes
  // Uses AbortController to cleanly cancel any pending in-flight request
  useEffect(() => {
    const controller = new AbortController();
    let isCancelled = false;

    const loadContacts = async () => {
      setLoading(true);
      try {
        const trimmed = debouncedSearch.trim();
        let response: any;
        if (trimmed !== '') {
          response = await companyMasterService.searchContacts(trimmed, currentPage, controller.signal);
        } else {
          response = await companyMasterService.getAdditionalContacts(currentPage, controller.signal);
        }

        if (isCancelled) return;

        const rawResults = Array.isArray(response)
          ? response
          : (response?.results || response?.data?.results || response?.data || []);

        const count = response?.count ?? response?.data?.count ?? (Array.isArray(response) ? response.length : rawResults.length);
        setTotalCount(count);

        const mapped: ContactItem[] = rawResults.map((c: any) => {
          let titleVal = c.title || '';
          if (titleVal === '0') titleVal = 'Mr.';
          else if (titleVal === '1') titleVal = 'Ms.';
          else if (titleVal === '2') titleVal = 'Mrs.';
          else if (titleVal === '3') titleVal = 'Dr.';

          let companyName = '-';
          let companyId = '';
          let companyType = '';

          if (c.com) {
            if (typeof c.com === 'object') {
              companyName = c.com.com_displayname || c.com.com_name || '-';
              companyId = String(c.com.id || '');
              if (c.com.cust_supp === 0) companyType = 'Customer';
              else if (c.com.cust_supp === 1) companyType = 'Supplier';
              else if (c.com.cust_supp === 2) companyType = 'Both';
            } else {
              companyId = String(c.com);
              companyName = c.com_displayname || c.com_name || `Company #${c.com}`;
            }
          } else if (c.com_displayname || c.com_name) {
            companyName = c.com_displayname || c.com_name;
          }

          const fullName = `${titleVal ? titleVal + ' ' : ''}${c.first_name || ''} ${c.last_name || ''}`.trim() || 'No Name';

          return {
            id: String(c.id),
            title: titleVal,
            firstName: c.first_name || '',
            lastName: c.last_name || '',
            name: fullName,
            jobTitle: c.job_title || '-',
            company: companyName,
            companyId,
            companyType,
            email: c.email || '-',
            phone: c.phone || '',
            mobile: c.mobile || '',
            fax: c.fax || '',
            remarks: c.remarks || '',
            createdAt: c.created_date ? c.created_date.split('T')[0] : (c.created_at ? c.created_at.split('T')[0] : '-'),
          };
        });

        setContacts(mapped);
      } catch (err: any) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || isCancelled) {
          return; // Aborted request, silently ignore
        }
        console.error('Failed to fetch contacts:', err);
        toast.error('Failed to load contacts');
        setContacts([]);
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    loadContacts();

    return () => {
      isCancelled = true;
      controller.abort();
    };
  }, [debouncedSearch, currentPage, refreshKey]);

  // Delete Contact Handler
  const handleDeleteContact = async (id: string) => {
    try {
      await companyMasterService.deleteContact(Number(id));
      toast.success(`Contact #${id} deleted successfully.`);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      console.error('Failed to delete contact:', err);
      toast.error('Failed to delete contact.');
    }
  };

  // Export CSV Handler using dedicated backend API
  const handleExport = async () => {
    try {
      setIsExporting(true);
      const blob = await companyMasterService.exportContacts(debouncedSearch);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contacts_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Contacts exported successfully');
    } catch (error) {
      console.error('Failed to export contacts CSV:', error);
      toast.error('Failed to export contacts CSV');
    } finally {
      setIsExporting(false);
    }
  };

  // Fallback metrics if KPI endpoint pending
  const displayTotal = kpi.totalContacts > 0 ? kpi.totalContacts : totalCount;
  const displayCompanies = kpi.linkedCompanies > 0 ? kpi.linkedCompanies : new Set(contacts.map(c => c.company).filter(x => x && x !== '-')).size;
  const displayCustomerContacts = kpi.customerContacts > 0 ? kpi.customerContacts : contacts.filter(c => c.companyType === 'Customer' || c.companyType === 'Both').length;
  const displaySupplierContacts = kpi.supplierContacts > 0 ? kpi.supplierContacts : contacts.filter(c => c.companyType === 'Supplier' || c.companyType === 'Both').length;

  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  // Helper for contact initials
  const getInitials = (contact: ContactItem) => {
    const fn = (contact.firstName || '').trim();
    const ln = (contact.lastName || '').trim();
    if (fn && ln) return `${fn[0]}${ln[0]}`.toUpperCase();
    if (fn) return fn.substring(0, 2).toUpperCase();
    if (contact.name && contact.name !== 'No Name') {
      const parts = contact.name.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.)\s*/i, '').trim().split(' ');
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
      return parts[0].substring(0, 2).toUpperCase();
    }
    return 'CP';
  };

  const columns: ColumnConfig<ContactItem>[] = useMemo(() => [
    {
      key: 'name',
      header: 'Contact Person',
      sortable: true,
      width: 250,
      render: (contact: ContactItem) => (
        <div className="flex items-center gap-2.5">
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 shadow-xs"
            style={{ backgroundColor: primaryColor }}
          >
            {getInitials(contact)}
          </div>
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
              {contact.name}
            </div>
            {contact.email && contact.email !== '-' && (
              <a
                href={`mailto:${contact.email}`}
                className="text-[11px] text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 font-medium transition-colors truncate max-w-[180px]"
                onClick={(e) => e.stopPropagation()}
              >
                <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate">{contact.email}</span>
              </a>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'jobTitle',
      header: 'Job Title',
      sortable: true,
      width: 170,
      render: (contact: ContactItem) => (
        <div className="flex items-center gap-1.5">
          <Briefcase className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
            {contact.jobTitle || '-'}
          </span>
        </div>
      )
    },
    {
      key: 'company',
      header: 'Company',
      sortable: true,
      width: 200,
      render: (contact: ContactItem) => (
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-tight truncate">
              {contact.company || '-'}
            </span>
          </div>
          {contact.companyType && (
            <span className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
              {contact.companyType}
            </span>
          )}
        </div>
      )
    },
    {
      key: 'phone',
      header: 'Phone / Mobile',
      sortable: true,
      width: 160,
      render: (contact: ContactItem) => (
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5 font-mono">
          {contact.mobile && (
            <a
              href={`tel:${contact.mobile}`}
              className="flex items-center gap-1 hover:text-blue-600 transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <Phone className="h-3 w-3 text-slate-400" />
              <span>{contact.mobile}</span>
            </a>
          )}
          {contact.phone && contact.phone !== contact.mobile && (
            <div className="text-[11px] text-slate-400 pl-4">
              {contact.phone}
            </div>
          )}
          {!contact.mobile && !contact.phone && (
            <span className="text-slate-400 font-sans">-</span>
          )}
        </div>
      )
    },
    {
      key: 'remarks',
      header: 'Remarks',
      width: 180,
      render: (contact: ContactItem) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate block font-normal max-w-[170px]" title={contact.remarks}>
          {contact.remarks || '-'}
        </span>
      )
    },
    {
      key: 'createdAt',
      header: 'Created Date',
      sortable: true,
      width: 120,
      render: (contact: ContactItem) => (
        <span className="text-xs font-semibold text-slate-500 font-mono">
          {contact.createdAt || '-'}
        </span>
      )
    }
  ], [primaryColor]);

  const renderActions = (contact: ContactItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DropdownMenuLabel className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Contact Actions
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/marketing/contacts/edit/${contact.id}`);
          }}
        >
          <Edit className="h-3.5 w-3.5 text-blue-600" /> Edit Contact
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="gap-2 cursor-pointer text-xs font-semibold text-rose-600 focus:text-rose-600"
          onClick={(e) => {
            e.stopPropagation();
            handleDeleteContact(contact.id);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete Contact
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
      {/* Breadcrumb Navigation */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/marketing/contacts">Marketing</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300">Contacts</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card - Agency Enquiry Style */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Contacts Management
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {displayTotal} CONTACTS REGISTERED
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input with Debounce & Autofill Prevention */}
            <div className="relative w-full sm:w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                name="indra_contacts_search"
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

            <Button
              variant="outline"
              size="icon"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="h-9 w-9 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Refresh contacts"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>

            {/* Export CSV button - Matching Agency Enquiry */}
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </button>

            {/* Create Contact Button */}
            <Button
              onClick={() => navigate('/marketing/contacts/create')}
              style={{ backgroundColor: primaryColor }}
              className="text-white font-bold gap-2 h-9 text-xs shadow-sm rounded-xl px-4 uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" /> Create Contact
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Cards with Sparklines - Useful & Meaningful Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Contacts */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Contacts</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{displayTotal}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Across master company records</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Linked Companies */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Companies Linked</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{displayCompanies}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active business accounts</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,15 Q25,30 50,10 T75,22 T100,8" fill="none" stroke="#9333ea" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Customer Contacts */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Customer Contacts</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{displayCustomerContacts}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Buyer & client relations</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Supplier Contacts */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Factory className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Supplier Contacts</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{displaySupplierContacts}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Vendors & mill partners</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q30,5 60,25 T100,12" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table / Mobile Cards Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4 border-b pb-3 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-800 dark:text-white">Company Contacts Register</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Showing {contacts.length} of {totalCount} contacts
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="py-16 text-center text-slate-400">
            <div className="flex flex-col items-center gap-2.5">
              <div className="h-7 w-7 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-500">Loading contact records...</span>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && contacts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed rounded-xl bg-slate-50/50 dark:bg-slate-950/40 dark:border-slate-800">
            <div className="bg-slate-100 dark:bg-slate-800 p-3.5 rounded-full mb-3 text-slate-400">
              <FileText className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Contacts Found</h3>
            <p className="text-xs text-slate-400 max-w-[280px] text-center mt-1">
              We couldn't find any contacts matching your search query.
            </p>
          </div>
        )}

        {/* DESKTOP TABLE VIEW (Visible on md and up) */}
        <div className="hidden md:block relative">
          <ReusableTable
            columns={columns}
            data={contacts}
            actions={renderActions}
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

        {/* MOBILE RESPONSIVE CARDS VIEW (Visible only on mobile screens < md) */}
        {!loading && contacts.length > 0 && (
          <div className="block md:hidden space-y-3">
            {contacts.map((contact) => (
              <div
                key={contact.id}
                className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                {/* Mobile Card Header */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {getInitials(contact)}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {contact.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                        <Briefcase className="h-3 w-3 text-slate-400 shrink-0" />
                        <span>{contact.jobTitle}</span>
                      </div>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger render={
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    } />
                    <DropdownMenuContent align="end" className="w-40 dark:bg-slate-900">
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold"
                        onClick={() => navigate(`/marketing/contacts/edit/${contact.id}`)}
                      >
                        <Edit className="h-3.5 w-3.5 text-blue-600" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="gap-2 cursor-pointer text-xs font-semibold text-rose-600"
                        onClick={() => handleDeleteContact(contact.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Mobile Card Body */}
                <div className="space-y-2 text-xs">
                  {/* Company */}
                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" /> Company:
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase truncate max-w-[200px]">
                      {contact.company}
                    </span>
                  </div>

                  {/* Company Type Badge if present */}
                  {contact.companyType && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Account Type:</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {contact.companyType}
                      </span>
                    </div>
                  )}

                  {/* Direct Communication Buttons for Mobile */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {contact.email && contact.email !== '-' ? (
                      <a
                        href={`mailto:${contact.email}`}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold border border-blue-200 dark:border-blue-900/50 hover:bg-blue-100 transition-colors"
                      >
                        <Mail className="h-3.5 w-3.5 shrink-0" /> Email
                      </a>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-slate-50 dark:bg-slate-900 text-slate-400 text-[11px] font-medium border border-slate-200 dark:border-slate-800">
                        <Mail className="h-3.5 w-3.5 opacity-40" /> No Email
                      </div>
                    )}

                    {contact.mobile || contact.phone ? (
                      <a
                        href={`tel:${contact.mobile || contact.phone}`}
                        className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold border border-emerald-200 dark:border-emerald-900/50 hover:bg-emerald-100 transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" /> Call
                      </a>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-slate-50 dark:bg-slate-900 text-slate-400 text-[11px] font-medium border border-slate-200 dark:border-slate-800">
                        <Phone className="h-3.5 w-3.5 opacity-40" /> No Phone
                      </div>
                    )}
                  </div>

                  {/* Remarks if available */}
                  {contact.remarks && (
                    <div className="mt-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 italic">
                      "{contact.remarks}"
                    </div>
                  )}
                </div>

                {/* Mobile Card Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 font-mono">
                    <Calendar className="h-3 w-3" /> {contact.createdAt}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold text-blue-600 border-blue-200 dark:border-blue-900"
                      onClick={() => navigate(`/marketing/contacts/edit/${contact.id}`)}
                    >
                      <Edit className="h-3 w-3 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold text-rose-600 border-rose-200 dark:border-rose-900"
                      onClick={() => handleDeleteContact(contact.id)}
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
                className="h-8 w-8"
              >
                <span className="sr-only">Previous Page</span>
                &lt;
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={currentPage >= totalPages || loading}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="h-8 w-8"
              >
                <span className="sr-only">Next Page</span>
                &gt;
              </Button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
