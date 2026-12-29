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
  Printer,
  Clock,
  CheckCircle2,
  Ban,
  TrendingUp,
  Users,
  Mail
} from 'lucide-react';
import { DocumentEmailModal } from '@/components/common/DocumentEmailModal';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { InvoiceFilterPopover, StoreInvoiceFilters } from './InvoiceFilterPopover';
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
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { storeInvoiceService } from '@/services/store/storeServices';
import { useStoreInvoiceStore } from '@/store/useStoreInvoiceStore';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { getDynamicKpiCurrencyOptions } from '@/utils/kpiCurrencyUtils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';

export default function OneManyInvoicePage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { invoices, loading, page, totalRecords, filters, setFilters, resetFilters, setPage, fetchInvoices, deleteInvoice } = useStoreInvoiceStore();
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

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const [kpiCurrency, setKpiCurrency] = useState<string>('ALL');

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const [kpiData, setKpiData] = useState<any>(null);

  const fetchKpi = useMemo(() => () => {
    apiClient.get('/api/kpi/invoice/', {
      params: { business_type: 'store', com_key: 1 }
    })
      .then((res: any) => setKpiData(res.data?.data || res.data || res))
      .catch(() => {
        apiClient.get('/api/storeapp/tblonetomanyinvoicestore/kpi/')
          .then((res: any) => setKpiData(res.data?.data || res.data || res))
          .catch(console.error);
      });
  }, []);

  const dynamicKpiCurrencyOptions = useMemo(
    () => getDynamicKpiCurrencyOptions(kpiData?.cards || [], kpiData),
    [kpiData]
  );

  const selectedCurrencyBreakdown = useMemo(() => {
    const breakdown = Array.isArray(kpiData?.currency_breakdown)
      ? kpiData.currency_breakdown
      : (Array.isArray(kpiData?.cards)
        ? (kpiData.cards.find((c: any) => Array.isArray(c?.currency_breakdown) && c.currency_breakdown.length > 0)?.currency_breakdown || [])
        : []);
    if (!kpiCurrency || kpiCurrency === 'ALL') return breakdown;
    return breakdown.filter((cb: any) => String(cb?.currency || '').toUpperCase() === kpiCurrency.toUpperCase());
  }, [kpiData, kpiCurrency]);

  useEffect(() => {
    fetchKpi();
  }, [fetchKpi]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices, page, filters]);

  const hasActiveFilters = Boolean(
    filters.searchQuery ||
    filters.from ||
    filters.to ||
    filters.startDate ||
    filters.endDate ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.code ||
    filters.invoiceCode ||
    filters.paymentCode ||
    filters.customer ||
    filters.customerId ||
    filters.customerName ||
    filters.supplier ||
    filters.supplierId ||
    filters.salesPerson ||
    filters.sales_person ||
    filters.container_no ||
    filters.containerNo ||
    filters.despatch ||
    filters.shipment ||
    (filters.approvalstatus && filters.approvalstatus !== 'all') ||
    (filters.status && filters.status !== 'all')
  );

  const totalInvoicesDisplay = useMemo(() => {
    if (hasActiveFilters) {
      return totalRecords;
    }
    return totalRecords > 0 ? totalRecords : (kpiData?.total_invoices ?? totalRecords ?? 0);
  }, [hasActiveFilters, totalRecords, kpiData]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [emailInvoice, setEmailInvoice] = useState<any | null>(null);
  const [invoiceToCancel, setInvoiceToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!invoiceToCancel) return;
    try {
      setIsCancelling(true);
      await storeInvoiceService.patch(invoiceToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Invoice cancelled successfully');
      setCancelModalOpen(false);
      setInvoiceToCancel(null);
      await fetchInvoices();
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel invoice');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!invoiceToDelete) return;
    try {
      setIsDeleting(true);
      await deleteInvoice(invoiceToDelete.id);
      fetchKpi();
      toast.success('Store invoice deleted successfully');
      setDeleteModalOpen(false);
      setInvoiceToDelete(null);
    } catch (error) {
      toast.error('Failed to delete store invoice');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      await storeInvoiceService.export(searchTerm);
      toast.success('Store invoices exported successfully');
    } catch (err) {
      toast.error('Failed to export store invoices');
    }
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'date',
      header: 'Invoice Date',
      render: (inv: any) => {
        const dStr = inv.date || inv.rawItem?.otmi_invoice_date;
        return (
          <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-350">
            {dStr && !isNaN(new Date(dStr).getTime()) ? new Date(dStr).toLocaleDateString('en-GB').replace(/\//g, '-') : (dStr || '-')}
          </span>
        );
      }
    },
    {
      key: 'code',
      header: 'Code',
      render: (inv: any) => {
        const codeDisplay = typeof inv.otmiCode === 'string' && inv.otmiCode ? inv.otmiCode : (typeof inv.code === 'string' && inv.code ? inv.code : (inv.rawItem?.otmi_code || '-'));
        return (
          <span
            className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
            style={{ color: primaryColor }}
            onClick={() => navigate(`/store/invoice/overview/${inv.id}`)}
          >
            {codeDisplay}
          </span>
        );
      }
    },
    {
      key: 'customerName',
      header: 'Customer Name',
      render: (inv: any) => {
        const cust = typeof inv.customerName === 'string' ? inv.customerName : (inv.customerName?.com_name || inv.customerName?.name || inv.rawItem?.otmi_customer_id?.com_name || '-');
        return (
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {cust}
          </span>
        );
      }
    },
    {
      key: 'customerPoNo',
      header: 'Customer PO NO',
      render: (inv: any) => {
        const poNo = inv.customerPoNo || inv.rawItem?.otmi_customer_po_no || inv.rawItem?.otmi_po_no || inv.rawItem?.po_no || '-';
        return (
          <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
            {poNo}
          </span>
        );
      }
    },
    {
      key: 'orderCode',
      header: 'Order Code',
      render: (inv: any) => {
        const ordCode = inv.orderCode || (typeof inv.rawItem?.otmi_order_code === 'object' ? inv.rawItem?.otmi_order_code?.co_code : inv.rawItem?.otmi_order_code) || '-';
        return (
          <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
            {ordCode}
          </span>
        );
      }
    },
    {
      key: 'discount',
      header: 'Discount',
      align: 'right',
      render: (inv: any) => {
        const disc = inv.discount ?? inv.rawItem?.otmi_discount_amt ?? inv.rawItem?.discount_amount ?? 0;
        const sym = (inv.currencySymbol || getCurrencySymbol(
          inv.currency || inv.rawItem?.otmi_currency || inv.rawItem?.otoi_currency || inv.rawItem?.currency || inv.rawItem?.currency_code,
          currenciesList
        ) || '$').trim();
        return (
          <span className="text-xs text-slate-700 dark:text-slate-300 font-mono">
            {sym} {Number(disc || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'dueDate',
      header: 'Due date',
      render: (inv: any) => {
        const dStr = inv.dueDate || inv.rawItem?.otmi_due_date || inv.rawItem?.due_date;
        return (
          <span className="text-xs text-slate-600 font-semibold font-mono dark:text-slate-350">
            {dStr && !isNaN(new Date(dStr).getTime()) ? new Date(dStr).toLocaleDateString('en-GB').replace(/\//g, '-') : (dStr || '-')}
          </span>
        );
      }
    },
    {
      key: 'salesPerson',
      header: 'Sales Person',
      render: (inv: any) => {
        const sp = typeof inv.salesPerson === 'string' ? inv.salesPerson : (inv.salesPerson?.display_name || inv.salesPerson?.username || inv.rawItem?.otmi_sales_person?.display_name || '-');
        return (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {sp}
          </span>
        );
      }
    },
    {
      key: 'invoiceAmount',
      header: 'Total Value',
      align: 'right',
      render: (inv: any) => {
        const sym = (inv.currencySymbol || getCurrencySymbol(
          inv.currency || inv.rawItem?.otmi_currency || inv.rawItem?.otoi_currency || inv.rawItem?.currency || inv.rawItem?.currency_code,
          currenciesList
        ) || '$').trim();
        return (
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono">
            {sym} {Number(inv.invoiceAmount || inv.rawItem?.otmi_invoice_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        );
      }
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      align: 'center',
      render: (inv: any) => {
        const status = resolveApprovalStatus(inv.rawItem || inv);
        return (
          <span className={cn(
            "text-xs font-bold px-2 py-0.5 rounded",
            approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
          )}>
            {status}
          </span>
        );
      }
    },
  ], [navigate, primaryColor, currenciesList]);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadEInvoice = async (id: number | string, format: 'pdf' | 'xml' = 'pdf', code?: string) => {
    try {
      setDownloadingId(`${id}-${format}`);
      const blob = await storeInvoiceService.downloadEInvoice(id, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `Store_E-Invoice_${code || id}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`Store E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download store e-invoice:', err);
      toast.error('Failed to generate Store E-Invoice document');
    } finally {
      setDownloadingId(null);
    }
  };

  const actions = (inv: any) => {
    const rawData = inv.rawItem || inv.raw || inv;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-56 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">Invoice Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                onClick={() => navigate(`/store/invoice/overview/${inv.id}`)}
              >
                <Eye className="h-4 w-4 text-blue-600" /> View Details
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium",
                  !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
                onClick={() => navigate(`/store/invoice/edit/${inv.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit Invoice
              </DropdownMenuItem>
              {!isCancelled && !isRejected && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                  onClick={() => navigate(`/store/invoice/print/${inv.id}`)}
                >
                  <Printer className="h-4 w-4 text-indigo-600" /> Print Invoice
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                onClick={() => setEmailInvoice(inv)}
              >
                <Mail className="h-4 w-4 text-blue-600" /> Send Email
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {canCancel && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-amber-600 focus:text-amber-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setInvoiceToCancel(inv);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4" /> Cancel Invoice
                </DropdownMenuItem>
              </>
            )}
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setInvoiceToDelete(inv);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Invoice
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
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Breadcrumbs */}
      <div>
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
              <BreadcrumbPage>One-Many Invoice</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 uppercase">
              <Briefcase className="h-6 w-6" style={{ color: primaryColor }} /> One-Many Invoice Payments
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Manage store multi-order customer billing and invoice payments
            </p>
          </div>
          <div className="flex items-center gap-3">
            <InvoiceFilterPopover
              onApply={(newFilters: StoreInvoiceFilters) => {
                setFilters(newFilters, true);
                setPage(1);
              }}
              onReset={() => {
                resetFilters();
                setSearchTerm('');
              }}
              initialFilters={filters}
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

      {/* KPI Cards: Total Invoices, Revenue Pipeline (with currency selector), Pending Invoices, Active Customers */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 mb-6">
        {/* Card 1: Total Invoices */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Invoices</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.total_invoices ?? totalInvoicesDisplay}
            </p>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              {kpiData?.cards?.find((c: any) => c.key === 'total_invoices')?.subtext || 'REGISTERED CUSTOMER INVOICES'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        {/* Card 2: Revenue Pipeline (with currency dropdown) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1 min-w-0 flex-1 pr-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Revenue Pipeline</p>
            {selectedCurrencyBreakdown.length > 1 ? (
              <div className="flex flex-col gap-0.5">
                {selectedCurrencyBreakdown.map((cb: any) => {
                  const count = cb.order_count ?? cb.count;
                  return (
                    <div key={cb.currency} className="flex items-baseline justify-between gap-2">
                      <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-mono">
                        {cb.formatted_value}
                      </span>
                      {count !== undefined && (
                        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          {cb.currency} ({count})
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                {selectedCurrencyBreakdown[0]?.formatted_value || kpiData?.revenue_pipeline_formatted || kpiData?.revenue_pipeline || '€0.00'}
              </p>
            )}
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              {kpiData?.cards?.find((c: any) => c.key === 'revenue_pipeline')?.subtext || 'TOTAL INVOICED REVENUE'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Select value={kpiCurrency} onValueChange={(val) => setKpiCurrency(val || 'ALL')}>
              <SelectTrigger className="h-6 text-[10px] px-2 py-0 font-bold border rounded-md bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:ring-0 focus:ring-offset-0 min-w-[70px] max-w-[100px] shadow-none cursor-pointer">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent className="text-xs min-w-[120px]">
                {dynamicKpiCurrencyOptions.map((c) => (
                  <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
        </div>

        {/* Card 3: Pending Invoices */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pending Invoices</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.pending_invoices || 0}
            </p>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              {kpiData?.cards?.find((c: any) => c.key === 'pending_invoices')?.subtext || 'AWAITING PAYMENT / APPROVAL'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        {/* Card 4: Active Customers */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Customers</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {kpiData?.active_customers || 0}
            </p>
            <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
              {kpiData?.cards?.find((c: any) => c.key === 'active_customers')?.subtext || 'CUSTOMERS INVOICED'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
            <Users className="w-6 h-6 text-purple-600 dark:text-purple-400" />
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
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

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/invoice/create')}
              >
                <Plus className="h-4 w-4" /> Create Invoice
              </Button>
            </div>
          </div>
        </div>

        <ReusableTable
          columns={columns}
          data={invoices}
          actions={actions}
          loading={loading}
          page={page}
          pageSize={10}
          totalRecords={totalRecords}
          onChangePage={setPage}
          showRowsPerPage={false}
        />
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setInvoiceToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Invoice"
        description="Are you sure you want to delete this invoice? This action cannot be undone."
        isDeleting={isDeleting}
      />

      {/* Cancel Confirmation Box */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setInvoiceToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Invoice"
        description="Are you sure you want to cancel this invoice? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />

      <DocumentEmailModal
        isOpen={!!emailInvoice}
        onClose={() => setEmailInvoice(null)}
        docType="Invoice"
        moduleLabel="Store"
        docCode={emailInvoice?.code || emailInvoice?.otmi_code || (emailInvoice?.id ? `INV-${emailInvoice.id}` : '')}
        partyLabel="Customer"
        partyName={(() => {
          const c = emailInvoice?.otmi_customer_id || emailInvoice?.raw?.otmi_customer_id;
          return typeof c === 'object' ? (c?.com_name || c?.com_displayname || '') : (emailInvoice?.customerName || '');
        })()}
        companyId={(() => {
          const c = emailInvoice?.otmi_customer_id || emailInvoice?.raw?.otmi_customer_id;
          return typeof c === 'object' ? c?.id : c;
        })()}
        defaultToEmails={(() => {
          const c = emailInvoice?.otmi_customer_id || emailInvoice?.raw?.otmi_customer_id;
          return typeof c === 'object' && c?.com_email ? [c.com_email] : [];
        })()}
        summaryRows={emailInvoice ? [
          { label: 'Invoice No', value: emailInvoice.code || emailInvoice.otmi_code || '-' },
          { label: 'Invoice Date', value: emailInvoice.date || emailInvoice.otmi_invoice_date ? String(emailInvoice.date || emailInvoice.otmi_invoice_date).slice(0, 10) : '-' },
          { label: 'Invoice Amount', value: String(emailInvoice.invoiceAmount ?? emailInvoice.otmi_invoice_amount ?? '-') },
        ] : []}
      />
    </motion.div>
  );
}
