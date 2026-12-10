import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Eye, Trash2, Plus, Search, Download, Printer, MoreVertical } from 'lucide-react';
import { Link, useNavigate, NavLink } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { companyMasterService } from '@/services/config/companyMasterService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function CompanyMasterPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const [deleteId, setDeleteId] = useState<string | number | null>(null);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['companies', currentPage, searchQuery],
    queryFn: () => companyMasterService.getCompanies(currentPage, searchQuery)
  });

  const companies = data?.results || [];
  const totalRecords = data?.count || 0;

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting companies...');
    try {
      const blob = await companyMasterService.exportCompanies(searchQuery);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `companies_export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Company list exported successfully', { id: toastId });
    } catch (err: any) {
      console.error('Company export error:', err);
      // Fallback in-memory
      const headers = ['Code', 'Company Name', 'Mobile', 'Email', 'Country', 'State', 'City', 'ZipCode'];
      const csvContent = [
        headers.join(','),
        ...companies.map((c: any) => [
          `"${c.code}"`,
          `"${c.name}"`,
          `"${c.mobile}"`,
          `"${c.email}"`,
          `"${c.country}"`,
          `"${c.state}"`,
          `"${c.city}"`,
          `"${c.zip}"`
        ].join(','))
      ].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `companies_export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Company list exported successfully', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Company Master Details List</title>
          <style>
            body { font-family: sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
          </style>
        </head>
        <body>
          <h2>Company Master Details List</h2>
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Company Name</th>
                <th>Email</th>
                <th>Country</th>
                <th>City</th>
              </tr>
            </thead>
            <tbody>
              ${companies.map((c: any) => `
                <tr>
                  <td>${c.com_code}</td>
                  <td>${c.com_displayname || c.com_name}</td>
                  <td>${c.com_email}</td>
                  <td>${c.com_country}</td>
                  <td>${c.com_city}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <script>window.print();</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => companyMasterService.deleteCompany(id),
    onSuccess: () => {
      toast.success('Deleted company successfully');
      queryClient.invalidateQueries({ queryKey: ['companies'] });
      setDeleteId(null);
      if (companies.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error) => {
      console.error(error);
      toast.error('Failed to delete company');
      setDeleteId(null);
    }
  });

  const handleDelete = (id: string | number) => {
    setDeleteId(id);
  };

  const confirmDelete = () => {
    if (deleteId) {
      deleteMutation.mutate(deleteId);
    }
  };

  // Filter Logic
  const filteredCompanies = companies.filter((c: any) => {
    const matchesCountry = countryFilter === 'All' || String(c.com_country) === String(countryFilter);
    return matchesCountry;
  });

  const paginatedCompanies = filteredCompanies;
  const countriesList = Array.from(new Set(companies.map((c: any) => String(c.com_country))));

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'code',
      header: 'Code',
      className: "w-28",
      width: 110,
      render: (c: any) => <span className="text-xs text-slate-900 dark:text-white font-bold font-mono">{c.com_code}</span>
    },
    {
      key: 'name',
      header: 'Company Name',
      width: 320,
      render: (c: any) => (
        <button
          onClick={() => navigate(`/config/company-master/overview/${c.id}`)}
          className="text-sm font-bold uppercase tracking-tight text-left transition-colors hover:underline"
          style={{ color: primaryColor }}
        >
          {c.com_displayname || c.com_name}
        </button>
      )
    },
    {
      key: 'mobile',
      header: 'Mobile',
      className: "w-36",
      width: 140,
      render: (c: any) => <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">{c.com_mobile || c.com_phone || 'N/A'}</span>
    },
    {
      key: 'email',
      header: 'Email',
      width: 250,
      render: (c: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{c.com_email}</span>
    },
    {
      key: 'country',
      header: 'Country',
      className: "w-40",
      width: 140,
      render: (c: any) => <span className="text-xs text-slate-650 dark:text-slate-300">{c.com_country}</span>
    },
    {
      key: 'location',
      header: 'State / City',
      width: 200,
      render: (c: any) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {c.com_state && c.com_state !== '-' ? c.com_state : ''} {c.com_city && ` / ${c.com_city}`}
        </span>
      )
    },
    {
      key: 'zip',
      header: 'Zip Code',
      className: "w-28",
      width: 120,
      render: (c: any) => <span className="text-xs text-slate-500 dark:text-slate-450 font-mono">{c.com_zip && c.com_zip !== '0' ? c.com_zip : 'N/A'}</span>
    }
  ], [navigate, primaryColor]);

  const actions = (c: any) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
          <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Link to={`/config/company-master/overview/${c.id}`} className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-blue-500" />
              Overview
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Link to={`/config/company-master/edit/${c.id}`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleDelete(c.id)}
            className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/company-master">Config</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Company Master</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Company Master Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} COMPANIES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handlePrint}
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

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Country Selector */}
            <Select value={countryFilter} onValueChange={(val) => {
              setCountryFilter(val ?? "");
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-full sm:w-[180px] h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs font-medium">
                <SelectValue placeholder="All Countries" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Countries</SelectItem>
                {countriesList.map((c: any) => (
                  <SelectItem key={String(c)} value={String(c)}>{String(c)}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search code, name, city or email..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Action */}
            <Link
              to="/config/company-master/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Company
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedCompanies}
            actions={actions}
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={totalRecords}
            loading={loading}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setEntriesPerPage(s);
              setCurrentPage(1);
            }}
            showRowsPerPage={false}
          />
        </div>
      </div>
      <ConfirmationDeleteBox
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Company"
        description="Are you sure you want to delete this company? This action cannot be undone."
      />
    </motion.div>
  );
}
