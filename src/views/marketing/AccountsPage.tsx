import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Plus,
  Download,
  Building,
  Users,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Briefcase,
  Globe,
  Printer,
  Paperclip,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import AccountAttachmentsPanel from './AccountAttachmentsPanel';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { companyMasterService } from '@/services/config/companyMasterService';
import { dropdownService } from '@/services/dropdownService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';

export default function AccountsPage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [attachmentModalAccount, setAttachmentModalAccount] = useState<any>(null);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['accounts', page, entriesPerPage, debouncedSearch, typeFilter],
    queryFn: async () => {
      const response = await companyMasterService.getCompanies(page, debouncedSearch, typeFilter, entriesPerPage);
      return response || { results: [], count: 0 };
    }
  });

  // Fetch real counts for Customers and Suppliers
  const { data: customersData, isLoading: customersLoading } = useQuery({
    queryKey: ['dropdown_customers'],
    queryFn: () => dropdownService.getCustomerDropdown(),
  });

  const { data: suppliersData, isLoading: suppliersLoading } = useQuery({
    queryKey: ['dropdown_suppliers'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  const accountsList = data?.results || [];
  const totalRecords = data?.count || 0;

  const customerCount = useMemo(() => {
    const list = Array.isArray(customersData) ? customersData : customersData?.data || [];
    return list.length || 0;
  }, [customersData]);

  const supplierCount = useMemo(() => {
    const list = Array.isArray(suppliersData) ? suppliersData : suppliersData?.data || [];
    return list.length || 0;
  }, [suppliersData]);

  const bothCount = useMemo(() => {
    if (!customerCount || !supplierCount || !totalRecords) return 0;
    return Math.max(0, (customerCount + supplierCount) - totalRecords);
  }, [customerCount, supplierCount, totalRecords]);

  const filteredAccounts = accountsList;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => companyMasterService.deleteCompany(id),
    onSuccess: (_, id) => {
      toast.success(`Account ${id} has been deleted.`);
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
    onError: (error) => {
      toast.error('Failed to delete account.');
      console.error(error);
    }
  });

  const handleDeleteAccount = (id: string) => {
    deleteMutation.mutate(id);
  };

  const handleExport = () => {
    const headers = ['Account ID', 'Account Name', 'Type', 'Email', 'Phone', 'Location', 'Website'];
    const exportData = accountsList.map(a => {
      const typeVal = Number(a.cust_supp);
      const typeLabel = typeVal === 2 ? 'Both' : typeVal === 1 ? 'Supplier' : 'Customer';
      const loc = a.com_city ? `${a.com_city}${a.com_country ? `, ${a.com_country}` : ''}` : (a.com_country || 'N/A');
      return [a.com_code || a.id, a.com_name || a.name, typeLabel, a.com_email || '', a.com_phone || a.com_mobile || '', loc, a.com_web || ''];
    });
    const csvContent = [headers.join(','), ...exportData.map(row => row.map(val => `"${val}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accounts_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Accounts list exported successfully!');
  };

  // Only meaningful columns with real data
  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'id',
      header: 'Account ID',
      width: 100,
      render: (c: any) => (
        <button
          type="button"
          onClick={() => navigate(`/marketing/accounts/overview/${c.id}`)}
          className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
          title="View Account Overview"
        >
          {c.com_code || c.id}
        </button>
      )
    },
    {
      key: 'name',
      header: 'Account Name',
      width: 280,
      render: (c: any) => (
        <span
          className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight hover:underline cursor-pointer transition-colors truncate block"
          title={c.com_name || c.name || 'N/A'}
          onClick={() => navigate(`/marketing/accounts/overview/${c.id}`)}
        >
          {c.com_name || c.name || 'N/A'}
        </span>
      )
    },
    {
      key: 'type',
      header: 'Type',
      width: 110,
      render: (c: any) => {
        const val = Number(c.cust_supp);
        const label = val === 2 ? 'Both' : val === 1 ? 'Supplier' : 'Customer';
        return (
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            {label}
          </span>
        );
      }
    },
    {
      key: 'email',
      header: 'Email',
      width: 220,
      render: (c: any) => (
        c.com_email ? (
          <a
            href={`mailto:${c.com_email}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium transition-colors truncate block max-w-[210px]"
            title={c.com_email}
          >
            {c.com_email}
          </a>
        ) : (
          <span className="text-xs text-slate-400 font-medium">-</span>
        )
      )
    },
    {
      key: 'phone',
      header: 'Phone / Mobile',
      width: 160,
      render: (c: any) => {
        const phone = c.com_phone || c.com_mobile;
        return phone ? (
          <span className="text-xs text-slate-700 dark:text-slate-300 font-mono font-medium">
            {phone}
          </span>
        ) : (
          <span className="text-xs text-slate-400 font-medium">-</span>
        );
      }
    },
    {
      key: 'location',
      header: 'Location',
      width: 200,
      render: (c: any) => {
        const loc = c.com_city
          ? `${c.com_city}${c.com_country ? `, ${c.com_country}` : ''}`
          : (c.com_country || 'N/A');
        return (
          <span className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate block max-w-[190px]" title={loc}>
            {loc}
          </span>
        );
      }
    }
  ], [navigate]);

  const renderActions = (account: any) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      } />
      <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700 shadow-sm rounded-xl">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="dark:text-slate-350">Account Actions</DropdownMenuLabel>
          <DropdownMenuSeparator className="dark:bg-slate-700" />
          <DropdownMenuItem className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" onClick={() => navigate(`/marketing/accounts/overview/${account.id}`)}>
            <Eye className="h-4 w-4" /> Overview
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" onClick={() => navigate(`/marketing/accounts/edit/${account.id}`)}>
            <Edit className="h-4 w-4" /> Edit Account
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" onClick={() => setAttachmentModalAccount(account)}>
            <Paperclip className="h-4 w-4 text-purple-600" /> Manage Attachments
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="dark:bg-slate-700" />
        <DropdownMenuItem className="gap-2 cursor-pointer font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20" onClick={() => handleDeleteAccount(account.id)}>
          <Trash2 className="h-4 w-4" /> Delete Account
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const actions = (account: any) => (
    <div className="flex justify-end">
      {renderActions(account)}
    </div>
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
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Accounts Management</h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} ACCOUNTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Meaningful KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Accounts */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <Building className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Accounts</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{totalRecords}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Registered directory</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Customers */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Customers</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {customersLoading ? <Skeleton className="h-8 w-16" /> : customerCount}
            </div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active client accounts</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q30,5 60,25 T100,12" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Suppliers */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Briefcase className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Suppliers</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {suppliersLoading ? <Skeleton className="h-8 w-16" /> : supplierCount}
            </div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active vendor network</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Dual Role (Both) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
              <Globe className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Dual Role (Both)</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {customersLoading || suppliersLoading ? <Skeleton className="h-8 w-16" /> : bothCount}
            </div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Customer & Supplier</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,15 Q25,25 50,10 T80,20 T100,5" fill="none" stroke="#9333ea" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-3 lg:p-5 shadow-sm space-y-3 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-3 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            <div className="w-full sm:w-[180px] shrink-0">
              <CustomSearchSelect
                options={[
                  { label: 'All Types', value: 'All' },
                  { label: 'Customer', value: '0' },
                  { label: 'Supplier', value: '1' },
                  { label: 'Both', value: '2' },
                ]}
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val || 'All');
                  setPage(1);
                }}
                placeholder="All Types"
              />
            </div>

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search accounts..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/marketing/accounts/create')}
              >
                <Plus className="h-4 w-4" /> Create Account
              </Button>
            </div>
          </div>
        </div>

        {/* DESKTOP TABLE VIEW (Visible on md and up) */}
        <div className="hidden md:block relative">
          <ReusableTable
            columns={columns}
            data={filteredAccounts}
            actions={actions}
            page={page}
            pageSize={entriesPerPage}
            totalRecords={totalRecords}
            loading={loading}
            compact={true}
            maxHeight="360px"
            showRowsPerPage={true}
            onChangePage={(p) => setPage(p)}
            onChangePageSize={(s) => {
              setEntriesPerPage(s);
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
          ) : filteredAccounts.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
              <Building className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-50" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Accounts Found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto">
                We couldn't find any accounts matching your filter or search query.
              </p>
            </div>
          ) : (
            <>
              {filteredAccounts.map((account: any) => {
                const typeVal = Number(account.cust_supp);
                const typeLabel = typeVal === 2 ? 'Both' : typeVal === 1 ? 'Supplier' : 'Customer';
                const loc = account.com_city
                  ? `${account.com_city}${account.com_country ? `, ${account.com_country}` : ''}`
                  : (account.com_country || 'N/A');
                const phone = account.com_phone || account.com_mobile;

                return (
                  <div
                    key={account.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            #{account.com_code || account.id}
                          </span>
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            {typeLabel}
                          </span>
                        </div>
                        <h3
                          className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight hover:underline cursor-pointer truncate"
                          onClick={() => navigate(`/marketing/accounts/overview/${account.id}`)}
                          title={account.com_name || account.name || 'N/A'}
                        >
                          {account.com_name || account.name || 'N/A'}
                        </h3>
                      </div>

                      {renderActions(account)}
                    </div>

                    {/* Details: Phone & Location */}
                    <div className="space-y-1.5 text-xs py-1">
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                          <Phone className="h-3 w-3 shrink-0" /> Phone:
                        </span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {phone || '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                          <MapPin className="h-3 w-3 shrink-0" /> Location:
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[200px]" title={loc}>
                          {loc}
                        </span>
                      </div>
                    </div>

                    {/* Footer: Email & Quick Overview link */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs gap-2">
                      {account.com_email ? (
                        <a
                          href={`mailto:${account.com_email}`}
                          className="flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white font-medium truncate max-w-[200px]"
                          title={account.com_email}
                        >
                          <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{account.com_email}</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-medium">No email</span>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                        onClick={() => navigate(`/marketing/accounts/overview/${account.id}`)}
                      >
                        <Eye className="h-3 w-3 mr-1" /> View
                      </Button>
                    </div>
                  </div>
                );
              })}

              {/* Mobile Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-2 text-slate-500 font-medium text-[11px]">
                  <span>
                    Page <span className="font-bold text-slate-700 dark:text-slate-200">{page}</span> of <span className="font-bold text-slate-700 dark:text-slate-200">{Math.ceil(totalRecords / entriesPerPage) || 1}</span>
                  </span>
                  <select
                    aria-label="Rows per page"
                    value={entriesPerPage}
                    onChange={(e) => {
                      setEntriesPerPage(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-7 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {[10, 20, 50, 100].map((size) => (
                      <option key={size} value={size}>{size} / page</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1 || loading}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="h-8 px-2.5 text-xs"
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= Math.ceil(totalRecords / entriesPerPage) || loading}
                    onClick={() => setPage(p => p + 1)}
                    className="h-8 px-2.5 text-xs"
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {attachmentModalAccount && (
        <Dialog open={!!attachmentModalAccount} onOpenChange={(open) => !open && setAttachmentModalAccount(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 border-none rounded-xl">
            <DialogHeader className="p-4 bg-white dark:bg-slate-900 border-b dark:border-slate-800 rounded-t-xl">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Paperclip className="h-5 w-5 text-purple-600" />
                Attachments for Account: <span className="text-blue-600 dark:text-blue-400">{attachmentModalAccount.com_name || attachmentModalAccount.name || attachmentModalAccount.id}</span>
              </DialogTitle>
            </DialogHeader>
            <div className="p-4 bg-slate-50 dark:bg-slate-950">
              <AccountAttachmentsPanel accountId={attachmentModalAccount.id} />
            </div>
          </DialogContent>
        </Dialog>
      )}

    </motion.div>
  );
}


