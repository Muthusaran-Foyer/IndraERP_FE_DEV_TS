import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Calendar as CalendarIcon,
  Ship,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Link as LinkIcon,
  Mail,
  Package,
  Printer,
} from 'lucide-react';
import { ShipmentDetailsFilterPopover, ShipmentDetailsFilters } from './ShipmentDetailsFilterPopover';
import { ShipmentSummaryMailModal } from './ShipmentSummaryMailModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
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
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles, handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { Ban } from 'lucide-react';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';



export default function TradingShipmentDetailsPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const [mailModalOpen, setMailModalOpen] = useState(false);
  const [shipmentForMail, setShipmentForMail] = useState<any>(null);

  const [filters, setFilters] = useState<ShipmentDetailsFilters>({});
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [shipmentToDelete, setShipmentToDelete] = useState<string | number | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [shipmentToCancel, setShipmentToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const queryClient = useQueryClient();

  const { data: queryData, isLoading } = useQuery({
    queryKey: ['shipments', currentPage, debouncedSearch, filters],
    queryFn: async () => {
      const payload: any = {
        page: currentPage,
        paginate: true
      };

      const fromVal = filters.from || filters.startDate;
      if (fromVal && String(fromVal).trim()) {
        payload.from = String(fromVal).trim().split('T')[0].split(' ')[0];
      }

      const toVal = filters.to || filters.endDate;
      if (toVal && String(toVal).trim()) {
        payload.to = String(toVal).trim().split('T')[0].split(' ')[0];
      }

      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
        if (!isNaN(num) && num > 0) payload.customer = num;
      }

      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal !== undefined && supVal !== null && supVal !== '') {
        const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
        if (!isNaN(num) && num > 0) payload.supplier = num;
      }

      const spVal = filters.sales_person !== undefined ? filters.sales_person : filters.salesPersonId;
      if (spVal !== undefined && spVal !== null && spVal !== '') {
        const num = Array.isArray(spVal) ? Number(spVal[0]) : Number(spVal);
        if (!isNaN(num) && num > 0) payload.sales_person = num;
      }

      const prodVal = filters.product !== undefined ? filters.product : filters.productId;
      if (prodVal !== undefined && prodVal !== null && prodVal !== '') {
        const num = Array.isArray(prodVal) ? Number(prodVal[0]) : Number(prodVal);
        if (!isNaN(num) && num > 0) payload.product = num;
      }

      const ordCodeVal = filters.order_code || filters.orderCode;
      if (ordCodeVal && String(ordCodeVal).trim()) {
        payload.order_code = String(ordCodeVal).trim();
      }

      const codeVal = filters.code;
      if (codeVal && String(codeVal).trim()) {
        payload.code = String(codeVal).trim();
      }

      const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (approvalStatusVal && String(approvalStatusVal).trim()) {
        payload.approvalstatus = String(approvalStatusVal).trim();
      }

      const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');

      if (selectedFilterKeys.length > 0) {
        const filterRes = await tradingShipmentService.filterShipments(payload);
        const list = filterRes?.results || filterRes?.data?.results || filterRes?.data || (Array.isArray(filterRes) ? filterRes : []);
        const total = filterRes?.count || filterRes?.total || filterRes?.data?.count || (Array.isArray(list) ? list.length : 0);
        return {
          data: Array.isArray(list) ? list : [],
          total: total
        };
      }

      if (debouncedSearch) {
        return tradingShipmentService.getShipments(currentPage, debouncedSearch);
      }

      return tradingShipmentService.getShipments(currentPage);
    },
    refetchOnWindowFocus: false
  });

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('shipment', {
    business_type: 'trading',
    from_date: filters.from ? filters.from.split(' ')[0] : (filters.startDate || undefined),
    to_date: filters.to ? filters.to.split(' ')[0] : (filters.endDate || undefined),
  });

  const data = queryData?.data || [];
  const totalRecords = queryData?.total || 0;
  const loading = isLoading;

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => tradingShipmentService.deleteShipment(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['shipments'] });
      handleDeleteResponseToast(res, "Shipment deleted successfully.");
    },
    onError: (error: any) => {
      console.error("Failed to delete record", error);
      const errorData = error?.response?.data || error;

      // Check for specific backend constraint error
      if (errorData?.errors && Array.isArray(errorData.errors) && errorData.errors.length > 0) {
        const firstError = errorData.errors[0];
        if (firstError?.Error) {
          toast.error(firstError.Error.replace(/^[("]+|[)"]+$/g, '')); // Clean up the python tuple string format if present
          return;
        }
      }
      toast.error(errorData?.message || "Failed to delete the record. It might be in use.");
    },
    onSettled: () => {
      setDeleteConfirmOpen(false);
      setShipmentToDelete(null);
    }
  });

  const handleDelete = (id: string | number) => {
    setShipmentToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (shipmentToDelete) {
      deleteMutation.mutate(shipmentToDelete);
    }
  };

  const customers = [
    { label: 'All Customers', value: 'all' },
    ...Array.from(new Set((data || []).map(s => s.customerName))).filter(Boolean).map(c => ({
      label: c,
      value: c
    }))
  ];

  const filteredShipments = data;
  const paginatedShipments = data;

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
      key: 'created_date',
      header: 'Date',
      width: 120,
      render: (shipment: any) => {
        const rawDate = shipment.created_date || shipment.s_date || shipment.s_created_date || shipment.date;
        if (!rawDate) return <span className="text-xs text-slate-400 font-semibold">-</span>;
        try {
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            return (
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {format(d, 'dd-MM-yyyy')}
              </span>
            );
          }
        } catch { }
        return <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{String(rawDate)}</span>;
      }
    },
    {
      key: 'etdEta',
      header: 'ETD / ETA',
      width: 150,
      render: (shipment: any) => (
        <div className="text-xs font-semibold space-y-1">
          <div className="text-slate-600 dark:text-slate-400 ">D: {shipment.s_etd ? format(new Date(shipment.s_etd), 'dd-MM-yy') : '-'}</div>
          <div className="text-blue-600 dark:text-blue-400 ">A: {shipment.s_eta ? format(new Date(shipment.s_eta), 'dd-MM-yy') : '-'}</div>
        </div>
      )
    },
    {
      key: 's_code',
      header: 'Code',
      width: 150,
      render: (shipment: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/shipment-details/overview/${shipment.id}`)}
        >
          {shipment.s_code || shipment.id || '-'}
        </span>
      )
    },
    {
      key: 's_order_code',
      header: 'Order Code',
      width: 150,
      render: (shipment: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">
          {shipment.s_order_code || '-'}
        </span>
      )
    },
    {
      key: 'supplier',
      header: 'Supplier',
      width: 180,
      render: (shipment: any) => {
        const supplierName = shipment.supplierName ||
          (typeof shipment.s_supplier_id === 'object' && shipment.s_supplier_id ? shipment.s_supplier_id.company_name || shipment.s_supplier_id.com_name : shipment.s_supplier_id) || '-';
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block w-full max-w-[160px]" title={supplierName}>
            {supplierName}
          </span>
        );
      }
    },
    {
      key: 'customer',
      header: 'Customer',
      width: 180,
      render: (shipment: any) => {
        const customerName = shipment.customerName ||
          (typeof shipment.s_cust_sup === 'object' && shipment.s_cust_sup ? shipment.s_cust_sup.company_name || shipment.s_cust_sup.com_name || shipment.s_cust_sup.com_displayname : shipment.s_cust_sup) || '-';
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block w-full max-w-[160px]" title={customerName}>
            {customerName}
          </span>
        );
      }
    },
    {
      key: 'supplier_po',
      header: 'Supplier PO No.',
      width: 150,
      render: (shipment: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block w-full max-w-[130px]">
          {shipment.supplier_po_no || shipment.s_supplier_po_no || shipment.s_supplier_po || shipment.s_supp_pono || '-'}
        </span>
      )
    },
    {
      key: 'customer_po_no',
      header: 'Customer SC No.',
      width: 150,
      render: (shipment: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block w-full max-w-[130px]">
          {shipment.customer_po_no || shipment.s_customer_po_no || shipment.customer_sc_no || shipment.s_customer_sc_no || '-'}
        </span>
      )
    },
    {
      key: 'supplier_sc',
      header: 'Supplier SC No.',
      width: 150,
      render: (shipment: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate block w-full max-w-[130px]">
          {shipment.supplier_sc_no || shipment.s_supplier_sc_no || shipment.s_supplier_sc || shipment.s_supp_scno || shipment.s_sc_no || '-'}
        </span>
      )
    },
    {
      key: 'port',
      header: 'Port (Dep ➔ Arr)',
      width: 250,
      render: (shipment: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {shipment.s_departure_port || '?'} ➔ {shipment.s_arrival_port || '?'}
        </span>
      )
    },
    {
      key: 's_bl_no',
      header: 'BL No.',
      width: 150,
      render: (shipment: any) => (
        <span className="text-xs text-slate-900 font-semibold dark:text-white ">
          {shipment.s_bl_no || '-'}
        </span>
      )
    },
    {
      key: 's_inv_no',
      header: 'Inv. No.',
      width: 120,
      render: (shipment: any) => (
        <span className="text-xs text-slate-900 font-semibold dark:text-white ">
          {shipment.s_inv_no || '-'}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 130,
      render: (shipment: any) => {
        const status = resolveTradingApprovalStatus(shipment);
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
    },
    {
      key: 's_inv_amt',
      header: 'Amount',
      width: 150,
      className: 'text-right',
      render: (shipment: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white border-x dark:border-slate-800 bg-slate-50/10 dark:bg-transparent px-3 py-2 block w-full text-right">
          ${shipment.s_inv_amt ? Number(shipment.s_inv_amt).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '0.00'}
        </span>
      )
    }
  ], [navigate, primaryColor, currentPage, pageSize]);

  const actions = (shipment: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(shipment);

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
              <DropdownMenuLabel>Trading Logistics</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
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
                      toast.error("Editing is restricted while shipment is pending approval. Please cancel the shipment to make edits.");
                    } else if (isApproved) {
                      toast.error("Shipment is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/shipment-details/edit/${shipment.id}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Shipment is pending approval. Cancel the shipment to make edits."
                      : "Shipment is approved. Editing is disabled."
                    : "Update Status"
                }
              >
                <Edit className="h-4 w-4" /> Update Status
              </DropdownMenuItem>

              <DropdownMenuItem className="gap-2 cursor-pointer text-blue-600 dark:text-blue-400 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/shipment-details/overview/${shipment.id}`)}>
                <Eye className="h-4 w-4" /> Overview
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setShipmentToCancel(shipment);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel shipment
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem className="gap-2 cursor-pointer text-indigo-600 dark:text-indigo-400 dark:hover:bg-slate-700" onClick={() => navigate('/trading/invoice-one-one/create', { state: { shipmentData: shipment } })}>
                    <LinkIcon className="h-4 w-4" /> Link to Invoice
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="gap-2 cursor-pointer text-violet-600 dark:text-violet-400 dark:hover:bg-slate-700"
                    onClick={() => {
                      setShipmentForMail(shipment);
                      setMailModalOpen(true);
                    }}
                  >
                    <Mail className="h-4 w-4" /> Order Summary Mail
                  </DropdownMenuItem>
                  <DropdownMenuItem className="gap-2 cursor-pointer text-amber-600 dark:text-amber-400 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/shipment-details/print-debit-note/${shipment.id}`)}>
                    <Printer className="h-4 w-4" /> Print Shipment Details
                  </DropdownMenuItem>
                  <DropdownMenuItem className="gap-2 cursor-pointer text-teal-600 dark:text-teal-400 dark:hover:bg-slate-700" onClick={() => navigate('/trading/packing-list/create', { state: { shipmentData: shipment } })}>
                    <Package className="h-4 w-4" /> Create packing list
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => handleDelete(shipment.id)}
              >
                <Trash2 className="h-4 w-4" /> Delete Record
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const handlePrint = () => window.print();

  const handleExport = async () => {
    try {
      const exportFilters: any = {};
      const fromVal = filters.from || filters.startDate;
      if (fromVal && String(fromVal).trim()) {
        exportFilters.from = String(fromVal).trim().split('T')[0].split(' ')[0];
      }
      const toVal = filters.to || filters.endDate;
      if (toVal && String(toVal).trim()) {
        exportFilters.to = String(toVal).trim().split('T')[0].split(' ')[0];
      }
      const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
      if (custVal !== undefined && custVal !== null && custVal !== '') {
        const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
        if (!isNaN(num) && num > 0) exportFilters.customer = num;
      }
      const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (supVal !== undefined && supVal !== null && supVal !== '') {
        const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
        if (!isNaN(num) && num > 0) exportFilters.supplier = num;
      }
      const spVal = filters.sales_person !== undefined ? filters.sales_person : filters.salesPersonId;
      if (spVal !== undefined && spVal !== null && spVal !== '') {
        const num = Array.isArray(spVal) ? Number(spVal[0]) : Number(spVal);
        if (!isNaN(num) && num > 0) exportFilters.sales_person = num;
      }
      const prodVal = filters.product !== undefined ? filters.product : filters.productId;
      if (prodVal !== undefined && prodVal !== null && prodVal !== '') {
        const num = Array.isArray(prodVal) ? Number(prodVal[0]) : Number(prodVal);
        if (!isNaN(num) && num > 0) exportFilters.product = num;
      }
      const ordCodeVal = filters.order_code || filters.orderCode;
      if (ordCodeVal && String(ordCodeVal).trim()) {
        exportFilters.order_code = String(ordCodeVal).trim();
      }
      if (filters.code && String(filters.code).trim()) {
        exportFilters.code = String(filters.code).trim();
      }
      const approvalStatusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
      if (approvalStatusVal && String(approvalStatusVal).trim()) {
        exportFilters.approvalstatus = String(approvalStatusVal).trim();
      }

      const blob = await tradingShipmentService.exportShipments(searchTerm, exportFilters);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `shipment_details_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export shipments", error);
    }
  };
  const hasActiveFilter = Boolean(searchTerm || Object.keys(filters).length > 0);
  const hasDataOrFilter = Boolean(totalRecords > 0 || data.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-4"
    >
      {/* Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} className="font-bold" />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} className="font-bold" />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-bold">Shipment details</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Shipment Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} SHIPMENTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <ShipmentDetailsFilterPopover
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
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors"
              >
                <Download className="h-4 w-4" /> Export
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} />

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        {/* Upper table toolbar */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-3 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                <Input
                  placeholder="Search by BL code or supplier..."
                  className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>
            )}
            <Button
              className="gap-2 h-9 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/shipment-details/create')}
            >
              <Plus className="h-4 w-4" /> New Shipment
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedShipments}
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
          setShipmentToDelete(null);
        }}
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Shipment"
        code={shipmentToCancel?.s_code || (shipmentToCancel?.id ? `#${shipmentToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!shipmentToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingShipmentService.updateShipment(shipmentToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Shipment cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['shipments'] });
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel shipment");
          } finally {
            setIsCancelling(false);
            setShipmentToCancel(null);
          }
        }}
      />
      {/* Shipment Summary Mail Modal */}
      <ShipmentSummaryMailModal
        isOpen={mailModalOpen}
        onClose={() => setMailModalOpen(false)}
        shipment={shipmentForMail}
      />
    </motion.div>
  );
}
