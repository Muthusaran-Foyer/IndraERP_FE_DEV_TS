import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Trash2, Plus, Search, Download, Calendar, MoreVertical, Loader2 } from 'lucide-react';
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
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { productCatalogService } from '@/services/config/productCatalogService';

export default function ProductCatalogPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [catalogToDelete, setCatalogToDelete] = useState<string | number | null>(null);
  const { primaryColor } = useStore();

  const { data, isLoading: loading } = useQuery({
    queryKey: ['catalogs', currentPage, searchQuery],
    queryFn: () => productCatalogService.getCatalogs(currentPage, searchQuery)
  });

  const catalogs = useMemo(() => {
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data)) return data;
    return [];
  }, [data]);

  const totalRecords = data?.count || catalogs.length;

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting catalogs to CSV...');
    try {
      const blob = await productCatalogService.exportCatalogs({ search: searchQuery.trim() || undefined });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `product_catalogs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Catalogs exported successfully', { id: toastId });
    } catch (err: any) {
      console.warn('Backend catalog export failed, using client fallback:', err);
      const headers = ['Code', 'Catalog Name', 'Description', 'Type', 'Valid Until'];
      const csvContent = [
        headers.join(','),
        ...catalogs.map((c: any) => [
          `"${c.pc_catalogue_code || ''}"`,
          `"${c.pc_name || ''}"`,
          `"${c.pc_description || ''}"`,
          `"${c.pc_catalog_type === 1 ? 'Supplier' : (c.pc_catalog_type === 2 ? 'Customer' : 'Internal')}"`,
          `"${c.validity_date ? String(c.validity_date).split('T')[0] : ''}"`
        ].join(','))
      ].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `product_catalogs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Catalogs exported successfully', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };


  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => productCatalogService.deleteCatalog(id),
    onSuccess: () => {
      toast.success(`Deleted catalog successfully`);
      queryClient.invalidateQueries({ queryKey: ['catalogs'] });
      if (catalogs.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error: any) => {
      console.error('Delete error:', error?.message || error);
      toast.error(error?.data?.message || error?.message || 'Failed to delete catalog');
    },
    onSettled: () => {
      setDeleteConfirmOpen(false);
      setCatalogToDelete(null);
    }
  });

  const handleDelete = (id: string | number) => {
    if (!id) return;
    deleteMutation.mutate(id);
  };

  const confirmDelete = (id: string | number) => {
    setCatalogToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const isExpired = (valid: string) => {
    if (!valid) return false;
    const d = new Date(valid);
    return !isNaN(d.getTime()) && d < new Date();
  };

  const filteredCatalogs = useMemo(() => {
    if (!Array.isArray(catalogs)) return [];
    if (typeFilter === 'All') return catalogs;
    return catalogs.filter((c: any) => {
      const typeStr = c.pc_catalog_type === 1 ? 'Supplier' : (c.pc_catalog_type === 2 ? 'Customer' : 'Internal');
      return typeStr.toLowerCase() === typeFilter.toLowerCase();
    });
  }, [catalogs, typeFilter]);

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'code',
      header: 'Code',
      width: 120,
      render: (item: any) => (
        <Link
          to={`/config/product-catalog/overview/${item.id}`}
          className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
        >
          {item.pc_catalogue_code || item.pc_code || '-'}
        </Link>
      )
    },
    {
      key: 'name',
      header: 'Catalog Name',
      width: 250,
      render: (item: any) => <span className="text-sm text-slate-900 dark:text-white font-bold">{item.pc_name || '-'}</span>
    },
    {
      key: 'desc',
      header: 'Description',
      width: 350,
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 leading-normal">{item.pc_description || '-'}</span>
    },
    {
      key: 'type',
      header: 'Type',
      width: 120,
      render: (item: any) => {
        const typeStr = item.pc_catalog_type === 1 ? 'Supplier' : (item.pc_catalog_type === 2 ? 'Customer' : 'Internal');
        return (
          <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
            typeStr === 'Supplier'
              ? "bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400"
              : typeStr === 'Customer'
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400"
                : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400")}>
            {typeStr}
          </span>
        );
      }
    },
    {
      key: 'valid',
      header: 'Valid Until',
      width: 120,
      render: (item: any) => {
        const validStr = item.validity_date ? String(item.validity_date).split('T')[0] : '';
        return (
          <span className={cn(
            "flex items-center gap-1 font-mono text-xs",
            isExpired(item.validity_date) ? "text-rose-600 font-semibold" : "text-slate-500 dark:text-slate-400"
          )}>
            <Calendar className="h-3 w-3" /> {validStr || '-'}
            {isExpired(item.validity_date) && (
              <span className="text-[10px] bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
                Expired
              </span>
            )}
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
            <Link to={`/config/product-catalog/edit/${item.id}`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-green-500" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => confirmDelete(item.id)}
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
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/product-catalog">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Product Catalog</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Product Catalog</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} CATALOGS ACTIVE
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
                placeholder="Search catalog code or name..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              />
            </div>

            <Link to="/config/product-catalog/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Catalog
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={filteredCatalogs}
            actions={actions}
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={typeFilter === 'All' ? totalRecords : filteredCatalogs.length}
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
        onConfirm={() => catalogToDelete && handleDelete(catalogToDelete)}
        onClose={() => setDeleteConfirmOpen(false)}
      />
    </motion.div>
  );
}
