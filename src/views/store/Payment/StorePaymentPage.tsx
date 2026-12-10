import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Euro,
  Ban
} from 'lucide-react';
import { format } from 'date-fns';
import { StorePaymentFilterPopover, StorePaymentFilters } from './StorePaymentFilterPopover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { handleDeleteResponseToast, resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { storePaymentService } from '@/services/store/storePaymentService';
import { cn } from '@/lib/utils';
import { dropdownService } from '@/services/dropdownService';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Received', value: 'Received' },
  { label: 'Verified', value: 'Verified' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
];

export default function StorePaymentPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [filters, setFilters] = useState<StorePaymentFilters>({});
  const [kpiCurrency, setKpiCurrency] = useState<string>('INR');

  // Fetch currencies from API
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies(),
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
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [paymentToCancel, setPaymentToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!paymentToCancel) return;
    try {
      setIsCancelling(true);
      await storePaymentService.patch(paymentToCancel.id, { approvalstatus: 'CANCELLED' });
      toast.success('Payment cancelled successfully');
      setCancelModalOpen(false);
      setPaymentToCancel(null);
      queryClient.invalidateQueries({ queryKey: ['storePayments'] });
    } catch (error: any) {
      toast.error(error?.message || 'Failed to cancel payment');
    } finally {
      setIsCancelling(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Fetch Store Payments
  const { data, isLoading: loading } = useQuery({
    queryKey: ['storePayments', currentPage, activeSearch, filters],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await storePaymentService.searchPayments(currentPage, activeSearch);
      } else {
        const apiFilters: any = {};
        if (filters.from) apiFilters.from = filters.from;
        if (filters.to) apiFilters.to = filters.to;
        if (filters.customer_id) apiFilters.customer_id = filters.customer_id;
        if (filters.min_amount) apiFilters.min_amount = filters.min_amount;
        if (filters.max_amount) apiFilters.max_amount = filters.max_amount;
        if (filters.code) apiFilters.code = filters.code;
        if (filters.approvalstatus && filters.approvalstatus !== 'all') apiFilters.approvalstatus = filters.approvalstatus;

        if (Object.keys(apiFilters).length > 0) {
          res = await storePaymentService.filterPayments(currentPage, apiFilters);
        } else {
          res = await storePaymentService.getPayments(currentPage);
        }
      }
      return res;
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => storePaymentService.deletePayment(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Store payment deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['storePayments'] });
      setDeleteModalOpen(false);
      setPaymentToDelete(null);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete store payment');
      setDeleteModalOpen(false);
    }
  });

  const handleDeleteConfirm = () => {
    if (paymentToDelete) {
      deleteMutation.mutate(paymentToDelete);
    }
  };

  const exportMutation = useMutation({
    mutationFn: () => storePaymentService.exportPayments(filters),
    onSuccess: (res: any) => {
      const blob = new Blob([res?.data || res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `store_payments_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Store payments exported successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to export store payments');
    }
  });

  const rawList = useMemo(() => {
    if (!data) return [];
    const rootData = data.data !== undefined ? data.data : data;
    const list = Array.isArray(rootData)
      ? rootData
      : (Array.isArray(rootData?.results) ? rootData.results : []);
    const seen = new Set();
    return list.filter((item: any) => {
      const id = item.ip_id || item.id;
      if (!id) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [data]);

  const totalCount = useMemo(() => {
    if (!data) return 0;
    const rootData = data.data !== undefined ? data.data : data;
    return rootData?.count || rawList.length || 0;
  }, [data, rawList]);

  const transformedData = useMemo(() => {
    return rawList.map((item: any, index: number) => {
      const pId = item.ip_id || item.id;
      const pCode = item.ip_code || item.payment_no || `SIP-${pId}`;

      let invoiceCode = 'N/A';
      if (item.ip_invoice_id && typeof item.ip_invoice_id === 'object') {
        invoiceCode = item.ip_invoice_id.otmi_code || item.ip_invoice_id.otoi_code || item.ip_invoice_id.code || `SINV-${item.ip_invoice_id.id}`;
      } else if (item.ip_invoice_id) {
        invoiceCode = `SINV-${item.ip_invoice_id}`;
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

      const bankInfo = [item.ip_bank_name, item.ip_branch_name].filter(Boolean).join(' - ') || 'N/A';

      return {
        id: pId,
        slNo: (currentPage - 1) * pageSize + index + 1,
        date: formattedDate,
        code: pCode,
        invoiceCode,
        customer: custName,
        paymentMode: item.ip_payment_mode || item.payment_mode || 'N/A',
        referenceNo: item.ip_reference_no || item.cheque_ref_no || 'N/A',
        bankInfo,
        amount: `€ ${numAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
        status: item.ip_status || item.status || 'Pending',
        isVerified: item.is_verified || false,
        rawItem: item
      };
    });
  }, [rawList, currentPage, pageSize]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('payment', {
    business_type: 'store',
    com_key: 1,
    currency: kpiCurrency,
    from_date: filters.from,
    to_date: filters.to,
  });

  const renderKpiHeaderRight = (card: any) => {
    const titleLower = (card.title || '').toLowerCase();
    const keyLower = (card.key || '').toLowerCase();
    const isTargetCard =
      titleLower.includes('total amount received') ||
      titleLower.includes('amount received') ||
      titleLower.includes('total received') ||
      titleLower.includes('received') ||
      titleLower.includes('amount') ||
      keyLower.includes('total_amount_received') ||
      keyLower.includes('amount_received') ||
      keyLower.includes('total_received') ||
      keyLower.includes('amount');

    if (!isTargetCard) return null;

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
      header: 'SL.',
      width: 60,
      render: (_: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      )
    },
    {
      key: 'date',
      header: 'DATE',
      width: 110,
      render: (row: any) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {row.date}
        </span>
      )
    },
    {
      key: 'code',
      header: 'PAYMENT CODE',
      width: 150,
      render: (row: any) => (
        <button
          onClick={() => navigate(`/store/payment/overview/${row.id}`)}
          className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline uppercase"
        >
          {row.code}
        </button>
      )
    },
    {
      key: 'invoiceCode',
      header: 'INVOICE CODE',
      width: 140,
      render: (row: any) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
          {row.invoiceCode}
        </span>
      )
    },
    {
      key: 'customer',
      header: 'CUSTOMER',
      width: 190,
      render: (row: any) => (
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase truncate max-w-[190px] block">
          {row.customer}
        </span>
      )
    },
    {
      key: 'paymentMode',
      header: 'MODE',
      width: 120,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">
          {row.paymentMode}
        </span>
      )
    },
    {
      key: 'referenceNo',
      header: 'REFERENCE NO',
      width: 140,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 font-mono">
          {row.referenceNo}
        </span>
      )
    },
    {
      key: 'bankInfo',
      header: 'BANK & BRANCH',
      width: 160,
      render: (row: any) => (
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[160px] block">
          {row.bankInfo}
        </span>
      )
    },
    {
      key: 'amount',
      header: 'AMOUNT',
      width: 120,
      render: (row: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
          {row.amount}
        </span>
      )
    },
    {
      key: 'approvalstatus',
      header: 'APPROVAL STATUS',
      width: 140,
      render: (row: any) => {
        const rawData = row.rawItem || row.raw || row;
        const status = resolveApprovalStatus(rawData);
        return (
          <span className={cn(
            "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border",
            approvalStatusBadgeStyles[status] || "bg-slate-100 text-slate-700"
          )}>
            {status}
          </span>
        );
      }
    }
  ], [currentPage, pageSize]);

  const renderActions = (row: any) => {
    const rawData = row.rawItem || row.raw || row;
    const { isEditAllowed, canCancel, isCancelled, isRejected } = getStoreApprovalFlowState(rawData);

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg rounded-xl p-1">
          <DropdownMenuLabel className="text-[11px] font-medium text-slate-400 px-2 py-1">
            Payment actions
          </DropdownMenuLabel>
          <DropdownMenuItem
            onClick={() => navigate(`/store/payment/overview/${row.id}`)}
            className="text-xs flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Eye className="w-3.5 h-3.5 text-blue-500" />
            <span>View details</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!isEditAllowed}
            onClick={() => navigate(`/store/payment/edit/${row.id}`)}
            className={cn(
              "text-xs flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded-md text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800",
              !isEditAllowed && "opacity-50 cursor-not-allowed pointer-events-none"
            )}
          >
            <Edit className="w-3.5 h-3.5 text-emerald-500" />
            <span>Edit details</span>
          </DropdownMenuItem>
          {canCancel && (
            <>
              <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 my-1" />
              <DropdownMenuItem
                onClick={() => {
                  setPaymentToCancel(row);
                  setCancelModalOpen(true);
                }}
                className="text-xs flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded-md text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30"
              >
                <Ban className="w-3.5 h-3.5 text-amber-500" />
                <span>Cancel Payment</span>
              </DropdownMenuItem>
            </>
          )}
          {!isCancelled && !isRejected && (
            <>
              <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 my-1" />
              <DropdownMenuItem
                onClick={() => {
                  setPaymentToDelete(row.id);
                  setDeleteModalOpen(true);
                }}
                className="text-xs flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>Delete payment</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Store Payment Details
          </h1>
          <p className="text-xs font-semibold text-rose-500 dark:text-rose-400 tracking-wider uppercase mt-0.5">
            {totalCount} PAYMENTS REGISTERED
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <StorePaymentFilterPopover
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending}
            className="h-9 px-3 gap-2 text-xs font-medium border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{exportMutation.isPending ? 'Exporting...' : 'Export'}</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} renderCardHeaderRight={renderKpiHeaderRight} className="mb-4" />

      {/* Toolbar & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2">
        <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          Total records: <span className="font-bold text-slate-900 dark:text-slate-100">{totalCount}</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by code, UTR, or customer..."
              className="w-full h-9 pl-9 pr-4 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>

          <Button
            onClick={() => navigate('/store/payment/create')}
            className="h-9 px-4 text-xs font-semibold bg-rose-500 hover:bg-rose-600 text-white rounded-lg gap-2 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Payment</span>
          </Button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <ReusableTable
          data={transformedData}
          columns={columns}
          actions={renderActions}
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

      {/* Confirmation Delete Modal */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Store Payment"
        description="Are you sure you want to delete this payment? This action cannot be undone."
      />

      {/* Confirmation Cancel Modal */}
      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setPaymentToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        title="Cancel Payment"
        description="Are you sure you want to cancel this payment? This will update the approval status to CANCELLED."
        isCancelling={isCancelling}
      />
    </div>
  );
}
