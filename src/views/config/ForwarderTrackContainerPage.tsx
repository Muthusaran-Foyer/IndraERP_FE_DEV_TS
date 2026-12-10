import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink,
} from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import {
  Pencil,
  Trash2,
  Plus,
  Search,
  Download,
  MoreVertical,
  ExternalLink,
  Ship,
  CheckCircle2,
  XCircle,
  Filter,
  RotateCcw,
  Copy,
  Eye,
} from 'lucide-react';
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
import { forwarderTrackContainerService } from '@/services/config/forwarderTrackContainerService';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ForwarderTrackContainer } from '@/types/forwarderTrackContainer';

export default function ForwarderTrackContainerPage() {
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Pagination state
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Deletion state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | number | null>(null);

  // Check if advanced filter is active
  const hasActiveFilters = Boolean(
    statusFilter !== 'all' || fromDate.trim() !== '' || toDate.trim() !== ''
  );

  // Fetch KPI statistics
  const { data: kpis, isLoading: kpiLoading } = useQuery({
    queryKey: ['forwarderKPIs'],
    queryFn: () => forwarderTrackContainerService.getKPIs(true),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // Fetch Forwarders data with filter/search support
  const { data, isLoading: loading, isFetching } = useQuery({
    queryKey: [
      'forwarderTrackContainers',
      currentPage,
      searchQuery,
      statusFilter,
      fromDate,
      toDate,
    ],
    queryFn: async () => {
      if (hasActiveFilters) {
        return await forwarderTrackContainerService.filterForwarders({
          page: currentPage,
          search: searchQuery,
          status: statusFilter,
          from: fromDate || undefined,
          to: toDate || undefined,
        }, true);
      }
      return await forwarderTrackContainerService.getForwarders(currentPage, searchQuery, true);
    },
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const forwarders = data?.results || [];
  const totalRecords = data?.count || 0;

  // Helper for creator name
  const getCreatedByName = (item: ForwarderTrackContainer) => {
    if (!item?.created_by) return '-';
    if (typeof item.created_by === 'object') {
      return (
        item.created_by.display_name ||
        item.created_by.username ||
        item.created_by.first_name ||
        String(item.created_by.id || '-')
      );
    }
    return String(item.created_by);
  };

  // Export handlers
  const handleExportExcel = async () => {
    try {
      toast.info('Preparing Excel export...');
      await forwarderTrackContainerService.exportExcel({
        search: searchQuery || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      toast.success('Excel export downloaded successfully');
    } catch {
      handleExportCSV();
    }
  };

  const handleExportCSV = () => {
    const headers = ['Code', 'Forwarder Name', 'Tracking URL', 'Status', 'Created Date', 'Created By'];
    const csvContent = [
      headers.join(','),
      ...forwarders.map((f: ForwarderTrackContainer) => {
        const creator = getCreatedByName(f);
        const createdDate = f.created_date ? new Date(f.created_date).toLocaleDateString() : '-';
        return [
          `"${f.forwarder_code || ''}"`,
          `"${f.forwarder_name || ''}"`,
          `"${f.tracking_url || ''}"`,
          `"${f.status ? 'Active' : 'Inactive'}"`,
          `"${createdDate}"`,
          `"${creator}"`,
        ].join(',');
      }),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forwarders_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('CSV exported successfully');
  };

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => forwarderTrackContainerService.deleteForwarder(id),
    onSuccess: async () => {
      toast.success('Forwarder deleted successfully');
      await queryClient.invalidateQueries({ queryKey: ['forwarderTrackContainers'] });
      await queryClient.invalidateQueries({ queryKey: ['forwarderKPIs'] });
      await queryClient.refetchQueries({ queryKey: ['forwarderTrackContainers'] });
      await queryClient.refetchQueries({ queryKey: ['forwarderKPIs'] });
      if (forwarders.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error: any) => {
      console.error('Delete error:', error);
      toast.error(error?.data?.Error || error?.message || 'Failed to delete forwarder');
    },
    onSettled: () => {
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
    },
  });

  const handleDelete = (id: string | number) => {
    setItemToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (!itemToDelete) return;
    deleteMutation.mutate(itemToDelete);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Tracking URL copied to clipboard');
  };

  // Table Columns Definition
  const columns: ColumnConfig<ForwarderTrackContainer>[] = useMemo(
    () => [
      {
        key: 'forwarder_code',
        header: 'Code',
        width: 140,
        render: (item: ForwarderTrackContainer) => (
          <Link
            to={`/config/forwarder-track-container/overview/${item.id}`}
            className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
            style={{ color: primaryColor }}
          >
            {item.forwarder_code || `FWD-${item.id}`}
          </Link>
        ),
      },
      {
        key: 'forwarder_name',
        header: 'Forwarder / Carrier Name',
        width: 280,
        render: (item: ForwarderTrackContainer) => (
          <div className="flex flex-col min-w-0">
            <span className="text-sm text-slate-900 dark:text-white font-bold tracking-tight break-words">
              {item.forwarder_name}
            </span>
            {item.description && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 break-words italic line-clamp-1 mt-0.5">
                {item.description}
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'tracking_url',
        header: 'Tracking URL',
        width: 320,
        render: (item: ForwarderTrackContainer) => {
          if (!item.tracking_url) {
            return <span className="text-xs text-slate-400 italic">No URL provided</span>;
          }
          return (
            <div className="flex items-center gap-1.5 max-w-full">
              <a
                href={item.tracking_url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline truncate max-w-[260px] inline-flex items-center gap-1 font-mono"
                title={item.tracking_url}
              >
                <span className="truncate">{item.tracking_url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl(item.tracking_url!)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded transition-colors"
                title="Copy tracking URL"
              >
                <Copy className="h-3 w-3" />
              </button>
            </div>
          );
        },
      },
      {
        key: 'status',
        header: 'Status',
        width: 120,
        render: (item: ForwarderTrackContainer) => {
          const isActive = item.status !== false;
          return (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase ${isActive
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
              />
              {isActive ? 'Active' : 'Inactive'}
            </span>
          );
        },
      },
      {
        key: 'created_date',
        header: 'Created Date',
        width: 150,
        render: (item: ForwarderTrackContainer) => {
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
        },
      },
      {
        key: 'created_by',
        header: 'Created By',
        width: 160,
        render: (item: ForwarderTrackContainer) => (
          <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
            {getCreatedByName(item)}
          </span>
        ),
      },
    ],
    [primaryColor]
  );

  const actions = (item: ForwarderTrackContainer) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            />
          }
        >
          <MoreVertical className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-44 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl"
        >
          <DropdownMenuItem
            render={<Link to={`/config/forwarder-track-container/overview/${item.id}`} />}
            className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-blue-500" />
              View Details
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            render={<Link to={`/config/forwarder-track-container/edit/${item.id}`} />}
            className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <div className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-emerald-500" />
              Edit Forwarder
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => handleDelete(item.id)}
            className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Forwarder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-4 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/sales-org">Config</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">
            Forwarder Tracker Container
          </BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Ship className="h-5 w-5 text-indigo-500" />
              Forwarder Tracker Container
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Manage container tracking carriers, URLs, and status configurations for shipments.
            </p>
          </div>

          <div className="flex items-center gap-3 self-end lg:self-center">
            <button
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors uppercase tracking-wider cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Export Excel
            </button>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-3 py-2 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-colors uppercase tracking-wider cursor-pointer"
            >
              CSV
            </button>
            <Link
              to="/config/forwarder-track-container/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create Forwarder
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Forwarders */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Carriers
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {kpiLoading ? '...' : kpis?.total_forwarders ?? totalRecords}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Configured tracker profiles</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Ship className="h-6 w-6" />
          </div>
        </div>

        {/* Active Forwarders */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active Carriers
            </p>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {kpiLoading ? '...' : kpis?.active_forwarders ?? 0}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Enabled for live tracking</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6" />
          </div>
        </div>

        {/* Inactive Forwarders */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Inactive Carriers
            </p>
            <h3 className="text-2xl font-black text-slate-500 dark:text-slate-400 mt-1">
              {kpiLoading ? '...' : kpis?.inactive_forwarders ?? 0}
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Archived or paused</p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center">
            <XCircle className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 lg:p-6 shadow-sm space-y-4">
        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            <span>Total records: {totalRecords}</span>
            {isFetching && !loading && (
              <span className="text-xs text-indigo-500 animate-pulse font-normal">
                Updating...
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[160px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search code, name, URL..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Toggle Filter Panel */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowFilters(!showFilters)}
              className={`h-9 px-3 gap-1.5 text-xs font-semibold rounded-lg ${hasActiveFilters
                  ? 'border-indigo-500 text-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20'
                  : ''
                }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Filters
              {hasActiveFilters && (
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
              )}
            </Button>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-2 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                title="Reset filters"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Created From
              </label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Created To
              </label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 text-xs bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        )}

        {/* Reusable Data Table */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={forwarders}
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

      {/* Confirmation Delete Modal */}
      <ConfirmationDeleteBox
        isOpen={deleteConfirmOpen}
        onConfirm={confirmDelete}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setItemToDelete(null);
        }}
      />
    </motion.div>
  );
}
