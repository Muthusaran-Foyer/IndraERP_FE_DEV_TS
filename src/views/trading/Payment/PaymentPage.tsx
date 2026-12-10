import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  Clock,
  Printer,
  CheckCircle2,
  CreditCard,
  IndianRupee
} from 'lucide-react';
import { format } from 'date-fns';
import { PaymentFilterPopover, PaymentFilters } from './PaymentFilterPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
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
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { tradingPaymentService } from '@/services/trading/tradingPaymentService';
import { dropdownService } from '@/services/dropdownService';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function TradingPaymentPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [filters, setFilters] = useState<PaymentFilters>({});
  const [kpiCurrency, setKpiCurrency] = useState<string>('INR');

  // Fetch currencies for KPI and lookup
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || curData?.results || [];
  }, [curData]);

  const currencyOptions = useMemo(() => {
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

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<string | number | null>(null);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Main React Query for Invoice Payments
  const { data, isLoading: loading } = useQuery({
    queryKey: ['tradingPayments', currentPage, activeSearch, statusFilter, filters],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await tradingPaymentService.searchPayments(currentPage, activeSearch);
      } else {
        const hasAdvancedFilters = filters && Object.entries(filters).some(([key, val]) => {
          if (key === 'page' || key === 'paginate') return false;
          if (val === undefined || val === null || val === '' || val === 'all') return false;
          return true;
        });
        const hasStatusFilter = statusFilter && statusFilter !== 'all';

        if (hasAdvancedFilters || hasStatusFilter) {
          const apiFilters: any = {
            page: currentPage,
            paginate: true,
            ...filters,
          };
          if (hasStatusFilter && !apiFilters.status) {
            apiFilters.status = statusFilter;
          }
          res = await tradingPaymentService.filterPayments(currentPage, apiFilters);
        } else {
          res = await tradingPaymentService.getPayments(currentPage);
        }
      }
      return res;
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => tradingPaymentService.deletePayment(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Payment record deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingPayments'] });
      setDeleteModalOpen(false);
      setPaymentToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete payment record');
      setDeleteModalOpen(false);
    }
  });

  const handleDeleteConfirm = () => {
    if (paymentToDelete) {
      deleteMutation.mutate(paymentToDelete);
    }
  };

  const exportMutation = useMutation({
    mutationFn: () => tradingPaymentService.exportPayments(filters),
    onSuccess: (res: any) => {
      const blob = new Blob([res?.data || res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `trading_payments_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Trading payments exported successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to export trading payments');
    }
  });

  const rawList = useMemo(() => {
    if (!data) return [];
    const rootData = data.data !== undefined ? data.data : data;
    if (Array.isArray(rootData)) return rootData;
    if (Array.isArray(rootData?.results)) return rootData.results;
    return [];
  }, [data]);

  const totalCount = useMemo(() => {
    if (!data) return 0;
    const rootData = data.data !== undefined ? data.data : data;
    return rootData?.count || rawList.length || 0;
  }, [data, rawList]);

  const transformedData = useMemo(() => {
    return rawList.map((item: any, index: number) => {
      const pId = item.ip_id || item.id;
      const pCode = item.ip_code || item.payment_no || `IP-${pId}`;

      let invoiceCode = 'N/A';
      if (item.ip_invoice_id && typeof item.ip_invoice_id === 'object') {
        invoiceCode = item.ip_invoice_id.otoi_code || item.ip_invoice_id.code || `INV-${item.ip_invoice_id.id}`;
      } else if (item.ip_invoice_id) {
        invoiceCode = `INV-${item.ip_invoice_id}`;
      }

      let custName = 'N/A';
      if (item.ip_customer_id && typeof item.ip_customer_id === 'object') {
        custName = item.ip_customer_id.com_displayname || item.ip_customer_id.com_name || item.ip_customer_id.name || custName;
      } else if (item.ip_customer_id) {
        custName = `Customer #${item.ip_customer_id}`;
      } else if (item.customer_name) {
        custName = item.customer_name;
      }

      const pDate = item.ip_payment_date || item.payment_date || item.created_date;
      const formattedDate = pDate ? format(new Date(pDate), 'dd-MM-yyyy') : 'N/A';
      const numAmount = Number(item.ip_amount || item.amount || 0);

      return {
        id: pId,
        slNo: (currentPage - 1) * pageSize + index + 1,
        date: formattedDate,
        code: pCode,
        invoiceCode,
        customer: custName,
        paymentMode: item.ip_payment_mode || item.payment_mode || 'N/A',
        referenceNo: item.ip_reference_no || item.cheque_ref_no || 'N/A',
        bankName: item.ip_bank_name || item.bank_name || 'N/A',
        amount: `₹${numAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
        status: item.ip_status || item.status || 'Pending',
        approval: item.ip_approval !== undefined ? item.ip_approval : 0,
        rawItem: item
      };
    });
  }, [rawList, currentPage, pageSize]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('payment', {
    business_type: 'trading',
    currency: kpiCurrency,
    from_date: filters.from,
    to_date: filters.to,
  });

  const renderKpiHeaderRight = (card: any) => {
    const titleLower = (card.title || '').toLowerCase();
    const keyLower = (card.key || '').toLowerCase();
    const isAmountReceived =
      titleLower.includes('amount received') ||
      titleLower.includes('total amount received') ||
      titleLower.includes('received amount') ||
      titleLower.includes('total received') ||
      titleLower.includes('amount') ||
      keyLower.includes('amount_received') ||
      keyLower.includes('total_amount_received') ||
      keyLower.includes('received_amount') ||
      keyLower.includes('total_received') ||
      keyLower.includes('amount');

    if (!isAmountReceived) return null;

    return (
      <Select value={kpiCurrency} onValueChange={(val) => setKpiCurrency(val || 'INR')}>
        <SelectTrigger className="h-6 text-[10px] px-2 py-0 font-bold border rounded-md bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:ring-0 focus:ring-offset-0 min-w-[70px] max-w-[100px] shadow-none cursor-pointer">
          <SelectValue placeholder="INR" />
        </SelectTrigger>
        <SelectContent className="text-xs min-w-[130px]">
          {currencyOptions.map((c) => (
            <SelectItem key={c.code} value={c.code} className="text-xs cursor-pointer">
              {c.code} {c.symbol ? `(${c.symbol})` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (_: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      )
    },
    {
      key: 'code',
      header: 'Payment Code',
      width: 150,
      render: (row: any) => (
        <span
          onClick={() => navigate(`/trading/payment/overview/${row.id}`)}
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer uppercase"
          style={{ color: primaryColor }}
        >
          {row.code}
        </span>
      )
    },
    {
      key: 'invoiceCode',
      header: 'Invoice Code',
      width: 140,
      render: (row: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
          {row.invoiceCode}
        </span>
      )
    },
    {
      key: 'customer',
      header: 'Customer',
      width: 180,
      render: (row: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase truncate max-w-[180px] block">
          {row.customer}
        </span>
      )
    },
    {
      key: 'date',
      header: 'Date',
      width: 110,
      render: (row: any) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {row.date}
        </span>
      )
    },
    {
      key: 'paymentMode',
      header: 'Payment Mode',
      width: 130,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">
          {row.paymentMode}
        </span>
      )
    },
    {
      key: 'referenceNo',
      header: 'Reference No',
      width: 140,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
          {row.referenceNo}
        </span>
      )
    },
    {
      key: 'bankName',
      header: 'Bank Name',
      width: 130,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-medium uppercase">
          {row.bankName}
        </span>
      )
    },
    {
      key: 'amount',
      header: 'Amount',
      width: 120,
      className: 'text-right',
      render: (row: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white">
          {row.amount}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      className: 'text-center',
      render: (row: any) => {
        const st = (row.status || 'Pending').toLowerCase();
        let badgeStyle = "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800";
        if (st === 'verified' || st === 'received' || st === 'approved') {
          badgeStyle = "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800";
        } else if (st === 'rejected' || st === 'cancelled') {
          badgeStyle = "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800";
        }
        return (
          <Badge
            variant="outline"
            className={cn("text-[10px] px-2.5 py-0.5 rounded-full font-semibold border uppercase tracking-wider", badgeStyle)}
          >
            {row.status}
          </Badge>
        );
      }
    }
  ], [currentPage, pageSize, navigate, primaryColor]);

  const actions = (row: any) => {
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
              <DropdownMenuLabel>Payment actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                onClick={() => navigate(`/trading/payment/overview/${row.id}`)}
              >
                <Eye className="h-4 w-4 text-blue-600" /> View details
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                onClick={() => navigate(`/trading/payment/edit/${row.id}`)}
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit details
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => {
                  setPaymentToDelete(row.id);
                  setDeleteModalOpen(true);
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete record
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const hasActiveFilter = Boolean(
    searchQuery ||
    Object.keys(filters).some(
      (k) =>
        k !== 'page' &&
        k !== 'paginate' &&
        (filters as any)[k] !== undefined &&
        (filters as any)[k] !== '' &&
        (filters as any)[k] !== 'all'
    ) ||
    (statusFilter && statusFilter !== 'all')
  );
  const hasDataOrFilter = Boolean(totalCount > 0 || rawList.length > 0 || hasActiveFilter);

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
              <BreadcrumbPage className="font-bold">Payment</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Payment Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalCount} PAYMENTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <PaymentFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    if (f.status && f.status !== 'all') {
                      setStatusFilter(f.status);
                    } else {
                      setStatusFilter('all');
                    }
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}
              <button
                onClick={() => exportMutation.mutate()}
                disabled={exportMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {exportMutation.isPending ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid
        cards={kpiCards}
        isLoading={isLoadingKpi}
        renderCardHeaderRight={renderKpiHeaderRight}
        className="mb-2"
      />

      {/* Main Content Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col mb-2">
        {/* Upper table toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-2 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalCount}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                <Input
                  placeholder="Search by code, UTR, or customer..."
                  className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/payment/create')}
            >
              <Plus className="h-4 w-4" /> Create Payment
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            data={transformedData}
            columns={columns}
            actions={actions}
            loading={loading}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalCount}
            showRowsPerPage={false}
            onChangePage={setCurrentPage}
            onChangePageSize={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Confirmation Delete Modal */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        isDeleting={deleteMutation.isPending}
        title="Delete Payment Record"
        description="Are you sure you want to delete this payment record? This action cannot be undone."
      />
    </motion.div>
  );
}
