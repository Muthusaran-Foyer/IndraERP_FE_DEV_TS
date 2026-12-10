import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { 
  Plus, 
  Search, 
  Download, 
  MoreHorizontal, 
  Edit, 
  Trash2, 
  Eye,
  FileText,
  DollarSign,
  Briefcase,
  Clock,
  TrendingUp,
  Package,
  Copy,
  CheckCircle2,
  Mail,
  Ban
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { storeCustomerOfferService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { apiClient } from '@/lib/api-client';
import { AdvancedFilter, FilterResult, FilterHeaderOption } from '@/components/store/advancedFilter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
import { EmailCustomerModal } from '@/components/store/EmailCustomerModal';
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
import { useStoreCustomerOfferStore } from '@/store/useStoreCustomerOfferStore';
import { cn } from '@/lib/utils';
import { resolveApprovalStatus, approvalStatusBadgeStyles, handleDeleteResponseToast, getStoreApprovalFlowState, APPROVAL_STATUS_FILTER_OPTIONS } from '@/utils/approvalStatusUtils';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';

export default function StoreCustomerOfferPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { 
    offers, 
    loading,
    fetchOffers, 
    deleteOffer,
    page,
    pageSize,
    totalRecords,
    setPage,
    setFilters,
    filters 
  } = useStoreCustomerOfferStore();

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
  const [openSalesPersonPopover, setOpenSalesPersonPopover] = useState(false);
  const [salesPersonSearch, setSalesPersonSearch] = useState('');

  // Currencies Dropdown Query to resolve IDs / custom symbols dynamically
  const { data: curRes } = useQuery({
    queryKey: ['currenciesDropdown'],
    queryFn: () => dropdownService.getCurrencies(),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
  });

  const currenciesList = useMemo(() => {
    return Array.isArray(curRes) ? curRes : curRes?.data?.results || curRes?.data || curRes?.results || [];
  }, [curRes]);

  // Fetch Customer Dropdown: /api/agencyapp/dropdown/company/customer-dropdown/
  const { data: customerDropdownRes } = useQuery({
    queryKey: ['storeCustomerOfferCustomerDropdown'],
    queryFn: async () => {
      try {
        return await apiClient.get('/api/agencyapp/dropdown/company/customer-dropdown/');
      } catch (e) {
        try {
          return await apiClient.get('/api/agencyapp/company/customer-dropdown/');
        } catch {
          return await dropdownService.getCustomerDropdown();
        }
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const customerOptions = useMemo(() => {
    const rawData =
      customerDropdownRes?.data?.results ||
      customerDropdownRes?.data ||
      customerDropdownRes?.results ||
      customerDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];
    return list
      .map((c: any) => {
        const id = c.id ?? c.value ?? c.customer_id ?? c.com_id ?? c.pk;
        const name =
          c.label ||
          c.com_name ||
          c.company_name ||
          c.name ||
          c.customer_name ||
          c.com_displayname ||
          (id ? `Customer #${id}` : '');
        return {
          value: String(id ?? ''),
          label: String(name || ''),
        };
      })
      .filter((opt) => Boolean(opt.value && opt.label && opt.value !== 'undefined'));
  }, [customerDropdownRes]);

  // Fetch Sales Persons Dropdown: /api/agencyapp/dropdown/users/
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['storeCustomerOfferSalesPersonsDropdown'],
    queryFn: async () => {
      try {
        return await apiClient.get('/api/agencyapp/dropdown/users/');
      } catch {
        return await dropdownService.getSalesPersons();
      }
    },
    staleTime: 1000 * 60 * 10,
  });

  const salesPersonOptions = useMemo(() => {
    const raw = Array.isArray(salesPersonsRes)
      ? salesPersonsRes
      : salesPersonsRes?.data?.results || salesPersonsRes?.data || salesPersonsRes?.results || [];
    return raw
      .map((u: any) => {
        if (!u) return null;
        const rawVal = u.value !== undefined && u.value !== null ? u.value : u.id;
        const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim();
        const rawLabel = u.label || u.display_name || (fullName || u.username || u.name);

        if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
          return null;
        }
        return {
          label: String(rawLabel || `User #${rawVal}`),
          value: String(rawVal),
        };
      })
      .filter((u): u is { label: string; value: string } => Boolean(u));
  }, [salesPersonsRes]);

  const filterHeaders: FilterHeaderOption[] = useMemo(() => [
    {
      key: 'offerDate',
      label: 'Date',
      type: 'date',
    },
    {
      key: 'customer',
      label: 'Customer Name',
      type: 'select',
      options: customerOptions,
    },
    {
      key: 'sales_person',
      label: 'Sales Person',
      type: 'select',
      options: salesPersonOptions,
    },
    {
      key: 'approvalstatus',
      label: 'Approval Status',
      type: 'status',
      options: [
        { label: 'All Statuses', value: 'all' },
        ...APPROVAL_STATUS_FILTER_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
      ],
    },
  ], [customerOptions, salesPersonOptions]);

  const dateFromStr = filters.dateFrom ? format(new Date(filters.dateFrom), 'yyyy-MM-dd') : '';
  const dateToStr = filters.dateTo ? format(new Date(filters.dateTo), 'yyyy-MM-dd') : '';

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('customer-offer', {
    business_type: 'store',
    from_date: dateFromStr || undefined,
    to_date: dateToStr || undefined,
  });
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<any>(null);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailOffer, setEmailOffer] = useState<any>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [offerToDelete, setOfferToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteConfirm = async () => {
    if (!offerToDelete) return;
    try {
      setIsDeleting(true);
      const res = await deleteOffer(offerToDelete.id);
      handleDeleteResponseToast(res, 'Customer offer deleted successfully');
      setDeleteModalOpen(false);
      setOfferToDelete(null);
    } catch (error) {
      console.error('Failed to delete customer offer:', error);
      toast.error('Failed to delete customer offer');
    } finally {
      setIsDeleting(false);
    }
  };

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [offerToCancel, setOfferToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!offerToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeCustomerOfferService.patch(offerToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('Customer offer cancelled successfully! It is now unlocked for editing.');
      setCancelModalOpen(false);
      setOfferToCancel(null);
      fetchOffers();
    } catch (error: any) {
      console.error('Failed to cancel customer offer:', error);
      toast.error(error?.message || 'Failed to cancel customer offer');
    } finally {
      setIsCancelling(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, [fetchOffers, page, filters]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const handleExport = async () => {
    const toastId = toast.loading('Exporting customer offers...');
    try {
      await storeCustomerOfferService.export(filters.searchQuery);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export customer offers:', error);
      toast.error('Failed to export customer offers', { id: toastId });
    }
  };

  const statusStyles = {
    pending: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    approved: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    rejected: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
    expired: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/30 dark:text-slate-350 dark:border-slate-700",
    draft: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/30 dark:text-slate-350 dark:border-slate-700",
  };

  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'offerDate',
      header: 'Date',
      render: (off: any) => (
        <span className="text-xs text-slate-655 font-semibold font-mono dark:text-slate-300">
          {new Date(off.offerDate).toLocaleDateString('en-GB').replace(/\//g, '-')}
        </span>
      )
    },
    {
      key: 'quotationCode',
      header: 'Code',
      render: (off: any) => (
        <span 
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight" 
          style={{ color: primaryColor }}
          onClick={() => navigate(`/store/customer-offer/overview/${off.id}`)}
        >
          {off.quotationCode}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer Name',
      render: (off: any) => <span className="text-xs font-bold text-slate-900 border-l dark:border-slate-800 dark:text-white tracking-tight uppercase">{off.customerName}</span>
    },
    {
      key: 'validUntil',
      header: 'Validity',
      render: (off: any) => {
        const val = off.validUntil && off.validUntil !== '' ? off.validUntil : '30 Days';
        return <span className="text-xs text-slate-500 font-mono tracking-tight dark:text-slate-400">{val}</span>;
      }
    },
    {
      key: 'totalValue',
      header: 'Value',
      align: 'right',
      render: (off: any) => {
        const rawCurr = 
          off.currencySymbol || 
          off.currency || 
          off.rawItem?.q_currency_code || 
          off.rawItem?.q_currency_id || 
          off.rawItem?.q_currency || 
          off.rawItem?.qh_currency_code || 
          off.rawItem?.currency_symbol || 
          off.rawItem?.currency_code || 
          off.rawItem?.currency;
        const symbol = getCurrencySymbol(rawCurr, currenciesList);
        const valNum = Number(off.totalValue || 0);
        const formattedVal = valNum.toLocaleString(undefined, { 
          minimumFractionDigits: 2, 
          maximumFractionDigits: 2 
        });
        return (
          <span className="text-xs font-semibold text-slate-900 dark:text-white font-mono">
            {symbol} {formattedVal}
          </span>
        );
      }
    },
    {
      key: 'approvalStatus',
      header: 'Status',
      align: 'center',
      render: (off: any) => {
        const status = resolveApprovalStatus(off.rawItem || off);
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
  ], [navigate, primaryColor, currenciesList]);

  const actions = (off: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getStoreApprovalFlowState(off.raw || off);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-655">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">Offer Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" onClick={() => navigate(`/store/customer-offer/overview/${off.id}`)}>
                <Eye className="h-4 w-4 text-blue-650" /> View Details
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
                      toast.error("Editing is restricted while offer is pending approval. Cancel the offer to make edits.");
                    } else if (isApproved) {
                      toast.error("Offer is approved. Cancel the offer to make edits.");
                    } else {
                      toast.error("Editing is not allowed.");
                    }
                    return;
                  }
                  navigate(`/store/customer-offer/edit/${off.id}`);
                }}
              >
                <Edit className={cn("h-4 w-4", !isEditAllowed ? "text-slate-400" : "text-emerald-600")} /> Edit Offer
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem 
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setOfferToCancel(off);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel offer
                </DropdownMenuItem>
              )}

              {!isCancelled && !isRejected && (
                <>
                  <DropdownMenuItem 
                    className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium" 
                    onClick={() => navigate(`/store/customer-offer/create?offerId=${off.id}`)}
                  >
                    <Copy className="h-4 w-4 text-purple-600" /> Create Offer
                  </DropdownMenuItem>
                  {Boolean(off.is_rfq_generated || off.is_rfq || (off as any)?.is_rfq_generated === 'true' || (off as any)?.is_rfq === 'true') ? (
                    <DropdownMenuItem 
                      disabled
                      className="gap-2 opacity-50 cursor-not-allowed text-slate-400 font-bold" 
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> RFQ Created
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem 
                      className="gap-2 cursor-pointer text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 font-bold" 
                      onClick={() => {
                        setSelectedOffer(off);
                        setRfqModalOpen(true);
                      }}
                    >
                      <FileText className="h-4 w-4 text-rose-500" /> Generate RFQ
                    </DropdownMenuItem>
                  )}
                  {off.is_mail_sent || off.is_mail || off.is_email_sent ? (
                    <DropdownMenuItem 
                      disabled
                      className="gap-2 opacity-50 cursor-not-allowed text-slate-400 font-bold text-xs" 
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Email Sent
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem 
                      className="gap-2 cursor-pointer text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700 font-bold" 
                      onClick={() => {
                        setEmailOffer(off);
                        setEmailModalOpen(true);
                      }}
                    >
                      <Mail className="h-4 w-4 text-amber-600" /> Email Customer
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem 
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setOfferToDelete(off);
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
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Customer Offer</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Customer Offer Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} OFFERS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                includeApprovalStatus={false}
                onApply={(result: FilterResult) => {
                  const field = result.selectedField;
                  const isDate = field === 'offerDate' || result.fieldType === 'date';
                  const isCode = field === 'quotationCode' || field === 'code';
                  const isCustomer = field === 'customer' || field === 'customer_id' || field === 'customerName';
                  const isSalesPerson = field === 'sales_person' || field === 'sales_person_id' || field === 'salesPerson';
                  const isApprovalStatus = field === 'approvalstatus' || field === 'status';

                  const rawApproval = result.approvalStatus || (isApprovalStatus ? result.status : undefined) || result.filters?.approvalstatus;
                  const approvalstatus = rawApproval && rawApproval !== 'all' ? rawApproval : undefined;

                  const rawVal = (result.selectedValues && result.selectedValues.length === 1 ? result.selectedValues[0] : result.searchValue) || '';
                  const cleanVal = String(rawVal).trim();

                  const newCustomerId = isCustomer && cleanVal ? (isNaN(Number(cleanVal)) ? cleanVal : Number(cleanVal)) : undefined;
                  const newSalesPersonId = isSalesPerson && cleanVal ? (isNaN(Number(cleanVal)) ? cleanVal : Number(cleanVal)) : undefined;

                  setFilters({
                    dateFrom: isDate && result.dateFrom ? new Date(result.dateFrom) : undefined,
                    dateTo: isDate && result.dateTo ? new Date(result.dateTo) : undefined,
                    quotationCode: isCode && cleanVal ? cleanVal : undefined,
                    customer_id: newCustomerId,
                    customerNames: newCustomerId ? [String(newCustomerId)] : undefined,
                    sales_person_id: newSalesPersonId,
                    salesPersons: newSalesPersonId ? [String(newSalesPersonId)] : undefined,
                    approvalstatus: approvalstatus,
                    status: approvalstatus || 'all',
                    searchQuery: isCode ? cleanVal : '',
                  });
                }}
                onReset={() => {
                  setFilters({
                    dateFrom: undefined,
                    dateTo: undefined,
                    quotationCode: undefined,
                    customer_id: undefined,
                    customerNames: undefined,
                    sales_person_id: undefined,
                    salesPersons: undefined,
                    status: 'all',
                    approvalstatus: undefined,
                    searchQuery: '',
                  });
                }}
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
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} />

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
                placeholder="Search by code or customer..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchSubmit();
                }}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/store/customer-offer/create')}
              >
                <Plus className="h-4 w-4" /> Create Offer
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={offers}
            actions={actions}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            onChangePage={setPage}
            showRowsPerPage={false}
            loading={loading}
          />
        </div>
      </div>

      <GenerateRFQModal
        isOpen={rfqModalOpen}
        onClose={() => setRfqModalOpen(false)}
        enquiry={selectedOffer}
      />

      <EmailCustomerModal
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        orderData={emailOffer}
      />

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setOfferToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Customer Offer"
        description="Are you sure you want to delete this customer offer? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setOfferToCancel(null);
        }}
        title="Cancel Customer Offer"
        moduleName="Customer Offer"
        code={offerToCancel?.q_code || offerToCancel?.offer_code || (offerToCancel?.id ? `#${offerToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
