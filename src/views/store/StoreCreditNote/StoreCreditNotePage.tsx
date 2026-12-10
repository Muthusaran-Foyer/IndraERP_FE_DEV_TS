import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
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
import { Button } from '@/components/ui/button';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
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
import { useStoreCreditNoteStore } from '@/store/useStoreCreditNoteStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { storeCreditNoteService } from '@/services/store/storeServices';
import { format } from 'date-fns';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function StoreCreditNotePage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { notes, loading, page, pageSize, setPage, setPageSize, totalRecords, filters, setFilters, fetchNotes, deleteNote } = useStoreCreditNoteStore();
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

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('debit-note', {
    business_type: 'store',
    from_date: (filters as any).dateFrom ? format(new Date((filters as any).dateFrom), 'yyyy-MM-dd') : undefined,
    to_date: (filters as any).dateTo ? format(new Date((filters as any).dateTo), 'yyyy-MM-dd') : undefined,
  });

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes, page, filters]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [noteToCancel, setNoteToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!noteToCancel) return;
    try {
      setIsCancelling(true);
      await storeCreditNoteService.patch(noteToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Debit note cancelled successfully');
      setCancelModalOpen(false);
      setNoteToCancel(null);
      await fetchNotes();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel debit note');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!noteToDelete) return;
    try {
      setIsDeleting(true);
      await deleteNote(noteToDelete.id);
      toast.success('Debit note deleted successfully');
      setDeleteModalOpen(false);
      setNoteToDelete(null);
    } catch (error) {
      toast.error('Failed to delete debit note');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting debit notes...');
    try {
      await storeCreditNoteService.export(filters.searchQuery);
      toast.success('Debit notes exported successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export debit notes:', error);
      toast.error('Failed to export debit notes', { id: toastId });
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'scnDate',
      header: 'SCN Date',
      render: (note: any) => (
        <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-350 whitespace-nowrap">
          {note.scnDate ? new Date(note.scnDate).toLocaleDateString('en-GB').replace(/\//g, '-') : '-'}
        </span>
      )
    },
    {
      key: 'scnCode',
      header: 'SCN Code',
      render: (note: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight whitespace-nowrap"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/credit-note/overview/${note.id}`)}
        >
          {note.scnCode || '-'}
        </span>
      )
    },
    {
      key: 'storeName',
      header: 'Store Name',
      render: (note: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase whitespace-nowrap">
          {note.storeName || '-'}
        </span>
      )
    },
    {
      key: 'adjustment_no',
      header: 'Adjustment No',
      render: (note: any) => {
        const adjVal =
          note.adjustmentNo ||
          note.adjustment_no ||
          note.stockAdjustmentId ||
          note.rawItem?.adjustment_no ||
          note.rawItem?.stock_adjustment_id?.adjustment_no ||
          (note.rawItem?.stock_adjustment_id?.id ? `#${note.rawItem.stock_adjustment_id.id}` : '-');
        return (
          <Badge variant="outline" className="text-xs font-mono bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {adjVal || '-'}
          </Badge>
        );
      }
    },
    {
      key: 'total_items',
      header: 'Total Items',
      align: 'center',
      render: (note: any) => {
        const count = note.totalItems ?? note.total_items ?? note.rawItem?.total_items ?? '-';
        return (
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
            {count}
          </span>
        );
      }
    },
    {
      key: 'created_by',
      header: 'Created By',
      render: (note: any) => {
        let name = note.createdBy ?? note.created_by;
        if (!name || name === '-') {
          const rawCreatedBy = note.rawItem?.created_by || note.raw?.created_by;
          if (typeof rawCreatedBy === 'object' && rawCreatedBy !== null) {
            name = rawCreatedBy.username || rawCreatedBy.first_name || rawCreatedBy.name || (rawCreatedBy.id ? `User #${rawCreatedBy.id}` : '-');
          } else if (typeof rawCreatedBy === 'string' && rawCreatedBy.trim() !== '') {
            name = rawCreatedBy;
          } else if (typeof rawCreatedBy === 'number') {
            name = `User #${rawCreatedBy}`;
          }
        }
        return (
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
            {name || '-'}
          </span>
        );
      }
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (note: any) => {
        const status = resolveApprovalStatus(note.raw || note);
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

  const actions = (note: any) => {
    const rawData = note.raw || note;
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
              <DropdownMenuLabel className="dark:text-slate-200">Debit Note Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/credit-note/overview/${note.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem 
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
                onClick={() => navigate(`/store/credit-note/edit/${note.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-650" /> Edit Note
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setNoteToCancel(note);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel Debit Note
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setNoteToDelete(note);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Note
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
              <BreadcrumbPage>Store Debit Note</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Supplier Debit Note Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} DEBIT NOTES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={columns}
                onApply={(res: FilterResult) => {
                  const approvalstatus = res.approvalStatus || res.filters?.approvalstatus;
                  setFilters({
                    searchQuery: res.searchValue,
                    ...(res.dateFrom ? { dateFrom: res.dateFrom } : {}),
                    ...(res.dateTo ? { dateTo: res.dateTo } : {}),
                    approvalstatus: approvalstatus && approvalstatus !== 'all' ? approvalstatus : undefined,
                  } as any);
                }}
                onReset={() => {
                  setFilters({ searchQuery: '', approvalstatus: undefined });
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
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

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
                placeholder="Search by code or store..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearchSubmit();
                  }
                }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/credit-note/create')}
              >
                <Plus className="h-4 w-4" /> Create Debit Note
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={notes}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            onChangePage={setPage}
            onChangePageSize={setPageSize}
            showRowsPerPage={false}
            loading={loading}
          />
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setNoteToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Debit Note"
        description="Are you sure you want to delete this debit note? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setNoteToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Debit Note"
        description="Are you sure you want to cancel this debit note? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
