import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Eye, 
  Edit, 
  Trash2, 
  MoreHorizontal, 
  FileText 
} from 'lucide-react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useInspectionStore, InspectionRecord } from '@/store/useInspectionStore';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';

export function InspectionTable({ loading: propLoading }: { loading?: boolean } = {}) {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { 
    inspections, 
    isLoading: storeLoading, 
    page, 
    pageSize, 
    totalRecords, 
    setPage, 
    setPageSize, 
    deleteInspection 
  } = useInspectionStore();

  const isLoading = propLoading ?? storeLoading;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<InspectionRecord | null>(null);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const handleDeleteConfirm = async () => {
    if (!itemToDelete) return;
    try {
      await deleteInspection(itemToDelete.id);
      toast.success(`Inspection report ${itemToDelete.inspectionNo || itemToDelete.containerNo} deleted successfully.`);
      setItemToDelete(null);
      setDeleteDialogOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete inspection report.');
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === 'Draft') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800/40">
          Draft
        </Badge>
      );
    }
    if (status === 'Approved') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/40">
          Approved
        </Badge>
      );
    }
    if (status === 'Awaiting Review') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800/40">
          Awaiting Review
        </Badge>
      );
    }
    if (status === 'Rejected') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/40">
          Rejected
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        {status}
      </Badge>
    );
  };

  const renderResultBadge = (result: string) => {
    if (result === 'Pass') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/40">
          Pass
        </Badge>
      );
    }
    if (result === 'Fail') {
      return (
        <Badge variant="secondary" className="text-[10px] px-2.5 py-0.5 rounded-full font-bold tracking-wider bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/40">
          Fail
        </Badge>
      );
    }
    return <span className="text-slate-400 dark:text-slate-600 text-xs">—</span>;
  };

  const columns: ColumnConfig<InspectionRecord>[] = [
    {
      key: 'date',
      header: 'Inspection Date',
      render: (item) => (
        <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold whitespace-nowrap">
          {formatDate(item.date)}
        </span>
      ),
    },
    {
      key: 'inspectionNo',
      header: 'Inspection No.',
      render: (item) => (
        <div className="flex flex-col py-0.5">
          <span
            className="font-bold text-primary dark:text-primary text-xs hover:underline cursor-pointer transition-colors leading-tight"
            onClick={() => navigate(`/inspection/overview/${item.id}`)}
          >
            {item.inspectionNo || `INSP-${item.id}`}
          </span>
        </div>
      ),
    },
    {
      key: 'containerNo',
      header: 'Container No.',
      render: (item) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white">
          {item.containerNo}
        </span>
      ),
    },
    {
      key: 'buyer',
      header: 'Buyer',
      render: (item) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight">
          {item.buyer || '—'}
        </span>
      ),
    },
    {
      key: 'inspector',
      header: 'Inspector',
      render: (item) => {
        const inspectorName = item.inspector || 'Inspector';
        const initials = inspectorName !== '—'
          ? inspectorName
              .split(' ')
              .map((n: string) => n[0])
              .filter(Boolean)
              .join('')
              .substring(0, 2)
              .toUpperCase()
          : 'IN';
        return (
          <div className="flex items-center gap-1.5">
            <div className="h-6 w-6 rounded-sm bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
              {initials || 'IN'}
            </div>
            <span className="text-xs text-slate-700 dark:text-slate-300 font-semibold tracking-tight whitespace-nowrap">
              {inspectorName}
            </span>
          </div>
        );
      },
    },
    {
      key: 'rollsCount',
      header: 'Total Rolls',
      align: 'right',
      render: (item) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
          {item.rollsCount} {item.rollsCount === 1 ? 'Roll' : 'Rolls'}
        </span>
      ),
    },
    {
      key: 'ptsPer100m2',
      header: 'Pts/100 m²',
      align: 'right',
      render: (item) => (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
          {item.ptsPer100m2 !== undefined ? item.ptsPer100m2 : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      width: 140,
      render: (item) => renderStatusBadge(item.status),
    },
    {
      key: 'result',
      header: 'Result',
      align: 'center',
      width: 100,
      render: (item) => renderResultBadge(item.result),
    },
  ];

  const actions = (item: InspectionRecord) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-7 w-7 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800 dark:border-slate-700">
        <DropdownMenuLabel className="dark:text-slate-350 text-xs">Inspection Actions</DropdownMenuLabel>
        <DropdownMenuSeparator className="dark:bg-slate-700" />
        <DropdownMenuItem 
          className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium text-xs" 
          onClick={() => navigate(`/inspection/overview/${item.id}`)}
        >
          <Eye className="h-3.5 w-3.5 text-blue-600" /> View Details
        </DropdownMenuItem>
        <DropdownMenuItem 
          className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium text-xs" 
          onClick={() => navigate(`/inspection/edit/${item.id}`)}
        >
          <Edit className="h-3.5 w-3.5 text-emerald-600" /> Edit Inspection
        </DropdownMenuItem>
        <DropdownMenuSeparator className="dark:bg-slate-700" />
        <DropdownMenuItem 
          className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium text-xs" 
          onClick={() => {
            setItemToDelete(item);
            setDeleteDialogOpen(true);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete Report
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (!isLoading && inspections.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed rounded-xl bg-muted/30">
        <div className="bg-muted p-4 rounded-full mb-4">
          <FileText className="h-8 w-8 text-muted-foreground opacity-50" />
        </div>
        <h3 className="text-lg font-semibold">No Inspections Found</h3>
        <p className="text-muted-foreground text-sm max-w-[280px] text-center">
          We couldn't find any inspection reports matching your current search query.
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      <ReusableTable
        columns={columns}
        data={inspections}
        actions={actions}
        page={page}
        pageSize={pageSize}
        totalRecords={totalRecords}
        loading={isLoading}
        onChangePage={setPage}
        onChangePageSize={setPageSize}
        showRowsPerPage={false}
        compact={true}
        maxHeight="360px"
      />

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="dark:bg-slate-900 dark:border-slate-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-slate-900 dark:text-white">
              Delete Inspection Report
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Are you sure you want to delete inspection report{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {itemToDelete?.inspectionNo || itemToDelete?.containerNo}
              </span>
              ? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
