import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Trash2, Plus, Search, Download, MoreVertical, Loader2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Link, NavLink } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { paymentTermsService } from '@/services/config/paymentTermsService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function PaymentTermsPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [termToDelete, setTermToDelete] = useState<string | null>(null);
  const { primaryColor } = useStore();

  const { data, isLoading: loading } = useQuery({
    queryKey: ['paymentTerms', currentPage, searchQuery],
    queryFn: () => paymentTermsService.getPaymentTerms(currentPage, searchQuery)
  });

  const paymentTerms = data?.results || [];
  const totalRecords = data?.count || 0;

  const getCreatedByName = (item: any) => {
    if (!item?.created_by) return '-';
    if (typeof item.created_by === 'object') {
      return item.created_by.display_name || item.created_by.username || item.created_by.first_name || String(item.created_by.id || '-');
    }
    return String(item.created_by);
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting payment terms to CSV...');
    try {
      const blob = await paymentTermsService.exportPaymentTerms({ search: searchQuery.trim() || undefined });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payment_terms_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Payment terms exported successfully', { id: toastId });
    } catch (err: any) {
      console.warn('Backend payment terms export failed, falling back to client generation:', err);
      const headers = ['Code', 'Payment Name', 'Created Date', 'Created By'];
      const csvContent = [
        headers.join(','),
        ...paymentTerms.map((p: any) => {
          const creator = getCreatedByName(p);
          const createdDate = p.created_date ? new Date(p.created_date).toLocaleDateString() : '-';
          return [
            `"${p.pt_code || p.code || ''}"`,
            `"${p.pt_name || p.name || ''}"`,
            `"${createdDate}"`,
            `"${creator}"`
          ].join(',');
        })
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payment_terms_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Payment terms exported successfully', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };


  const deleteMutation = useMutation({
    mutationFn: (id: string) => paymentTermsService.deletePaymentTerm(id),
    onSuccess: () => {
      toast.success('Payment term deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['paymentTerms'] });
    },
    onError: (error: any) => {
      console.error('Delete error:', error?.message || error);
      toast.error(error?.data?.message || error?.message || 'Failed to delete payment term');
    },
    onSettled: () => {
      setDeleteConfirmOpen(false);
      setTermToDelete(null);
    }
  });

  const handleDelete = (id: string | number) => {
    setTermToDelete(String(id));
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (!termToDelete) return;
    deleteMutation.mutate(termToDelete);
  };

  // Filter Logic handled by API, so we just use paymentTerms directly
  // However, local search query fallback is okay, but API handles it via search endpoint.
  const paginatedTerms = paymentTerms;

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'code',
      header: 'Code',
      width: 140,
      render: (item: any) => (
        <Link
          to={`/config/payment-terms/overview/${item.id}`}
          className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
        >
          {item.pt_code || item.code}
        </Link>
      )
    },
    {
      key: 'name',
      header: 'Payment Name',
      width: 320,
      render: (item: any) => {
        const name = item.pt_name || item.name || '-';
        const details = item.pt_details || item.details;
        const hasDistinctDetails = details && details.trim().toLowerCase() !== name.trim().toLowerCase();
        return (
          <div className="flex flex-col min-w-0">
            <span className="text-sm text-slate-900 dark:text-white font-bold uppercase tracking-tight break-words">
              {name}
            </span>
            {hasDistinctDetails && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 break-words italic line-clamp-1">
                {details}
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'created_date',
      header: 'Created Date',
      width: 160,
      render: (item: any) => {
        if (!item.created_date) return <span className="text-xs text-slate-400">-</span>;
        const d = new Date(item.created_date);
        const formatted = isNaN(d.getTime()) 
          ? item.created_date 
          : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        return (
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {formatted}
          </span>
        );
      }
    },
    {
      key: 'created_by',
      header: 'Created By',
      width: 180,
      render: (item: any) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
          {getCreatedByName(item)}
        </span>
      )
    }
  ], []);

  const actions = (item: any) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200" />}>
          <MoreVertical className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
          <DropdownMenuItem render={<Link to={`/config/payment-terms/edit/${item.id}`} />} className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <div className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleDelete(item.id)}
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
            <BreadcrumbLink render={<NavLink to="/config/payment-terms">Config</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Payment Terms</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Payment Terms</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} TERMS DEFINED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {isExporting ? 'Exporting...' : 'Export CSV'}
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
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search term code, name or details..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Trigger */}
            <Link
              to="/config/payment-terms/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Term
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedTerms}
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
        isOpen={deleteConfirmOpen}
        onConfirm={confirmDelete}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setTermToDelete(null);
        }}
      />
    </motion.div>
  );
}
