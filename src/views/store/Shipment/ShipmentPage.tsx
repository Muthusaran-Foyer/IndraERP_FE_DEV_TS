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
  Mail,
  FileText,
  Truck,
  Printer,
  Clock,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { format } from 'date-fns';
import { ShipmentFilterPopover, StoreShipmentFilters } from './ShipmentFilterPopover';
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
import { storeShipmentService } from '@/services/store/storeServices';
import { useShipmentStore } from '@/store/useShipmentStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { EmailShipmentModal } from '@/components/store/EmailShipmentModal';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function ShipmentPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { 
    shipments, 
    page, 
    setPage, 
    totalRecords, 
    filters,
    setFilters,
    resetFilters,
    fetchShipments, 
    deleteShipment 
  } = useShipmentStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');
  const [selectedTransportMode, setSelectedTransportMode] = useState('all');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [selectedEmailShipment, setSelectedEmailShipment] = useState<any>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [shipmentToDelete, setShipmentToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [shipmentToCancel, setShipmentToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!shipmentToCancel) return;
    try {
      setIsCancelling(true);
      await storeShipmentService.patch(shipmentToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Shipment cancelled successfully');
      setCancelModalOpen(false);
      setShipmentToCancel(null);
      await fetchShipments();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel shipment');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!shipmentToDelete) return;
    try {
      setIsDeleting(true);
      await deleteShipment(shipmentToDelete.id);
      toast.success('Shipment deleted successfully');
      setDeleteModalOpen(false);
      setShipmentToDelete(null);
    } catch (error) {
      toast.error('Failed to delete shipment');
    } finally {
      setIsDeleting(false);
    }
  };
  const itemsPerPage = 10;

  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchTerm !== (filters.searchQuery || '')) {
        setFilters({ searchQuery: searchTerm });
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm, filters.searchQuery, setFilters]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('shipment', {
    business_type: 'store',
    from_date: filters.from || ((filters as any)?.dateFrom ? format(new Date((filters as any).dateFrom), 'yyyy-MM-dd') : undefined),
    to_date: filters.to || ((filters as any)?.dateTo ? format(new Date((filters as any).dateTo), 'yyyy-MM-dd') : undefined),
  });

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  // Client side filtering ONLY for transport mode (since it's not supported as a backend filter endpoint)
  const filtered = shipments.filter(shp => {
    return selectedTransportMode === 'all' || shp.modeOfTransport === selectedTransportMode;
  });

  const transportModes = ['all', ...Array.from(new Set(shipments.map(s => {
    if (!s.modeOfTransport) return '';
    if (typeof s.modeOfTransport === 'object') {
      const modeObj = s.modeOfTransport as any;
      return modeObj.name || modeObj.mode || modeObj.label || String(modeObj.id || '');
    }
    return String(s.modeOfTransport);
  }).filter(Boolean)))];

  const handleExport = async () => {
    try {
      await storeShipmentService.export(searchTerm);
      toast.success('Shipments exported successfully');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export shipments');
    }
  };


  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'shipmentDate',
      header: 'Shipment Date',
      render: (shp: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-300">
          {new Date(shp.shipmentDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')}
        </span>
      )
    },
    {
      key: 'shipmentCode',
      header: 'Shipment Code',
      render: (shp: any) => (
        <span 
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight" 
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/shipment/overview/${shp.id}`)}
        >
          {shp.shipmentCode}
        </span>
      )
    },
    {
      key: 'scheduleCode',
      header: 'Schedule Code',
      render: (shp: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{shp.scheduleCode}</span>
    },
    {
      key: 'customerName',
      header: 'Customer Name',
      render: (shp: any) => <span className="text-xs font-bold text-slate-900 border-l dark:border-slate-800 dark:text-white uppercase tracking-tight">{shp.customerName}</span>
    },
    {
      key: 'transporterName',
      header: 'Transporter Name',
      render: (shp: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{shp.transporterName}</span>
    },
    {
      key: 'orderCode',
      header: 'Order Code',
      render: (shp: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{shp.orderCode}</span>
    },
    {
      key: 'customerPo',
      header: 'Customer PO',
      render: (shp: any) => <span className="text-xs text-slate-550 dark:text-slate-400 font-mono">{shp.customerPo}</span>
    },
    {
      key: 'salesPerson',
      header: 'Sales Person',
      render: (shp: any) => <span className="text-xs text-slate-600 font-semibold dark:text-slate-300">{shp.salesPerson}</span>
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (shp: any) => {
        const status = resolveApprovalStatus(shp.raw || shp);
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

  const actions = (shp: any) => {
    const rawData = shp.raw || shp;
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
              <DropdownMenuLabel className="dark:text-slate-200">Shipment Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/shipment/overview/${shp.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem 
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )} 
                onClick={() => navigate(`/store/shipment/edit/${shp.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit Shipment
              </DropdownMenuItem>
              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem 
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" 
                    onClick={() => navigate(`/store/shipment/print/${shp.id}`)}
                  >
                    <Printer className="h-4 w-4 text-indigo-600" /> Print Shipment
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" 
                    onClick={() => {
                      setSelectedEmailShipment(shp);
                      setEmailModalOpen(true);
                    }}
                  >
                    <Mail className="h-4 w-4 text-amber-600" /> Email Customer
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem 
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setShipmentToCancel(shp);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel Shipment
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem 
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setShipmentToDelete(shp);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Shipment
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
              <BreadcrumbPage>Shipment</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Store Shipment Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} SHIPMENTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <ShipmentFilterPopover
                onApply={(newFilters: StoreShipmentFilters) => {
                  setFilters(newFilters, true);
                  setPage(1);
                }}
                onReset={() => {
                  resetFilters();
                  setPage(1);
                }}
                initialFilters={filters}
                primaryColor={primaryColor}
              />
              <button 
                onClick={handleExport}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-655 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="mt-6 mb-6" />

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
                placeholder="Search by code, customer..."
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
                onClick={() => navigate('/store/shipment/create')}
              >
                <Plus className="h-4 w-4" /> Create Shipment
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={filtered}
            actions={actions}
            page={page}
            pageSize={itemsPerPage}
            totalRecords={totalRecords}
            onChangePage={setPage}
            showRowsPerPage={false}
          />
        </div>
      </div>

      <EmailShipmentModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        shipmentData={selectedEmailShipment}
      />

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setShipmentToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Shipment"
        description="Are you sure you want to delete this shipment? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setShipmentToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Shipment"
        description="Are you sure you want to cancel this shipment? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </motion.div>
  );
}
