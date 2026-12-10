import React, { useState } from 'react';
import { format } from 'date-fns';
import {
  Plus,
  Search,
  Download,
  Eye,
  Edit,
  Trash2,
  MoreHorizontal,
  Package,
  FileText,
  Truck,
  Calendar,
  Printer
} from 'lucide-react';
import { PackingListFilterPopover, PackingListFilters } from './PackingListFilterPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { motion } from 'motion/react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tradingPackingListService } from '@/services/trading/tradingPackingListService';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles, handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { Ban } from 'lucide-react';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';




export default function PackingListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [filters, setFilters] = useState<PackingListFilters>({});
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [itemToCancel, setItemToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | number | null>(null);

  const queryClient = useQueryClient();

  const { data: queryData, isLoading: loading } = useQuery({
    queryKey: ['packingLists', currentPage, searchTerm, filters],
    queryFn: () => tradingPackingListService.getPackingLists(currentPage, searchTerm, filters),
  });

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('packing-list', {
    business_type: 'trading',
    from_date: filters.from || filters.startDate,
    to_date: filters.to || filters.endDate,
  });

  const data = queryData?.data || [];
  const totalRecords = queryData?.total || 0;

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => tradingPackingListService.deletePackingList(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Packing list deleted successfully');
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['packingLists'] });
    },
    onError: (error) => {
      console.error('Failed to delete', error);
      toast.error('Failed to delete packing list');
      setDeleteConfirmOpen(false);
      setItemToDelete(null);
    }
  });

  const handleDelete = (id: string | number) => {
    setItemToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      deleteMutation.mutate(itemToDelete);
    }
  };

  const exportMutation = useMutation({
    mutationFn: () => tradingPackingListService.exportPackingLists(searchTerm, filters),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `packing_lists_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Packing lists exported successfully');
    },
    onError: (error) => {
      console.error('Failed to export:', error);
      toast.error('Failed to export packing lists');
    }
  });

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (item: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold ">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      )
    },
    {
      key: 'code',
      header: 'Code',
      width: 150,
      render: (item: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer "
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/packing-list/overview/${item.id}`)}
        >
          {item.pl_code || 'N/A'}
        </span>
      )
    },
    {
      key: 'customer',
      header: 'Customer',
      width: 150,
      render: (item: any) => {
        const cust = item.pl_customer_name || item.pl_customer_id;
        let customerName = 'N/A';
        if (typeof cust === 'object' && cust !== null) {
          customerName = cust.com_displayname || cust.com_name || cust.com_code || cust.id || 'N/A';
        } else if (cust) {
          customerName = cust;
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
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">
          {item.pl_shipment_code?.trim() || 'N/A'}
        </span>
      )
    },
    {
      key: 'orderNo',
      header: 'Order No',
      width: 100,
      render: (item: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {typeof item.pl_order_no === 'object' && item.pl_order_no !== null ? item.pl_order_no.so_code || item.pl_order_no.id : item.pl_order_no || 'N/A'}
        </span>
      )
    },
    {
      key: 'date',
      header: 'Date',
      width: 150,
      render: (item: any) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 ">
          {item.pl_date ? format(new Date(item.pl_date), 'MMM dd, yyyy') : 'N/A'}
        </span>
      )
    },
    {
      key: 'remarks',
      header: 'Remarks',
      width: 250,
      render: (item: any) => (
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-xs truncate block">
          {item.pl_remarks || 'N/A'}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      className: 'text-center',
      render: (item: any) => {
        const status = resolveTradingApprovalStatus(item);
        const key = status.toLowerCase();
        return (
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] px-2.5 py-0.5 rounded-full font-semibold border",
              tradingApprovalBadgeStyles[key] || tradingApprovalBadgeStyles['auto approved']
            )}
          >
            {status}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor, currentPage, pageSize]);

  const actions = (item: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(item);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 text-left dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Packing list actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => handleAction('View', item.id)}>
                <Eye className="h-4 w-4" /> View details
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
                  handleAction('Edit', item.id);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Packing list is pending approval. Cancel the packing list to make edits."
                      : "Packing list is approved. Editing is disabled."
                    : "Edit details"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setItemToCancel(item);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel packing list
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => handleAction('Print', item.id)}>
                  <Printer className="h-4 w-4 text-amber-600" /> Print Packing List
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => handleAction('Delete', item.id)}
              >
                <Trash2 className="h-4 w-4" /> Delete record
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const handlePrint = () => window.print();

  const handleExport = () => {
    exportMutation.mutate();
  };

  const handleAction = async (type: string, id: string) => {
    console.log(`${type} action on ID: ${id}`);
    if (type === 'Edit') {
      navigate(`/trading/packing-list/edit/${id}`);
    } else if (type === 'View') {
      navigate(`/trading/packing-list/overview/${id}`);
    } else if (type === 'Print') {
      navigate(`/trading/packing-list/print/${id}`);
    } else if (type === 'Delete') {
      handleDelete(id);
    }
  };

  const hasActiveFilter = Boolean(
    searchTerm ||
    Object.keys(filters).some(k => k !== 'paginate' && (filters as any)[k] !== undefined && (filters as any)[k] !== '')
  );
  const hasDataOrFilter = Boolean(totalRecords > 0 || data.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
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
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} className="font-bold">Trading</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-bold">Packing list</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Packing List Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} PACKING LISTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <PackingListFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="mb-2" />

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col mb-2">
        {/* Upper table toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-2 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                <Input
                  placeholder="Search by code or customer..."
                  className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (typeof setCurrentPage !== 'undefined') setCurrentPage(1);
                  }}
                />
              </div>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/packing-list/create')}
            >
              <Plus className="h-4 w-4" /> Create Packing List
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={data}
            actions={actions}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={loading}
            showRowsPerPage={false}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={deleteConfirmOpen}
        onConfirm={confirmDelete}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setItemToDelete(null);
        }}
        isDeleting={deleteMutation.isPending}
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Packing List"
        code={itemToCancel?.pl_code || itemToCancel?.code || (itemToCancel?.id ? `#${itemToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!itemToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingPackingListService.updatePackingList(itemToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Packing list cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['packingLists'] });
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel packing list");
          } finally {
            setIsCancelling(false);
            setItemToCancel(null);
          }
        }}
      />
    </motion.div>
  );
}
