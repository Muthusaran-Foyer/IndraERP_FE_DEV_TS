import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  FileText,
  Briefcase,
  Clock,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { format } from 'date-fns';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { storeItemTransferService } from '@/services/store/storeServices';
import { useItemTransferStore } from '@/store/useItemTransferStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function ItemTransferPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    transfers,
    loading,
    page,
    setPage,
    totalRecords,
    filters,
    setFilters,
    fetchTransfers,
    deleteTransfer
  } = useItemTransferStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  // Debounce search input by 500ms to decouple typing from network API queries
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== (filters.searchQuery || '')) {
        setFilters({ searchQuery: searchTerm });
        setPage(1);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm, filters.searchQuery, setFilters, setPage]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [transferToDelete, setTransferToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [transferToCancel, setTransferToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!transferToCancel) return;
    try {
      setIsCancelling(true);
      await storeItemTransferService.patch(transferToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Transfer record cancelled successfully');
      setCancelModalOpen(false);
      setTransferToCancel(null);
      await fetchTransfers();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel transfer record');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!transferToDelete) return;
    try {
      setIsDeleting(true);
      await deleteTransfer(transferToDelete.id);
      toast.success('Transfer record deleted successfully');
      setDeleteModalOpen(false);
      setTransferToDelete(null);
    } catch (error) {
      toast.error('Failed to delete transfer record');
    } finally {
      setIsDeleting(false);
    }
  };

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('store-transfer', {
    business_type: 'store',
    from_date: filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : undefined,
    to_date: filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : undefined,
  });

  const itemsPerPage = 10;

  // Store options from /api/configapp/tblstoremaster/dropdown/
  const { data: storeDropdownRes } = useQuery({
    queryKey: ['storeMasterDropdownFilter'],
    queryFn: async () => {
      const res: any = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
      return res?.data || res || [];
    }
  });

  const storeOptions = useMemo(() => {
    const list = Array.isArray(storeDropdownRes) ? storeDropdownRes : (storeDropdownRes?.results || storeDropdownRes?.data || []);
    return list.map((s: any) => {
      const name = s.sm_name || s.name || s.store_name || (s.id ? `Store #${s.id}` : 'Store');
      const code = s.sm_code || s.code || '';
      const label = code && name && code !== name ? `${name} (${code})` : name;
      return {
        label,
        value: String(s.id)
      };
    });
  }, [storeDropdownRes]);

  // Users options from /api/agencyapp/dropdown/users/
  const { data: usersDropdownRes } = useQuery({
    queryKey: ['usersDropdownFilter'],
    queryFn: async () => {
      const res: any = await apiClient.get('/api/agencyapp/dropdown/users/');
      return res?.data || res || [];
    }
  });

  const userOptions = useMemo(() => {
    const list = Array.isArray(usersDropdownRes) ? usersDropdownRes : (usersDropdownRes?.results || usersDropdownRes?.data || []);
    return list.map((u: any) => {
      const name = u.display_name || u.sp_name || u.name || u.username || (u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : String(u.id));
      return {
        label: name,
        value: String(name || u.id)
      };
    });
  }, [usersDropdownRes]);

  const filterHeaders = useMemo(() => [
    {
      key: 'transferCode',
      label: 'Transfer Code',
      type: 'text' as const
    },
    {
      key: 'transferDate',
      label: 'Transfer Date',
      type: 'date' as const
    },
    {
      key: 'fromStore',
      label: 'From Store',
      type: 'select' as const,
      options: storeOptions
    },
    {
      key: 'toStore',
      label: 'To Store',
      type: 'select' as const,
      options: storeOptions
    },
    {
      key: 'receivedBy',
      label: 'Received By',
      type: 'select' as const,
      options: userOptions
    }
  ], [storeOptions, userOptions]);

  useEffect(() => {
    fetchTransfers();
  }, [fetchTransfers, page, filters]);

  const handleExport = async () => {
    try {
      await storeItemTransferService.export(searchTerm);
      toast.success('Item transfers exported successfully');
    } catch (err) {
      toast.error('Failed to export item transfers');
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'transferDate',
      header: 'Transfer Date',
      render: (t: any) => (
        <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-300">
          {new Date(t.transferDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')}
        </span>
      )
    },
    {
      key: 'transferCode',
      header: 'Code',
      render: (t: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/transfer/overview/${t.id}`)}
        >
          {t.transferCode}
        </span>
      )
    },
    {
      key: 'fromStore',
      header: 'From Store',
      render: (t: any) => <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{t.fromStore}</span>
    },
    {
      key: 'toStore',
      header: 'To Store',
      render: (t: any) => <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{t.toStore}</span>
    },
    {
      key: 'receivedBy',
      header: 'Received By',
      render: (t: any) => <span className="text-xs text-slate-600 font-semibold dark:text-slate-300">{t.receivedBy}</span>
    },
    {
      key: 'approvalstatus',
      header: 'Approval Status',
      align: 'center',
      render: (t: any) => {
        const status = resolveApprovalStatus(t.raw || t);
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-3 py-0.5 rounded-full font-semibold",
              approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor]);

  const actions = (t: any) => {
    const rawData = t.raw || t;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">Transfer Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/transfer/overview/${t.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem 
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
                onClick={() => navigate(`/store/transfer/edit/${t.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit Transfer
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setTransferToCancel(t);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel Item Transfer
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setTransferToDelete(t);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Record
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6"
    >
      {/* Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Transfer</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Item Transfer Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} RECORDS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                includeApprovalStatus={true}
                onApply={(res: FilterResult) => {
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  const selectedField = res.selectedField;
                  const isFromStore = selectedField === 'fromStore';
                  const isToStore = selectedField === 'toStore';
                  const isReceivedBy = selectedField === 'receivedBy';
                  const isCode = selectedField === 'transferCode';

                  setFilters({
                    searchQuery: (!isFromStore && !isToStore && !isReceivedBy && !isCode && res.searchValue) ? res.searchValue : '',
                    dateFrom: res.dateFrom ? new Date(res.dateFrom) : undefined,
                    dateTo: res.dateTo ? new Date(res.dateTo) : undefined,
                    itCode: isCode ? (res.searchValue || '') : undefined,
                    fromStore: isFromStore ? (res.searchValue || '') : undefined,
                    toStore: isToStore ? (res.searchValue || '') : undefined,
                    receivedBy: isReceivedBy ? (res.searchValue || '') : undefined,
                    approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                  });
                  if (res.searchValue && !isFromStore && !isToStore && !isReceivedBy) {
                    setSearchTerm(res.searchValue);
                  }
                }}
                onReset={() => {
                  setFilters({
                    searchQuery: '',
                    dateFrom: undefined,
                    dateTo: undefined,
                    itCode: undefined,
                    fromStore: undefined,
                    toStore: undefined,
                    receivedBy: undefined,
                    approvalstatus: undefined
                  });
                  setSearchTerm('');
                }}
                primaryColor={primaryColor}
              />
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

      {/* KPI Cards */}
      <div className="mt-6 mb-6">
        <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} />
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code, stores..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/transfer/create')}
              >
                <Plus className="h-4 w-4" /> Create Transfer
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={transfers}
            actions={actions}
            page={page}
            pageSize={itemsPerPage}
            totalRecords={totalRecords}
            onChangePage={setPage}
            loading={loading}
            showRowsPerPage={false}
          />
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setTransferToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Item Transfer"
        description="Are you sure you want to delete this item transfer? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setTransferToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Item Transfer"
        description="Are you sure you want to cancel this item transfer? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
