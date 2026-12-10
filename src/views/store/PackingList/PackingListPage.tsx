import { useState, useMemo, useEffect } from 'react';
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
  Printer,
  Clock,
  CheckCircle2,
  Briefcase,
  Ban
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { StorePackingListFilterPopover, StorePackingListFilters } from './StorePackingListFilterPopover';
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
import { storePackingListService } from '@/services/store/storeServices';
import { useStorePackingListStore } from '@/store/useStorePackingListStore';
import { cn } from '@/lib/utils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { handleDeleteResponseToast, resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { format } from 'date-fns';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function StorePackingListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    packingLists,
    loading,
    page,
    totalRecords,
    filters,
    setFilters,
    resetFilters,
    setPage,
    fetchPackingLists,
    deletePackingList
  } = useStorePackingListStore();

  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');

  useEffect(() => {
    const handler = setTimeout(() => {
      setFilters({ ...filters, searchQuery: searchTerm });
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('packing-list', {
    business_type: 'store',
    from_date: filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : undefined,
    to_date: filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : undefined,
  });

  useEffect(() => {
    fetchPackingLists();
  }, [page, filters]);

  const handleSearchSubmit = () => {
    setFilters({ ...filters, searchQuery: searchTerm });
  };

  const handleApplyFilter = (appliedFilters: StorePackingListFilters) => {
    setFilters(appliedFilters, true);
    setPage(1);
  };

  const handleResetFilter = () => {
    resetFilters();
    setSearchTerm('');
    setPage(1);
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [packingListToDelete, setPackingListToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [packingListToCancel, setPackingListToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!packingListToCancel) return;
    try {
      setIsCancelling(true);
      const targetId =
        packingListToCancel.rawItem?.id ||
        packingListToCancel.packingListId ||
        (typeof packingListToCancel.id === 'string' && packingListToCancel.id.includes('-')
          ? packingListToCancel.id.split('-')[0]
          : packingListToCancel.id) ||
        packingListToCancel.pl_id;
      const pkId = Number(targetId) || targetId;

      await storePackingListService.patch(pkId, { approvalstatus: 'CANCELLED' });
      toast.success('Packing list cancelled successfully');
      setCancelModalOpen(false);
      setPackingListToCancel(null);
      await fetchPackingLists();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel packing list');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!packingListToDelete) return;
    try {
      setIsDeleting(true);
      const targetId =
        packingListToDelete.rawItem?.id ||
        packingListToDelete.packingListId ||
        (typeof packingListToDelete.id === 'string' && packingListToDelete.id.includes('-')
          ? packingListToDelete.id.split('-')[0]
          : packingListToDelete.id) ||
        packingListToDelete.pl_id;
      const pkId = Number(targetId) || targetId;

      const res = await deletePackingList(pkId);
      handleDeleteResponseToast(res, 'Packing list deleted successfully');
      setDeleteModalOpen(false);
      setPackingListToDelete(null);
    } catch (error) {
      toast.error('Failed to delete packing list');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await storePackingListService.export(searchTerm);
      toast.success('Packing lists exported successfully');
    } catch (error) {
      toast.error('Failed to export packing lists');
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (_item: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold">
          {(page - 1) * 10 + index + 1}
        </span>
      )
    },
    {
      key: 'code',
      header: 'Code',
      width: 150,
      render: (item: any) => {
        const id = item.id || item.packingListId || item.pl_id;
        const code = item.pl_code || item.plCode || (id ? `SPL-${id}` : 'N/A');
        return (
          <span
            className="text-xs font-bold tracking-tight hover:underline cursor-pointer font-mono"
            style={{ color: primaryColor }}
            onClick={() => navigate(`/store/packing-list/overview/${id}`)}
          >
            {code}
          </span>
        );
      }
    },
    {
      key: 'customer',
      header: 'Customer',
      width: 180,
      render: (item: any) => {
        const cust = item.pl_customer_name || item.pl_customer_id || item.customerName || item.customer;
        let customerName = 'N/A';
        if (typeof cust === 'object' && cust !== null) {
          customerName = cust.com_displayname || cust.com_name || cust.com_code || cust.id || 'N/A';
        } else if (cust) {
          customerName = String(cust);
        }
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {customerName}
          </span>
        );
      }
    },
    {
      key: 'shipment',
      header: 'Shipment',
      width: 150,
      render: (item: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase font-mono">
          {item.pl_shipment_code?.trim() || item.shipmentCode?.trim() || 'N/A'}
        </span>
      )
    },
    {
      key: 'orderNo',
      header: 'Order No',
      width: 130,
      render: (item: any) => {
        const ord = item.pl_order_no || item.orderNo;
        const orderText = typeof ord === 'object' && ord !== null ? ord.so_code || ord.order_code || ord.id : ord;
        return (
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono">
            {orderText || 'N/A'}
          </span>
        );
      }
    },
    {
      key: 'date',
      header: 'Date',
      width: 130,
      render: (item: any) => {
        const rawDate = item.pl_date || item.plDate || item.created_date;
        let formatted = 'N/A';
        if (rawDate) {
          try {
            const d = new Date(rawDate);
            if (!isNaN(d.getTime())) {
              formatted = format(d, 'MMM dd, yyyy');
            } else {
              formatted = String(rawDate);
            }
          } catch {
            formatted = String(rawDate);
          }
        }
        return (
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {formatted}
          </span>
        );
      }
    },
    {
      key: 'remarks',
      header: 'Remarks',
      width: 220,
      render: (item: any) => (
        <span
          className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-xs truncate block"
          title={item.pl_remarks || item.remarks || ''}
        >
          {item.pl_remarks || item.remarks || 'N/A'}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      className: 'text-center',
      render: (item: any) => {
        const rawData = item.rawItem || item.raw || item;
        const status = resolveApprovalStatus(rawData);
        const key = status.toLowerCase();

        return (
          <Badge
            variant="outline"
            className={cn(
              "px-2.5 py-0.5 text-[10px] font-semibold border rounded-full capitalize whitespace-nowrap",
              approvalStatusBadgeStyles[key] || approvalStatusBadgeStyles['auto approved'] || 'bg-slate-100 text-slate-700 border-slate-200'
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor, page]);

  const actions = (pl: any) => {
    const rawData = pl.rawItem || pl.raw || pl;
    const { isEditAllowed, canCancel, isCancelled, isRejected, isPending, isApproved } = getStoreApprovalFlowState(rawData);
    const plId = pl.packingListId || (typeof pl.id === 'string' && pl.id.includes('-') ? pl.id.split('-')[0] : pl.id);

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
              <DropdownMenuLabel className="dark:text-slate-200">Packing List Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                onClick={() => navigate(`/store/packing-list/overview/${plId}`)}
              >
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>

              <DropdownMenuItem 
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 font-medium",
                  !isEditAllowed
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none"
                    : "cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                )} 
                onClick={(e) => {
                  if (!isEditAllowed) {
                    e.preventDefault();
                    if (isPending) {
                      toast.error("Editing is restricted while packing list is pending approval. Please cancel the packing list to make edits.");
                    } else if (isApproved) {
                      toast.error("Packing list is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/packing-list/edit/${plId}`);
                }}
              >
                <Edit className="h-4 w-4 text-emerald-650" /> Edit Details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setPackingListToCancel(pl);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel Packing List
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                  onClick={() => navigate(`/store/packing-list/print/${plId}`)}
                >
                  <Printer className="h-4 w-4 text-amber-600" /> Print Packing List
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>

            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setPackingListToDelete(pl);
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
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} className="flex items-center gap-1 font-bold">Indra</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} className="font-bold">Store</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-bold">Packing list</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Packing List Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} PACKING LISTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <StorePackingListFilterPopover
                onApply={handleApplyFilter}
                onReset={handleResetFilter}
                initialFilters={filters}
                primaryColor={primaryColor}
              />
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export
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
                placeholder="Search by code or customer..."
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
                onClick={() => navigate('/store/packing-list/create')}
              >
                <Plus className="h-4 w-4" /> Create Packing List
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={packingLists}
            actions={actions}
            page={page}
            pageSize={10}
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
          setPackingListToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Packing List"
        description="Are you sure you want to delete this packing list? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setPackingListToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        moduleName="Packing List"
        code={packingListToCancel?.pl_code || packingListToCancel?.plCode || (packingListToCancel?.id ? `#${packingListToCancel.id}` : '')}
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
