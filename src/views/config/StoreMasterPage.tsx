import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Trash2, Plus, Search, Download, MapPin, MoreVertical, Loader2 } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { storeMasterService } from '@/services/config/storeMasterService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

export default function StoreMasterPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [storeToDelete, setStoreToDelete] = useState<string | null>(null);
  const { primaryColor } = useStore();

  const { data, isLoading: loading } = useQuery({
    queryKey: ['storeMaster', currentPage, searchQuery],
    queryFn: () => storeMasterService.getStores(currentPage, searchQuery)
  });

  const stores = data?.results || [];
  const totalRecords = data?.count || 0;

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting store master to CSV...');
    try {
      const blob = await storeMasterService.exportStores({ search: searchQuery.trim() || undefined });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `store_master_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Store list exported successfully', { id: toastId });
    } catch (err: any) {
      console.warn('Backend store export failed, using client fallback:', err);
      const headers = ['Code', 'Store Name', 'Store User', 'Address', 'City', 'Status'];
      const csvContent = [
        headers.join(','),
        ...stores.map((s: any) => {
          const userStr = typeof s.sm_store_user === 'object' && s.sm_store_user !== null ? s.sm_store_user.username || '' : (s.sm_store_user || '');
          return [`"${s.sm_code || ''}"`, `"${s.sm_name || ''}"`, `"${userStr}"`, `"${s.sm_addressline1 || ''}"`, `"${s.sm_city || ''}"`, `"${s.sm_activeflag !== false ? 'Active' : 'Inactive'}"`].join(',');
        })
      ].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `store_master_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Store list exported successfully', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };



  const deleteMutation = useMutation({
    mutationFn: (id: string) => storeMasterService.deleteStore(id),
    onSuccess: () => {
      toast.success('Store deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['storeMaster'] });
      if (stores.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error: any) => {
      console.error('Delete error:', error?.message || error);
      toast.error(error?.data?.message || error?.message || 'Failed to delete store');
    },
    onSettled: () => {
      setDeleteConfirmOpen(false);
      setStoreToDelete(null);
    }
  });

  const handleDelete = (id: string | number) => {
    setStoreToDelete(String(id));
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (!storeToDelete) return;
    deleteMutation.mutate(storeToDelete);
  };

  const paginated = stores;

  const activeCount = stores.filter(s => s.sm_activeflag !== false).length;

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'code',
      header: 'Code',
      width: 120,
      render: (item: any) => (
        <Link
          to={`/config/store-master/overview/${item.id}`}
          className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
        >
          {item.sm_code}
        </Link>
      )
    },
    {
      key: 'name',
      header: 'Store Name',
      width: 250,
      render: (item: any) => <span className="text-sm text-slate-900 dark:text-white font-bold">{item.sm_name}</span>
    },
    {
      key: 'user',
      header: 'Store User',
      width: 150,
      render: (item: any) => {
        const userStr = typeof item.sm_store_user === 'object' && item.sm_store_user !== null
          ? item.sm_store_user.username || item.sm_store_user.email || ''
          : (item.sm_store_user || '');
        return <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{userStr}</span>;
      }
    },
    {
      key: 'address',
      header: 'Address',
      width: 350,
      render: (item: any) => (
        <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <MapPin className="h-3 w-3 shrink-0 opacity-50" />
          <span>{item.sm_addressline1}, {item.sm_city}</span>
        </div>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (item: any) => {
        const stat = item.sm_activeflag !== false ? 'Active' : 'Inactive';
        return (
          <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
            stat === 'Active'
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400"
              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400")}>
            {stat}
          </span>
        );
      }
    }
  ], []);

  const actions = (item: any) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
          <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
            <Link to={`/config/store-master/edit/${item.id}`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </Link>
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
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-3 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/store-master">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Store Master</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Master</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {activeCount} ACTIVE STORES · {stores.length - activeCount} INACTIVE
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


            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code, name or city..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              />
            </div>

            <Link to="/config/store-master/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Add Store
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginated}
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
          setStoreToDelete(null);
        }}
      />
    </motion.div>
  );
}
