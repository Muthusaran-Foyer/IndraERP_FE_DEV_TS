import { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  FileText,
  DollarSign,
  Clock,
  TrendingUp,
  Eye,
} from 'lucide-react';
import { format } from 'date-fns';
import { CustomerOfferFilterPopover, CustomerOfferFilters } from './CustomerOfferFilterPopover';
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
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { tradingCustomerOfferService } from '@/services/trading/tradingCustomerOfferService';
import { dropdownService } from '@/services/dropdownService';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles } from '@/utils/approvalStatusUtils';
import { Ban } from 'lucide-react';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

const statuses = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
  { label: 'Auto Approved', value: 'Auto Approved' },
];


const statusStyles = {
  pending: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  approved: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  rejected: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
  expired: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export default function TradingCustomerOfferPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [dateFilters, setDateFilters] = useState<{ dateFrom?: Date; dateTo?: Date }>({});
  const [filters, setFilters] = useState<CustomerOfferFilters>({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [offerToDelete, setOfferToDelete] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [offerToCancel, setOfferToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCustomers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const [kpiCurrency, setKpiCurrency] = useState<string>('INR');

  const currenciesList = useMemo(() => {
    return Array.isArray(curData) ? curData : curData?.data || [];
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

  const { data: ptData } = useQuery({
    queryKey: ['paymentTerms'],
    queryFn: () => dropdownService.getPaymentTerms()
  });

  const paymentTermsList = useMemo(() => {
    return Array.isArray(ptData) ? ptData : ptData?.data || [];
  }, [ptData]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('customer-offer', {
    business_type: 'trading',
    currency: kpiCurrency,
    from_date: filters.startDate,
    to_date: filters.endDate,
  });

  const renderKpiHeaderRight = (card: any) => {
    const titleLower = (card.title || '').toLowerCase();
    const keyLower = (card.key || '').toLowerCase();
    const isValueCard =
      titleLower.includes('offer value') ||
      titleLower.includes('order value') ||
      titleLower.includes('total value') ||
      keyLower.includes('offer_value') ||
      keyLower.includes('order_value') ||
      keyLower.includes('total_value');

    if (!isValueCard) return null;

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

  // Main React Query for Customer Offers
  const { data, isLoading: loading, refetch } = useQuery({
    queryKey: ['tradingCustomerOffers', currentPage, activeSearch, statusFilter, dateFilters, companiesList, currenciesList, paymentTermsList, filters],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await tradingCustomerOfferService.searchOffers(currentPage, activeSearch);
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromDate = filters.from || filters.startDate;
        if (fromDate && String(fromDate).trim()) {
          payload.from = String(fromDate).split(' ')[0].trim();
        }

        const toDate = filters.to || filters.endDate;
        if (toDate && String(toDate).trim()) {
          payload.to = String(toDate).split(' ')[0].trim();
        }

        const customerVals = filters.customer || filters.customerId;
        if (Array.isArray(customerVals) && customerVals.length > 0) {
          const custNums = customerVals.map((v: any) => Number(v)).filter(n => !isNaN(n));
          if (custNums.length > 0) payload.customer = custNums;
        }

        const enquiryVals = filters.enquiry || filters.enquiryId;
        if (Array.isArray(enquiryVals) && enquiryVals.length > 0) {
          const enqNums = enquiryVals.map((v: any) => Number(v)).filter(n => !isNaN(n));
          if (enqNums.length > 0) payload.enquiry = enqNums;
        }

        const salesPersonVals = filters.sales_person || filters.salesPersonId;
        if (Array.isArray(salesPersonVals) && salesPersonVals.length > 0) {
          const spNums = salesPersonVals.map((v: any) => Number(v)).filter(n => !isNaN(n));
          if (spNums.length > 0) payload.sales_person = spNums;
        }

        const approvalStatusVals = filters.approvalstatus
          ? (Array.isArray(filters.approvalstatus) ? filters.approvalstatus : [filters.approvalstatus])
          : [];
        if (approvalStatusVals.length > 0) {
          payload.approvalstatus = approvalStatusVals;
        }

        const codeVal = filters.code || filters.offerCode;
        if (codeVal && String(codeVal).trim()) {
          payload.code = String(codeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          res = await tradingCustomerOfferService.filterOffers(payload);
        } else {
          res = await tradingCustomerOfferService.getOffers(currentPage);
        }
      }

      const rawData = res?.results || res?.data?.results || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

      const mappedOffers = rawData.map((item: any) => {
        const itemDetails =
          item.TblQuotationheaderinQuotationdetailsTrading ||
          item.tblquotationheaderinquotationdetailstrading ||
          item.TblQuotationdetailsTrading ||
          item.tblquotationdetailstrading ||
          item.details ||
          item.items ||
          item.quotation_details ||
          [];
        const calculatedTotal = itemDetails.reduce((sum: number, child: any) => {
          const q = parseFloat(child.qd_quantity) || 0;
          const p = parseFloat(child.qd_unit_price) || 0;
          return sum + (q * p);
        }, 0);

        let validUntil = '';
        if (item.q_date && item.q_validity_days) {
          const d = new Date(item.q_date);
          d.setDate(d.getDate() + parseInt(item.q_validity_days));
          validUntil = format(d, 'yyyy-MM-dd');
        }

        // Customer Name lookup
        let customerName = '';
        const cust = item.q_customer_id;
        if (cust && typeof cust === 'object') {
          customerName = cust.com_name || cust.com_displayname || cust.name || String(cust.id);
        } else if (cust) {
          const match = companiesList.find((c: any) => String(c.id) === String(cust));
          if (match) customerName = match.name || match.com_name || match.company_name;
        }
        if (!customerName) {
          customerName = `Company #${cust || 'N/A'}`;
        }

        // Payment Terms lookup
        let paymentTermsName = '-';
        if (typeof item.q_payment_terms === 'object' && item.q_payment_terms !== null) {
          paymentTermsName = item.q_payment_terms.pt_name || item.q_payment_terms.name || '-';
        } else if (item.q_payment_terms) {
          const match = paymentTermsList.find((p: any) => String(p.id) === String(item.q_payment_terms));
          paymentTermsName = match?.pt_name || match?.name || String(item.q_payment_terms);
        }

        return {
          id: String(item.id),
          offerDate: item.q_date ? new Date(item.q_date).toISOString().split('T')[0] : '',
          quotationCode: item.q_code || `QT-${item.id}`,
          customerName: customerName,
          salesPerson: item.q_sales_person?.username || item.q_sales_person || '',
          paymentTerms: paymentTermsName,
          deliveryTerms: item.q_delivery_terms || '-',
          enquiryCode: item.q_enquiry_id ? `ENQ-${item.q_enquiry_id}` : '-',
          validUntil: validUntil,
          currencySymbol: getCurrencySymbol(item.q_currency_code || item.qh_currency_code || item.qh_currency?.currency_code || item.qh_currency?.id || item.qh_currency || item.q_currency || item.currency_id || item.currency, currenciesList),
          totalValue: parseFloat(item.q_total_value) || calculatedTotal,
          approvalStatus: resolveTradingApprovalStatus(item),
          rawItem: item
        };
      });

      const totalCount = res?.count || res?.total || mappedOffers.length;
      return { offers: mappedOffers, totalRecords: totalCount };
    }
  });

  const offers = data?.offers || [];
  const totalRecords = data?.totalRecords || 0;
  const totalPages = Math.ceil(totalRecords / pageSize);

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'offerDate',
      header: 'Date',
      width: 120,
      render: (c: any) => <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{c.offerDate ? c.offerDate.split('-').reverse().join('-') : ''}</span>
    },
    {
      key: 'quotationCode',
      header: 'Code',
      width: 120,
      render: (c: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/customer-offer/overview/${c.id}`)}
        >
          {c.quotationCode}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer name',
      width: 200,
      render: (c: any) => <div className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{c.customerName}</div>
    },
    {
      key: 'enquiryCode',
      header: 'Enquiry code',
      width: 120,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">{c.enquiryCode}</span>
    },
    {
      key: 'salesPerson',
      header: 'Sales person',
      width: 150,
      render: (c: any) => (
        <div className="flex items-center gap-2">
          {c.salesPerson ? (
            <div className="h-6 w-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-500 border border-slate-200 dark:border-slate-700 dark:text-slate-400 shrink-0">
              {String(c.salesPerson).split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
            </div>
          ) : null}
          <span className="text-xs text-slate-600 font-semibold tracking-tight dark:text-slate-300 truncate">{c.salesPerson || '-'}</span>
        </div>
      )
    },
    {
      key: 'paymentTerms',
      header: 'Payment terms',
      width: 150,
      render: (c: any) => {
        const val =
          (typeof c.paymentTerms === 'object' && c.paymentTerms !== null
            ? c.paymentTerms?.pt_name || c.paymentTerms?.name
            : c.paymentTerms) ||
          c.rawItem?.q_payment_terms?.pt_name ||
          c.rawItem?.q_payment_terms?.name ||
          '-';
        return (
          <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400 truncate block max-w-[150px]">
            {val}
          </span>
        );
      }
    },
    {
      key: 'deliveryTerms',
      header: 'Delivery terms',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400 truncate block max-w-[150px]">{c.deliveryTerms}</span>
    },
    {
      key: 'validUntil',
      header: 'Validity',
      width: 120,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">{c.validUntil ? c.validUntil.split('-').reverse().join('-') : ''}</span>
    },
    {
      key: 'totalValue',
      header: 'Value',
      width: 120,
      className: "text-right",
      render: (c: any) => <span className="text-right font-semibold text-slate-900 dark:text-white text-xs">{c.currencySymbol || '$'} {c.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    },
    {
      key: 'approvalStatus',
      header: 'Status',
      width: 130,
      type: 'status' as const,
      options: statuses,
      render: (c: any) => {
        const status = c.approvalStatus || resolveTradingApprovalStatus(c.rawItem || c);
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
  ], [navigate, primaryColor]);

  const actions = (c: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(c.rawItem || c);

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
              <DropdownMenuLabel>Offer actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/customer-offer/overview/${c.id}`)}>
                <Eye className="h-4 w-4 text-blue-500" /> View details
              </DropdownMenuItem>

              <DropdownMenuItem
                disabled={!isEditAllowed}
                className={cn(
                  "gap-2 font-medium",
                  !isEditAllowed
                    ? "opacity-50 text-slate-400 dark:text-slate-500 cursor-not-allowed select-none"
                    : "cursor-pointer text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                )}
                onClick={(e) => {
                  if (!isEditAllowed) {
                    e.preventDefault();
                    if (isPending) {
                      toast.error("Editing is restricted while offer is pending approval. Please cancel the offer to make edits.");
                    } else if (isApproved) {
                      toast.error("Offer is approved. Editing is disabled.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/trading/customer-offer/edit/${c.id}`);
                }}
                title={
                  !isEditAllowed
                    ? isPending
                      ? "Offer is pending approval. Cancel the offer to make edits."
                      : "Offer is approved. Editing is disabled."
                    : "Edit details"
                }
              >
                <Edit className="h-4 w-4 text-emerald-600" /> Edit details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setOfferToCancel(c);
                    setCancelDialogOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel offer
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuGroup>
              <DropdownMenuItem
                className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                onClick={() => {
                  setOfferToDelete(c.id);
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

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tradingCustomerOfferService.deleteOffer(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Offer deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingCustomerOffers'] });
      setDeleteModalOpen(false);
      setOfferToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting offer:', error);
      toast.error('Failed to delete offer');
    }
  });

  const confirmDelete = () => {
    if (offerToDelete) {
      deleteMutation.mutate(offerToDelete);
    }
  };

  const handlePrint = () => window.print();

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const apiFilters: any = {};
      const fromDate = filters.from || filters.startDate;
      if (fromDate) apiFilters.from = String(fromDate).split(' ')[0].trim();
      const toDate = filters.to || filters.endDate;
      if (toDate) apiFilters.to = String(toDate).split(' ')[0].trim();
      const customerVals = filters.customer || filters.customerId;
      if (Array.isArray(customerVals) && customerVals.length > 0) {
        apiFilters.customer = customerVals.map(Number).filter(n => !isNaN(n));
      }
      const enquiryVals = filters.enquiry || filters.enquiryId;
      if (Array.isArray(enquiryVals) && enquiryVals.length > 0) {
        apiFilters.enquiry = enquiryVals.map(Number).filter(n => !isNaN(n));
      }
      const salesPersonVals = filters.sales_person || filters.salesPersonId;
      if (Array.isArray(salesPersonVals) && salesPersonVals.length > 0) {
        apiFilters.sales_person = salesPersonVals.map(Number).filter(n => !isNaN(n));
      }
      if (filters.approvalstatus && filters.approvalstatus.length > 0) {
        apiFilters.approvalstatus = filters.approvalstatus;
      }
      const codeVal = filters.code || filters.offerCode;
      if (codeVal) apiFilters.code = String(codeVal).trim();

      const blob = await tradingCustomerOfferService.exportOffers(activeSearch, apiFilters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `customer_offers_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Customer offers exported successfully');
    } catch (error) {
      console.error('Failed to export:', error);
      toast.error('Failed to export customer offers');
    } finally {
      setIsExporting(false);
    }
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, 5, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };

  const dateFromStr = dateFilters.dateFrom ? format(dateFilters.dateFrom, 'yyyy-MM-dd') : '';
  const dateToStr = dateFilters.dateTo ? format(dateFilters.dateTo, 'yyyy-MM-dd') : '';

  const hasActiveFilter = Boolean(searchQuery || activeSearch || Object.keys(filters).length > 0 || (statusFilter && statusFilter !== 'all'));
  const hasDataOrFilter = Boolean(totalRecords > 0 || offers.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-3"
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
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Customer offer</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Customer Offer Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} {totalRecords === 1 ? 'OFFER REGISTERED' : 'OFFERS REGISTERED'}
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <CustomerOfferFilterPopover
                  onApply={(f) => {
                    setFilters(f);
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
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {isExporting ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} renderCardHeaderRight={renderKpiHeaderRight} />

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border p-3 shadow-sm text-left bg-white dark:bg-slate-900 dark:border-slate-800 space-y-3">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-sm text-slate-500 mb-3 min-w-0">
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
                    placeholder="Search by code or customer..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* Create Action */}
            <Button
              className="h-9 px-4 shrink-0 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center text-white"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/customer-offer/create')}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Create offer
            </Button>
          </div>
        </div>
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={offers}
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
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Offer"
        description="Are you sure you want to delete this offer? This action cannot be undone."
      />

      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Customer Offer"
        code={offerToCancel?.offer_no || offerToCancel?.offerCode || offerToCancel?.q_code || (offerToCancel?.id ? `#${offerToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!offerToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingCustomerOfferService.updateOffer(offerToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Customer offer cancelled successfully! It is now unlocked for editing.");
            queryClient.invalidateQueries({ queryKey: ['tradingCustomerOffers'] });
            refetch();
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel customer offer");
          } finally {
            setIsCancelling(false);
            setOfferToCancel(null);
          }
        }}
      />
    </motion.div>
  );
}
