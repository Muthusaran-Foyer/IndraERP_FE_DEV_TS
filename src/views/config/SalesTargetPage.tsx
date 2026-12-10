import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Trash2, Plus, Search, Download, TrendingUp, MoreVertical, Loader2 } from 'lucide-react';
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
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { salesTargetService } from '@/services/config/salesTargetService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount || 0);

export default function SalesTargetPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [fyFilter, setFyFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const { primaryColor } = useStore();
  const [targetToDelete, setTargetToDelete] = useState<string | null>(null);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['salesTargets', currentPage, searchQuery],
    queryFn: () => salesTargetService.getSalesTargets(currentPage, searchQuery)
  });

  const targets = data?.results || [];
  const totalRecords = data?.count || 0;

  const fyOptions: string[] = ['All', ...Array.from(new Set<string>(targets.map((t: any) => (t.financial_year || t.fy) as string).filter(Boolean) as string[]))];

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting sales targets to CSV...');
    try {
      const blob = await salesTargetService.exportSalesTargets({
        search: searchQuery.trim() || undefined,
        financial_year: fyFilter !== 'All' ? fyFilter : undefined
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sales_targets_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Sales targets exported successfully', { id: toastId });
    } catch (err: any) {
      console.warn('Backend sales target export failed, using client fallback:', err);
      const headers = ['Target ID', 'Group Target ID', 'Org ID', 'Emp ID', 'Product Group', 'Financial Year', 'Target (₹)', 'Achieved (₹)', 'Attainment'];
      const csvContent = [
        headers.join(','),
        ...targets.map((t: any) => {
          const targetVal = t.sales_target || t.target_amount || t.target || 0;
          const achievedVal = t.achieved_amount || t.achieved || 0;
          const pct = targetVal > 0 ? Math.round((achievedVal / targetVal) * 100) : 0;
          return [`"${t.id}"`, `"${t.group_target_id || ''}"`, `"${t.org_id || t.org || ''}"`, `"${t.st_emp_id || ''}"`, `"${t.st_product_group_name || ''}"`, `"${t.financial_year || t.fy}"`, targetVal, achievedVal, `"${pct}%"`].join(',');
        })
      ].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sales_targets_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Sales targets exported successfully', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };


  const deleteMutation = useMutation({
    mutationFn: (id: string) => salesTargetService.deleteSalesTarget(id),
    onSuccess: () => {
      toast.success('Target deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['salesTargets'] });
      if (targets.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error) => {
      console.error("Failed to delete target:", error);
      toast.error('Failed to delete target');
    },
    onSettled: () => {
      setTargetToDelete(null);
    }
  });

  const handleDelete = (id: string) => { setTargetToDelete(id); };

  const executeDelete = () => {
    if (!targetToDelete) return;
    deleteMutation.mutate(targetToDelete);
  };

  const filtered = targets.filter(t => {
    const fy = t.financial_year || t.fy;
    const matchFY = fyFilter === 'All' || fy === fyFilter;
    return matchFY;
  });

  // Since backend handles search, we only apply local FY filter here if backend doesn't support it natively.
  const paginatedTargets = filtered;

  const totalTarget = filtered.reduce((s, t) => s + (Number(t.sales_target) || Number(t.target_amount) || Number(t.target) || 0), 0);
  const totalAchieved = filtered.reduce((s, t) => s + (Number(t.achieved_amount) || Number(t.achieved) || 0), 0);
  const overallPct = totalTarget > 0 ? Math.round((totalAchieved / totalTarget) * 100) : 0;

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'id',
      header: 'Target ID',
      className: "w-20",
      render: (item: any) => {
        const itemId = item.id || item.salestarget_code || item.salestarget_id;
        return (
          <Link
            to={`/config/sales-target/overview/${itemId}`}
            className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
            style={{ color: primaryColor }}
          >
            {item.id || item.salestarget_code}
          </Link>
        );
      }
    },
    {
      key: 'group_target_id',
      header: 'Group Target ID',
      className: "w-32",
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{item.group_target_id || '-'}</span>
    },
    {
      key: 'org_id',
      header: 'Org ID',
      className: "w-20",
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{item.org_id || item.org || '-'}</span>
    },
    {
      key: 'st_emp_id',
      header: 'Emp ID',
      className: "w-24",
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{item.st_emp_id || '-'}</span>
    },
    {
      key: 'st_product_group_name',
      header: 'Product Group',
      className: "w-40",
      render: (item: any) => <span className="text-sm text-slate-900 dark:text-white font-bold uppercase tracking-tight">{item.st_product_group_name || '-'}</span>
    },
    {
      key: 'fy',
      header: 'Financial Year',
      className: "w-28",
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{item.financial_year || item.fy || '-'}</span>
    },
    {
      key: 'target',
      header: 'Target (₹)',
      className: "text-right",
      render: (item: any) => <span className="text-xs text-slate-900 dark:text-white font-bold font-mono">{formatCurrency(item.sales_target || item.target_amount || item.target || 0)}</span>
    },
    {
      key: 'achieved',
      header: 'Achieved (₹)',
      className: "text-right",
      render: (item: any) => <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold font-mono">{formatCurrency(item.achieved_amount || item.achieved || 0)}</span>
    },
    {
      key: 'attainment',
      header: 'Attainment',
      className: "w-full",
      render: (item: any) => {
        const targetVal = item.sales_target || item.target_amount || item.target || 0;
        const achievedVal = item.achieved_amount || item.achieved || 0;
        const pct = targetVal > 0 ? Math.round((achievedVal / targetVal) * 100) : 0;
        const barColor = pct >= 100 ? '#22c55e' : pct >= 70 ? '#f59e0b' : '#ef4444';
        return (
          <div className="space-y-1 w-full min-w-[100px]">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold" style={{ color: barColor }}>{pct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }} />
            </div>
          </div>
        );
      }
    }
  ], []);

  const actions = (item: any) => {
    const itemId = item.id || item.salestarget_code || item.salestarget_id;
    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
            <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
              <Link to={`/config/sales-target/edit/${itemId}`} className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-green-500" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleDelete(itemId)}
              className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-3 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/sales-target">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Sales Target</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Sales Target</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} TARGETS · OVERALL {overallPct}% ACHIEVED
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

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Target', value: formatCurrency(totalTarget), color: 'text-slate-900 dark:text-white' },
          { label: 'Total Achieved', value: formatCurrency(totalAchieved), color: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Overall Attainment', value: `${overallPct}%`, color: overallPct >= 100 ? 'text-emerald-600 dark:text-emerald-400' : overallPct >= 70 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400' },
        ].map(stat => (
          <div key={stat.label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex items-center gap-4">
            <div className="flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{stat.label}</p>
              <p className={cn("text-2xl font-extrabold mt-1", stat.color)}>{stat.value}</p>
            </div>
            <TrendingUp className="h-8 w-8 opacity-20" />
          </div>
        ))}
      </div>

      {/* Main Grid Container */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Type Filter */}
            <Select value={fyFilter} onValueChange={(val) => {
              setFyFilter(val ?? "");
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-full sm:w-[160px] h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs font-medium">
                <SelectValue placeholder="All Financial Years" />
              </SelectTrigger>
              <SelectContent>
                {fyOptions.map(fy => (
                  <SelectItem key={fy} value={fy}>
                    {fy === 'All' ? 'All Financial Years' : `FY ${fy}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by ID or organization..."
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
              to="/config/sales-target/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Target
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedTargets}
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
        isOpen={!!targetToDelete}
        onClose={() => setTargetToDelete(null)}
        onConfirm={executeDelete}
        isDeleting={deleteMutation.isPending || (deleteMutation as any).isLoading}
      />
    </motion.div>
  );
}
