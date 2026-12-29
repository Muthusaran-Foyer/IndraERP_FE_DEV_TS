import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  Eye,
  Trash2,
  Printer,
  MoreHorizontal,
  FileText,
  DollarSign,
  Clock,
  Building2,
  Ban,
  Edit,
  Mail
} from 'lucide-react';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { InvoiceFilterPopover, InvoiceFilters } from './InvoiceFilterPopover';
import { tradingOneOneInvoiceService } from '@/services/trading/tradingOneOneInvoiceService';
import { dropdownService } from '@/services/dropdownService';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { getDynamicKpiCurrencyOptions } from '@/utils/kpiCurrencyUtils';
import { handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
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
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles } from '@/utils/approvalStatusUtils';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];


export default function OneOneInvoicePage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [filters, setFilters] = useState<InvoiceFilters>({});
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [invoiceToCancel, setInvoiceToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = React.useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const currencyOptions = React.useMemo(() => {
    const list = currenciesList.map((c: any) => ({
      code: (c.currency_code || c.code || c.name || String(c.id)).toUpperCase(),
      name: c.currency_name || c.name || c.currency_code || String(c.id),
      symbol: c.symbol || c.currency_symbol || '',
    }));

    const defaultCurrencies = [
      { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
      { code: 'USD', name: 'US Dollar', symbol: '$' },
      { code: 'EUR', name: 'Euro', symbol: '€' },
      { code: 'GBP', name: 'British Pound', symbol: '£' },
      { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
      { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
    ];

    const map = new Map<string, { code: string; name: string; symbol: string }>();
    defaultCurrencies.forEach((c) => {
      map.set(c.code, c);
    });
    list.forEach((c: any) => {
      if (c.code && !map.has(c.code)) map.set(c.code, c);
    });

    return Array.from(map.values());
  }, [currenciesList]);

  const { data: invoiceData, isLoading: loading } = useQuery({
    queryKey: ['oneOneInvoices', page, searchTerm, filters],
    queryFn: () => tradingOneOneInvoiceService.getInvoices(page, searchTerm, filters),
  });

  const rawInvoices = invoiceData?.results || [];
  const rawTotalRecords = invoiceData?.count || 0;

  const invoices = React.useMemo(() => {
    if (!selectedStatus || selectedStatus === 'all') {
      return rawInvoices;
    }
    return rawInvoices.filter((item: any) => {
      const status = resolveTradingApprovalStatus(item).toLowerCase();
      return status === selectedStatus.toLowerCase();
    });
  }, [rawInvoices, selectedStatus]);

  const totalRecords = selectedStatus !== 'all' ? invoices.length : rawTotalRecords;

  const { data: kpiData } = useQuery({
    queryKey: ['invoiceKPI'],
    queryFn: () => tradingOneOneInvoiceService.getInvoiceKPI(),
  });

  const dynamicKpiCurrencyOptions = React.useMemo(() => {
    const metrics = kpiData?.data || kpiData;
    return getDynamicKpiCurrencyOptions(metrics?.cards || [], metrics);
  }, [kpiData]);

  const revenueCurrencyBreakdown: any[] = React.useMemo(() => {
    const metrics = kpiData?.data || kpiData;
    return Array.isArray(metrics?.currency_breakdown) ? metrics.currency_breakdown : [];
  }, [kpiData]);

  const filteredRevenueBreakdown = React.useMemo(() => {
    if (!kpiCurrency || kpiCurrency === 'ALL') return revenueCurrencyBreakdown;
    return revenueCurrencyBreakdown.filter(
      (cb) => String(cb.currency || '').toUpperCase() === kpiCurrency.toUpperCase()
    );
  }, [revenueCurrencyBreakdown, kpiCurrency]);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [emailInvoice, setEmailInvoice] = useState<any | null>(null);
  const [invoiceToDelete, setInvoiceToDelete] = useState<number | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => tradingOneOneInvoiceService.deleteInvoice(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Invoice deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['oneOneInvoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoiceKPI'] });
      setIsDeleteModalOpen(false);
      setInvoiceToDelete(null);
    },
    onError: (error: any) => {
      console.error('Failed to delete invoice:', error);
      toast.error('Failed to delete invoice');
      setIsDeleteModalOpen(false);
      setInvoiceToDelete(null);
    }
  });

  const exportMutation = useMutation({
    mutationFn: () => tradingOneOneInvoiceService.exportInvoices(searchTerm, filters),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `one_one_invoices_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Invoices exported successfully');
    },
    onError: (error: any) => {
      console.error('Failed to export invoices:', error);
      toast.error('Failed to export invoices');
    }
  });

  const handleExport = () => {
    exportMutation.mutate();
  };

  const confirmDelete = () => {
    if (invoiceToDelete) {
      deleteMutation.mutate(invoiceToDelete);
    }
  };

  const handleDelete = (id: number) => {
    setInvoiceToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'otoi_code',
      header: 'Code',
      width: 120,
      render: (item: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer "
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/invoice-one-one/overview/${item.id}`)}
        >
          {item.otoi_code || '-'}
        </span>
      )
    },
    {
      key: 'otoi_invoice_date',
      header: 'Invoice Date',
      width: 120,
      render: (item: any) => <span className="text-xs text-slate-600 dark:text-slate-300 ">{item.otoi_invoice_date || '-'}</span>
    },
    {
      key: 'otoi_shipment_id',
      header: 'Shipment ID',
      width: 120,
      render: (item: any) => {
        const shipment = item.otoi_shipment_id;
        const displayVal = shipment && typeof shipment === 'object' ? (shipment.s_code || shipment.id) : shipment;
        return <span className="text-xs text-slate-600 dark:text-slate-300">{displayVal || '-'}</span>;
      }
    },
    {
      key: 'otoi_customer_id',
      header: 'Customer',
      width: 200,
      render: (item: any) => {
        const customer = item.otoi_customer_id;
        const displayVal = customer && typeof customer === 'object' ? (customer.com_displayname || customer.com_name || customer.id) : customer;
        return <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{displayVal || '-'}</span>;
      }
    },
    {
      key: 'otoi_container_no',
      header: 'Container No',
      width: 150,
      render: (item: any) => <span className="text-xs text-slate-600 dark:text-slate-300">{item.otoi_container_no || item.containerNo || item.otoi_shipment_id?.container_no || item.otoi_shipment_id?.s_container_no || '-'}</span>
    },
    {
      key: 'otoi_customer_po',
      header: 'Customer PO No.',
      width: 170,
      render: (item: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {item.order_id?.so_cus_pono || item.customer_po_no || item.otoi_customer_po_no || item.otoi_customer_po || item.customerPoNo || '-'}
        </span>
      )
    },
    {
      key: 'our_order_code',
      header: 'Our Order Code.',
      width: 130,
      render: (item: any) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {item.order_id?.so_code || item.our_order_code || item.order_no || item.otoi_shipment_id?.s_order_code || '-'}
        </span>
      )
    },
    {
      key: 'otoi_sales_person',
      header: 'Sales Person',
      width: 150,
      render: (item: any) => {
        const sp = item.otoi_sales_person;
        const displayVal = sp && typeof sp === 'object' ? (sp.username || sp.name || sp.id) : sp;
        return <span className="text-xs text-slate-600 dark:text-slate-300">{displayVal || '-'}</span>;
      }
    },
    {
      key: 'otoi_shipment_amount',
      header: 'Shipment Amount',
      width: 130,
      className: 'text-right',
      render: (item: any) => {
        const symbol = getCurrencySymbol(
          item.otoi_currency || item.currency || item.currency_code || item.otoi_shipment_id?.currency || item.order_id?.so_cus_currency,
          currenciesList
        ).trim();
        return (
          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium text-right border-l dark:border-slate-800 bg-slate-50/10 dark:bg-transparent">
            {symbol} {item.otoi_shipment_amount ? Number(item.otoi_shipment_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </span>
        );
      }
    },
    {
      key: 'otoi_tax_per',
      header: 'Tax(%)',
      width: 100,
      className: 'text-right',
      render: (item: any) => <span className="text-xs text-slate-600 dark:text-slate-300 text-right">{item.otoi_tax_per ? Number(item.otoi_tax_per).toFixed(2) : '0.00'}%</span>
    },
    {
      key: 'otoi_tax_amount',
      header: 'Tax Amount',
      width: 120,
      className: 'text-right',
      render: (item: any) => {
        const symbol = getCurrencySymbol(
          item.otoi_currency || item.currency || item.currency_code || item.otoi_shipment_id?.currency || item.order_id?.so_cus_currency,
          currenciesList
        ).trim();
        return (
          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium text-right border-l dark:border-slate-800 bg-slate-50/10 dark:bg-transparent">
            {symbol} {item.otoi_tax_amount ? Number(item.otoi_tax_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </span>
        );
      }
    },
    {
      key: 'otoi_invoice_amount',
      header: 'Invoice Amount',
      width: 120,
      className: 'text-right',
      render: (item: any) => {
        const symbol = getCurrencySymbol(
          item.otoi_currency || item.currency || item.currency_code || item.otoi_shipment_id?.currency || item.order_id?.so_cus_currency,
          currenciesList
        ).trim();
        return (
          <span className="text-xs text-slate-900 dark:text-white font-bold text-right border-x dark:border-slate-800 bg-slate-50/10 dark:bg-transparent">
            {symbol} {item.otoi_invoice_amount ? Number(item.otoi_invoice_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
          </span>
        );
      }
    },
    {
      key: 'otoi_approval',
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
  ], [navigate, primaryColor]);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadEInvoice = async (id: number | string, format: 'pdf' | 'xml' = 'pdf', invCode?: string) => {
    try {
      setDownloadingId(`${id}-${format}`);
      const blob = await tradingOneOneInvoiceService.downloadEInvoice(id, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `E-Invoice_${invCode || id}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download e-invoice:', err);
      toast.error('Failed to generate E-Invoice document');
    } finally {
      setDownloadingId(null);
    }
  };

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
          <DropdownMenuContent align="end" className="w-56 text-left dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Invoice actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/invoice-one-one/overview/${item.id}`)}>
                <Eye className="h-4 w-4 text-blue-500" /> Overview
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
                      toast.error("Editing is restricted while invoice is pending approval. Please cancel the invoice to make edits.");
                    } else if (isApproved) {
                      toast.error("Invoice is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/invoice-one-one/edit/${item.id}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Invoice is pending approval. Cancel the invoice to make edits."
                      : "Invoice is approved. Editing is disabled."
                    : "Edit details"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setInvoiceToCancel(item);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel invoice
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/invoice-one-one/print/${item.id}`)}>
                  <Printer className="h-4 w-4 text-amber-600" /> Print Invoice
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => setEmailInvoice(item)}>
                <Mail className="h-4 w-4 text-blue-600" /> Send Email
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => handleDelete(item.id)}
              >
                <Trash2 className="h-4 w-4" /> Delete record
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const hasActiveFilter = Boolean(searchTerm || Object.keys(filters).length > 0 || (selectedStatus && selectedStatus !== 'all'));
  const hasDataOrFilter = Boolean(totalRecords > 0 || invoices.length > 0 || hasActiveFilter);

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
              <BreadcrumbPage className="font-bold">Invoice(One-One)</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Invoice (One-One) Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} INVOICES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <InvoiceFilterPopover
                  onApply={(newFilters) => {
                    setFilters(newFilters);
                    setSelectedStatus('all');
                    setPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setSelectedStatus('all');
                    setPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}
              <button
                onClick={handleExport}
                disabled={exportMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> {exportMutation.isPending ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Invoices</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.total_invoices ?? totalRecords}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{kpiData?.data?.cards?.find((c: any) => c.label === 'Total Invoices')?.subtext ?? "Registered customer invoices"}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                <DollarSign className="w-5 h-5" />
              </div>
              <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Revenue Pipeline</span>
            </div>
            <Select value={kpiCurrency} onValueChange={(val) => setKpiCurrency(val || 'ALL')}>
              <SelectTrigger className="h-6 text-[10px] px-2 py-0 font-bold border rounded-md bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:ring-0 focus:ring-offset-0 min-w-[70px] max-w-[100px] shadow-none cursor-pointer">
                <SelectValue placeholder="ALL" />
              </SelectTrigger>
              <SelectContent className="text-xs min-w-[130px]">
                {dynamicKpiCurrencyOptions.map((c) => (
                  <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="mt-3">
            {filteredRevenueBreakdown.length > 1 ? (
              <div className="flex flex-col gap-1">
                {filteredRevenueBreakdown.map((cb: any) => (
                  <div key={cb.currency} className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-black text-slate-900 dark:text-white tracking-tight font-mono">
                      {cb.formatted_value}
                    </span>
                    {cb.order_count !== undefined && (
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                        {cb.currency} ({cb.order_count})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : filteredRevenueBreakdown.length === 1 ? (
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {filteredRevenueBreakdown[0].formatted_value}
              </div>
            ) : (
              <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {kpiData?.data?.revenue_pipeline ?? kpiData?.revenue_pipeline ?? kpiData?.data?.cards?.find((c: any) => (c.label || c.title) === 'Revenue Pipeline')?.value ?? "$0K"}
              </div>
            )}
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {filteredRevenueBreakdown.length === 1 && filteredRevenueBreakdown[0].order_count !== undefined
                ? `${filteredRevenueBreakdown[0].currency} (${filteredRevenueBreakdown[0].order_count})`
                : filteredRevenueBreakdown.length > 1
                  ? filteredRevenueBreakdown.map((cb: any) => cb.currency).join(', ')
                  : (kpiData?.data?.cards?.find((c: any) => (c.label || c.title) === 'Revenue Pipeline')?.subtext ?? "Total invoiced revenue")}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Pending Invoices</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.pending_payments ?? kpiData?.data?.cards?.find((c: any) => c.label === 'Pending Invoices')?.value ?? 0}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{kpiData?.data?.cards?.find((c: any) => c.label === 'Pending Invoices')?.subtext ?? "Awaiting payment / approval"}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Active Customers</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{kpiData?.data?.active_customers ?? 0}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{kpiData?.data?.cards?.find((c: any) => c.label === 'Active Customers')?.subtext ?? "Customers invoiced"}</span>
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
        {/* Upper table toolbar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <>


                {/* Live Search */}
                <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                  <Input
                    placeholder="Search by container no, PO..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/invoice-one-one/create')}
            >
              <Plus className="h-4 w-4" /> Create Invoice
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={invoices}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={loading}
            showRowsPerPage={false}
            onChangePage={(p) => setPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setPage(1);
            }}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Invoice"
        description="Are you sure you want to delete this one-to-one invoice? This action cannot be undone."
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Invoice"
        code={invoiceToCancel?.otoi_code || invoiceToCancel?.code || (invoiceToCancel?.id ? `#${invoiceToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!invoiceToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingOneOneInvoiceService.updateInvoice(invoiceToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Invoice cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['oneOneInvoices'] });
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel invoice");
          } finally {
            setIsCancelling(false);
            setInvoiceToCancel(null);
          }
        }}
      />

      <DocumentEmailModal
        isOpen={!!emailInvoice}
        onClose={() => setEmailInvoice(null)}
        docType="Invoice"
        moduleLabel="Trading"
        docCode={emailInvoice?.otoi_code || emailInvoice?.code || (emailInvoice?.id ? `INV-${emailInvoice.id}` : '')}
        partyLabel="Customer"
        partyName={(() => {
          const c = emailInvoice?.otoi_customer_id || emailInvoice?.customer;
          return typeof c === 'object' ? (c?.com_name || c?.com_displayname || '') : (emailInvoice?.customerName || '');
        })()}
        companyId={(() => {
          const c = emailInvoice?.otoi_customer_id || emailInvoice?.customer;
          return typeof c === 'object' ? c?.id : c;
        })()}
        defaultToEmails={(() => {
          const c = emailInvoice?.otoi_customer_id || emailInvoice?.customer;
          return typeof c === 'object' && c?.com_email ? [c.com_email] : [];
        })()}
        summaryRows={emailInvoice ? [
          { label: 'Invoice No', value: emailInvoice.otoi_code || emailInvoice.code || '-' },
          { label: 'Invoice Date', value: emailInvoice.otoi_invoice_date ? String(emailInvoice.otoi_invoice_date).slice(0, 10) : '-' },
          { label: 'Invoice Amount', value: String(emailInvoice.otoi_invoice_amount ?? emailInvoice.invoiceAmount ?? '-') },
        ] : []}
      />
    </motion.div>
  );
}
