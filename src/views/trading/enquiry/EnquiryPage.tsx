import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';
import { tradingRFQService } from '@/services/trading/tradingRFQService';
import { UnifiedGenerateRFQModal, RfqProductItem } from '@/components/rfq/UnifiedGenerateRFQModal';
import { companyMasterService } from '@/services/config/companyMasterService';
import { dropdownService } from '@/services/dropdownService';
import { userService } from '@/services/admin/userService';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  FileText,
  Send,
  Briefcase,
  Clock,
  TrendingUp,
  IndianRupee,
  Zap,
  User,
  Users,
  ArrowRight,
  Ban,
  Printer
} from 'lucide-react';
import { resolveTradingApprovalStatus, getTradingApprovalFlowState, tradingApprovalBadgeStyles, handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { EnquiryFilterPopover, EnquiryFilters } from './EnquiryFilterPopover';

const APPROVAL_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
  { label: 'Auto Approved', value: 'Auto Approved' },
];
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  DropdownMenu,
  DropdownMenuContent,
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';


export default function TradingEnquiryPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printData, setPrintData] = useState<any[]>([]);
  const [filters, setFiltersState] = useState({
    searchQuery: '',
    salesPerson: [] as string[],
    dateFrom: undefined as Date | undefined,
    dateTo: undefined as Date | undefined,
  });

  const [searchTerm, setSearchTerm] = useState('');

  const [advFilters, setAdvFilters] = useState<EnquiryFilters>({});

  const setFilters = (newFilters: Partial<typeof filters>) => {
    setFiltersState((prev) => ({ ...prev, ...newFilters }));
    setPage(1);
  };

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [enquiryToDelete, setEnquiryToDelete] = useState<number | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [enquiryToCancel, setEnquiryToCancel] = useState<any>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [rfqEnquiry, setRfqEnquiry] = useState<any>(null);
  const [selectedSuppliers, setSelectedSuppliers] = useState<string[]>([]);

  const handleViewRFQ = (enquiry: any) => {
    setRfqEnquiry(enquiry);
    setRfqModalOpen(true);
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setFilters({ searchQuery: searchTerm });
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  const buildApiFilters = (adv: Record<string, any>) => {
    const apiFilters: Record<string, any> = {};

    // 1. Customer: customer_id & customerId
    const custId = adv.customer_id || adv.customerId || adv.customerName;
    if (custId) {
      const val = Array.isArray(custId) ? custId.join(',') : String(custId);
      if (val && val !== 'all') {
        apiFilters.customer_id = val;
        apiFilters.customerId = val;
      }
    }

    // 2. Code: enquiry_code & code
    const codeVal = adv.code || adv.enquiry_code || adv.e_code || adv.enquiryCode;
    if (codeVal && String(codeVal).trim() !== '') {
      const trimmed = String(codeVal).trim();
      apiFilters.enquiry_code = trimmed;
      apiFilters.code = trimmed;
      apiFilters.e_code = trimmed;
    }

    // 3. Date: from & to
    const fromVal = adv.from || adv.startDate || adv.dateFrom;
    const toVal = adv.to || adv.endDate || adv.dateTo;
    if (fromVal) apiFilters.from = fromVal;
    if (toVal) apiFilters.to = toVal;

    // 4. Sales person: sales_person & salesPersonId
    const spVal = adv.sales_person || adv.salesPersonId || adv.salesPerson;
    if (spVal) {
      const val = Array.isArray(spVal) ? spVal.join(',') : String(spVal);
      if (val && val !== 'all') {
        apiFilters.sales_person = val;
        apiFilters.salesPersonId = val;
      }
    }

    // 5. Amount/Quantity: min_amount & max_amount
    const minAmt = adv.min_amount || adv.minAmount;
    const maxAmt = adv.max_amount || adv.maxAmount;
    if (minAmt !== undefined && minAmt !== null && minAmt !== '') {
      apiFilters.min_amount = minAmt;
      apiFilters.minAmount = minAmt;
    }
    if (maxAmt !== undefined && maxAmt !== null && maxAmt !== '') {
      apiFilters.max_amount = maxAmt;
      apiFilters.maxAmount = maxAmt;
    }

    // 6. Approval status: approvalstatus & status
    const statusVal = adv.approvalstatus || adv.approval_status || adv.status;
    if (statusVal && statusVal !== 'all') {
      apiFilters.approvalstatus = statusVal;
      apiFilters.status = statusVal;
      apiFilters.approval_status = statusVal;
    }

    // 7. Supplier: supplier_id & supplierId
    const suppVal = adv.supplier_id || adv.supplierId;
    if (suppVal) {
      const val = Array.isArray(suppVal) ? suppVal.join(',') : String(suppVal);
      if (val && val !== 'all') {
        apiFilters.supplier_id = val;
        apiFilters.supplierId = val;
      }
    }

    return apiFilters;
  };

  // Queries
  const { data: enquiriesData, isLoading: isEnquiriesLoading, refetch: refetchEnquiries } = useQuery({
    queryKey: ['tradingEnquiries', page, filters.searchQuery, advFilters, filters.salesPerson],
    queryFn: () => {
      const apiFilters: any = {};
      if (advFilters.customerId) apiFilters.customer_id = advFilters.customerId;
      if (advFilters.salesPersonId) apiFilters.sales_person_id = advFilters.salesPersonId;
      if (advFilters.startDate) apiFilters.from = advFilters.startDate;
      if (advFilters.endDate) apiFilters.to = advFilters.endDate;
      if (advFilters.minAmount) apiFilters.min_amount = advFilters.minAmount;
      if (advFilters.maxAmount) apiFilters.max_amount = advFilters.maxAmount;
      const codeVal = advFilters.code || advFilters.enquiry_code || advFilters.e_code || advFilters.enquiryCode;
      if (codeVal && String(codeVal).trim() !== '') {
        const trimmed = String(codeVal).trim();
        apiFilters.code = trimmed;
        apiFilters.enquiry_code = trimmed;
        apiFilters.e_code = trimmed;
      }
      if (advFilters.status && advFilters.status !== 'all') {
        apiFilters.status = advFilters.status;
        apiFilters.approvalstatus = advFilters.status;
        const sUpper = String(advFilters.status).toUpperCase().trim();
        if (sUpper === 'AUTO APPROVAL' || sUpper === 'AUTO_APPROVAL' || sUpper === 'AUTOAPPROVAL' || sUpper === 'AUTO APPROVED') {
          apiFilters.approvalflow = 'false';
        }
      }

      if (filters.salesPerson && filters.salesPerson.length > 0) {
        apiFilters.sales_person = filters.salesPerson.join(',');
      }

      const hasAdvFilters = Object.keys(apiFilters).length > 0;
      const hasSalesPersonFilter = filters.salesPerson && filters.salesPerson.length > 0;

      if (hasAdvFilters || hasSalesPersonFilter) {
        if (filters.searchQuery) apiFilters.search = filters.searchQuery;
        return tradingEnquiryService.filterTradingEnquiries(page, apiFilters);
      }

      return tradingEnquiryService.getTradingEnquiries(page, filters.searchQuery, apiFilters);
    },
  });

  const { data: companiesData } = useQuery({
    queryKey: ['companiesLookup'],
    queryFn: () => companyMasterService.getCompanies(1, ''),
  });

  const { data: customerDropdownData } = useQuery({
    queryKey: ['customersDropdown'],
    queryFn: () => dropdownService.getCustomerDropdown(),
  });

  const customerOptions = useMemo(() => {
    const list = Array.isArray(customerDropdownData)
      ? customerDropdownData
      : customerDropdownData?.data || customerDropdownData?.results || [];

    let rawCustomers = list;
    if (rawCustomers.length === 0) {
      const compList = companiesData?.results || (Array.isArray(companiesData) ? companiesData : []);
      rawCustomers = compList;
    }

    const mapped = rawCustomers.map((c: any) => {
      const val = String(
        c.value !== undefined && c.value !== null
          ? c.value
          : (c.id !== undefined && c.id !== null ? c.id : (c.c_id || ''))
      );
      const label =
        c.label ||
        c.display_name ||
        c.com_displayname ||
        c.com_name ||
        c.company_name ||
        c.c_name ||
        c.customer_name ||
        c.name ||
        (val ? `Customer #${val}` : '');
      return { label: String(label || val), value: val };
    }).filter((opt: any) => opt.value && opt.value !== 'undefined');

    const seen = new Set<string>();
    const unique = mapped.filter((opt: any) => {
      if (seen.has(opt.value)) return false;
      seen.add(opt.value);
      return true;
    });

    return [{ label: 'All Customers', value: '' }, ...unique];
  }, [customerDropdownData, companiesData]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('enquiry', {
    business_type: 'trading',
    from_date: advFilters.startDate,
    to_date: advFilters.endDate,
  });

  const { data: contactsData } = useQuery({
    queryKey: ['contactsLookup'],
    queryFn: () => companyMasterService.getAllContacts(),
  });

  const { data: rfqDetails, isLoading: rfqLoading } = useQuery({
    queryKey: ['tradingEnquiryRFQ', rfqEnquiry?.id],
    queryFn: async () => {
      const res = await tradingEnquiryService.getTradingEnquiryById(rfqEnquiry.id);
      const data = res?.data || res;
      return Array.isArray(data) ? data[0] : data;
    },
    enabled: !!rfqEnquiry && rfqModalOpen,
  });

  const supplierOptions = useMemo(() => {
    const res = companiesData?.results || [];
    return res.map((s: any) => ({
      label: s.company_name || s.com_name || s.label || 'Unknown',
      value: String(s.id || s.value),
      email: s.com_email || s.email || s.company_email || ''
    }));
  }, [companiesData]);

  const [isSendingRfq, setIsSendingRfq] = useState(false);

  const handleDispatchTradingRfq = async ({
    supplierIds,
    contactIds = [],
    customEmails = [],
    productsData,
    remarks,
    customHtml,
    emailContent
  }: {
    supplierIds: number[];
    contactIds?: number[];
    customEmails?: string[];
    productsData: RfqProductItem[];
    remarks: string;
    customHtml?: string;
    emailContent?: any;
  }) => {
    if (!rfqEnquiry) return;
    setIsSendingRfq(true);
    const totalRecipients = contactIds.length + customEmails.length || supplierIds.length;
    const toastId = toast.loading(`Generating Trading RFQ records for ${totalRecipients} recipient(s)...`);
    try {
      await tradingRFQService.generateRFQ({
        enquiry_id: Number(rfqEnquiry.id),
        supplier_ids: supplierIds,
        contact_ids: contactIds,
        custom_emails: customEmails,
        remarks: remarks,
        products_data: productsData,
        custom_html: customHtml,
        email_content: emailContent
      });

      // Update Enquiry status
      try {
        await tradingEnquiryService.updateTradingEnquiry(String(rfqEnquiry.id), { is_rfq_sent: true, e_status: 'Quoted' });
      } catch (e) {
        // Status update fallback
      }

      queryClient.invalidateQueries({ queryKey: ['tradingEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['trading-rfqs'] });
      toast.success('Trading RFQ generated & dispatched successfully!', { id: toastId });
      setRfqModalOpen(false);
      setRfqEnquiry(null);
    } catch (err: any) {
      console.error('Failed to generate trading RFQ:', err);
      toast.error(err?.message || 'Failed to generate RFQ', { id: toastId });
    } finally {
      setIsSendingRfq(false);
    }
  };

  const { data: usersData } = useQuery({
    queryKey: ['usersLookup'],
    queryFn: () => userService.getUsers(1, '', 'All', 1000),
  });

  const salesPersons = useMemo(() => {
    const res = usersData?.results || [];
    const arr = Array.isArray(res) ? res : [];
    return arr.map((u: any) => ({
      label: u.display_name || u.username || u.first_name || u.name || `User #${u.id}`,
      value: String(u.id)
    }));
  }, [usersData]);

  const salesPersonOptions = useMemo(() => {
    const opts = salesPersons.map((sp: any) => ({
      label: sp.label,
      value: String(sp.value)
    }));
    return [{ label: 'All Sales Persons', value: '' }, ...opts];
  }, [salesPersons]);

  // Mutation for delete
  const deleteMutation = useMutation({
    mutationFn: (id: number) => tradingEnquiryService.deleteTradingEnquiry(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['tradingEnquiries'] });
      handleDeleteResponseToast(res, 'Enquiry deleted successfully');
      setDeleteModalOpen(false);
      setEnquiryToDelete(null);
    },
    onError: (error: any) => {
      console.error('Failed to delete enquiry:', error);
      toast.error('Failed to delete enquiry');
      setDeleteModalOpen(false);
      setEnquiryToDelete(null);
    },
  });

  const confirmDelete = () => {
    if (enquiryToDelete !== null) {
      deleteMutation.mutate(enquiryToDelete);
    }
  };

  // Resolve and map data
  const enquiries = useMemo(() => {
    if (!enquiriesData) return [];

    const getArray = (val: any): any[] => {
      if (!val) return [];
      if (Array.isArray(val)) return val;
      if (Array.isArray(val.results)) return val.results;
      if (Array.isArray(val.data)) return val.data;
      if (typeof val === 'object') {
        for (const k of Object.keys(val)) {
          if (Array.isArray(val[k])) return val[k];
        }
      }
      return [];
    };

    const enquiriesList = getArray(enquiriesData);
    if (enquiriesList.length === 0) return [];

    const companiesList = getArray(companiesData);
    const contactsList = getArray(contactsData);
    const usersList = getArray(usersData);

    let list = enquiriesList.map((item) => {
      // Calculate total quantity from details
      let totalQty = 0;
      if (item.TblEnquiryheaderindetailsTrading && Array.isArray(item.TblEnquiryheaderindetailsTrading)) {
        totalQty = item.TblEnquiryheaderindetailsTrading.reduce((sum: number, detail: any) => {
          return sum + (parseFloat(detail.ed_quantity) || 0);
        }, 0);
      }

      // Resolve customer
      const customerVal: any = item.e_customer_id;
      const customerId = typeof customerVal === 'object' && customerVal !== null ? customerVal.id : customerVal;
      const customer = companiesList.find(
        (c: any) => c.id === customerId || c.com_code === String(customerId)
      );
      const custOption = customerOptions.find((o: any) => o.value === String(customerId));
      const customerName = typeof customerVal === 'object' && customerVal !== null
        ? (customerVal.com_name || customerVal.com_displayname || customerVal.name || `Customer #${customerId}`)
        : (customer?.com_name || customer?.com_displayname || custOption?.label || `Customer #${customerId}`);

      // Resolve contact
      const contactVal: any = item.e_contact_id;
      const contactId = typeof contactVal === 'object' && contactVal !== null ? contactVal.id : contactVal;
      const contact = contactsList.find((c: any) => c.id === contactId);
      const contactName = typeof contactVal === 'object' && contactVal !== null
        ? `${contactVal.first_name || ''} ${contactVal.last_name || ''}`.trim() || 'N/A'
        : `${contact?.first_name || ''} ${contact?.last_name || ''}`.trim() || 'N/A';

      // Resolve sales person
      const salesPersonVal: any = item.e_sales_person;
      const salesPersonId = typeof salesPersonVal === 'object' && salesPersonVal !== null ? salesPersonVal.id : salesPersonVal;
      const user = usersList.find((u: any) => u.id === salesPersonId);
      const salesPerson = typeof salesPersonVal === 'object' && salesPersonVal !== null
        ? (salesPersonVal.display_name || salesPersonVal.username || `Rep #${salesPersonId}`)
        : (user?.display_name || user?.username || user?.first_name || `Rep #${salesPersonId}`);

      // Map approval status
      const approvalStatus = resolveTradingApprovalStatus(item);

      return {
        id: item.id,
        enquiryDate: item.e_date,
        enquiryCode: item.e_code,
        customerName,
        contactName,
        salesPerson,
        salesPersonId: String(salesPersonId),
        totalQuantity: totalQty,
        approvalStatus,
        approvalstatus: item.approvalstatus ?? item.approval_status ?? approvalStatus,
        is_offer_created: item.is_offer_created,
        is_rfq_sent: item.is_rfq_sent,
        e_status: item.e_status,
        raw: item,
      };
    });

    return list;
  }, [enquiriesData, companiesData, contactsData, usersData, filters]);

  const totalRecords = enquiriesData?.count || enquiries.length || 0;

  const handleExport = async () => {
    const toastId = toast.loading('Exporting trading enquiries...');
    try {
      const apiFilters: any = {};
      if (advFilters.customerId) apiFilters.customer_id = advFilters.customerId;
      if (advFilters.salesPersonId) apiFilters.sales_person_id = advFilters.salesPersonId;
      if (advFilters.startDate) apiFilters.start_date = advFilters.startDate;
      if (advFilters.endDate) apiFilters.end_date = advFilters.endDate;
      if (advFilters.minAmount) apiFilters.min_amount = advFilters.minAmount;
      if (advFilters.maxAmount) apiFilters.max_amount = advFilters.maxAmount;
      const codeVal = advFilters.code || advFilters.enquiry_code || advFilters.e_code || advFilters.enquiryCode;
      if (codeVal && String(codeVal).trim() !== '') {
        const trimmed = String(codeVal).trim();
        apiFilters.code = trimmed;
        apiFilters.enquiry_code = trimmed;
        apiFilters.e_code = trimmed;
      }
      if (advFilters.status && advFilters.status !== 'all') {
        apiFilters.status = advFilters.status;
        apiFilters.approvalstatus = advFilters.status;
        const sUpper = String(advFilters.status).toUpperCase().trim();
        if (sUpper === 'AUTO APPROVAL' || sUpper === 'AUTO_APPROVAL' || sUpper === 'AUTOAPPROVAL' || sUpper === 'AUTO APPROVED') {
          apiFilters.approvalflow = 'false';
        }
      }
      if (filters.salesPerson && filters.salesPerson.length > 0) apiFilters.sales_person = filters.salesPerson.join(',');

      const blob = await tradingEnquiryService.exportTradingEnquiries(filters.searchQuery, apiFilters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trading_enquiries_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Export completed successfully', { id: toastId });
    } catch (error) {
      console.error('Failed to export enquiries:', error);
      toast.error('Failed to export enquiries', { id: toastId });
    }
  };

  const statusStyles: Record<string, string> = {
    'auto approved': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    'auto approval': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    'approved': "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    'pending': "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
    'rejected': "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800",
    'cancelled': "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-300 dark:border-slate-800",
  };

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'enquiryDate',
      header: 'Date',
      width: 120,
      render: (c: any) => <span className="text-xs font-bold text-slate-600 dark:text-slate-300 ">{c.enquiryDate ? new Date(c.enquiryDate).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : 'N/A'}</span>
    },
    {
      key: 'enquiryCode',
      header: 'Code',
      width: 120,
      render: (c: any) => (
        <span
          className="text-xs font-bold tracking-tight cursor-pointer hover:underline "
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/enquiry/overview/${c.id}`)}
        >
          {c.enquiryCode}
        </span>
      )
    },
    {
      key: 'customerName',
      header: 'Customer name',
      type: 'select' as const,
      options: customerOptions,
      width: 200,
      render: (c: any) => <div className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">{c.customerName}</div>
    },
    {
      key: 'contactName',
      header: 'Contact',
      width: 150,
      render: (c: any) => <span className="text-xs font-semibold text-slate-500 tracking-tighter dark:text-slate-400">{c.contactName}</span>
    },
    {
      key: 'salesPerson',
      header: 'Sales person',
      type: 'select' as const,
      options: salesPersonOptions,
      width: 180,
      render: (c: any) => (
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-500 border border-slate-200 dark:border-slate-700 dark:text-slate-400">
            {c.salesPerson ? c.salesPerson.split(' ').map((n: string) => n[0]).join('').substring(0, 2) : ''}
          </div>
          <span className="text-xs text-slate-600 font-semibold tracking-tight dark:text-slate-300">{c.salesPerson}</span>
        </div>
      )
    },
    {
      key: 'totalQuantity',
      header: 'Total Qty',
      width: 100,
      className: "text-right",
      render: (c: any) => <span className="text-xs font-semibold text-slate-900 dark:text-white">{c.totalQuantity.toLocaleString()}</span>
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      width: 140,
      className: "text-center",
      type: 'status' as const,
      options: APPROVAL_STATUS_OPTIONS,
      render: (c: any) => {
        const key = (c.approvalStatus || 'Auto Approved').toLowerCase();
        return (
          <Badge variant="outline" className={cn("text-[10px] px-3 py-0.5 rounded-full font-semibold", statusStyles[key] || statusStyles['auto approved'])}>
            {c.approvalStatus || 'Auto Approved'}
          </Badge>
        );
      }
    }
  ], [navigate, primaryColor, statusStyles, customerOptions, salesPersonOptions]);

  const filterHeaders = useMemo(() =>
    columns.filter(c => c.key !== 'totalQuantity' && c.key !== 'contactName'),
    [columns]
  );

  const actions = (c: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, isEditAllowed, canCancel } = getTradingApprovalFlowState(c);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 dark:bg-slate-800 dark:border-slate-700 shadow-sm rounded-xl">
            <DropdownMenuLabel className="dark:text-slate-350">Enquiry actions</DropdownMenuLabel>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuItem className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/enquiry/overview/${c.id}`)}>
              <FileText className="h-4 w-4 text-blue-500" /> View Details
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
                    toast.error("Editing is restricted while enquiry is pending approval. Please cancel the enquiry to make edits.");
                  } else if (isApproved) {
                    toast.error("Enquiry is approved. Editing is disabled.");
                  } else {
                    toast.error("Editing is not allowed.");
                  }
                  return;
                }
                navigate(`/trading/enquiry/edit/${c.id}`);
              }}
              title={
                !isEditAllowed
                  ? isPending
                    ? "Enquiry is pending approval. Cancel the enquiry to make edits."
                    : "Enquiry is approved. Editing is disabled."
                  : "Edit enquiry"
              }
            >
              <Edit className="h-4 w-4 text-emerald-600" /> Edit enquiry
            </DropdownMenuItem>

            {!c.is_rfq_sent && !isCancelled && !isRejected && (
              <DropdownMenuItem
                className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                onClick={() => {
                  if (isPending) {
                    toast.error("Sending RFQ is restricted while enquiry is pending approval.");
                    return;
                  }
                  handleViewRFQ(c);
                }}
              >
                <Send className="h-4 w-4 text-indigo-600" /> Send RFQ
              </DropdownMenuItem>
            )}

            {canCancel && (
              <DropdownMenuItem
                className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                onClick={() => {
                  setEnquiryToCancel(c);
                  setCancelDialogOpen(true);
                }}
              >
                <Ban className="h-4 w-4 text-amber-500" /> Cancel enquiry
              </DropdownMenuItem>
            )}

            {!c.is_offer_created && !isCancelled && !isRejected && (
              <DropdownMenuItem
                className="gap-2 cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                onClick={() => {
                  if (isPending) {
                    toast.error("Creating offer is restricted while enquiry is pending approval.");
                    return;
                  }
                  navigate('/trading/customer-offer/create', { state: { enquiryId: c.id } });
                }}
              >
                <IndianRupee className="h-4 w-4 text-amber-600" /> Create Offer
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuItem
              className="gap-2 cursor-pointer font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20"
              onClick={() => {
                setEnquiryToDelete(c.id);
                setDeleteModalOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete record
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  const handlePrint = async () => {
    const total = totalRecords || enquiries.length;
    if (enquiries.length >= total) {
      window.print();
      return;
    }

    const toastId = toast.loading('Preparing all records for print...');
    try {
      let allFetched: any[] = [];
      let currPage = 1;
      let hasMore = true;

      const getArray = (val: any): any[] => {
        if (!val) return [];
        if (Array.isArray(val)) return val;
        if (Array.isArray(val.results)) return val.results;
        if (Array.isArray(val.data)) return val.data;
        if (typeof val === 'object') {
          for (const k of Object.keys(val)) {
            if (Array.isArray(val[k])) return val[k];
          }
        }
        return [];
      };

      const companiesList = getArray(companiesData);
      const contactsList = getArray(contactsData);
      const usersList = getArray(usersData);

      while (hasMore) {
        const apiFilters: any = {};
        if (advFilters.customerId) apiFilters.customer_id = advFilters.customerId;
        if (advFilters.salesPersonId) apiFilters.sales_person_id = advFilters.salesPersonId;
        if (advFilters.startDate) apiFilters.from = advFilters.startDate;
        if (advFilters.endDate) apiFilters.to = advFilters.endDate;
        if (advFilters.minAmount) apiFilters.min_amount = advFilters.minAmount;
        if (advFilters.maxAmount) apiFilters.max_amount = advFilters.maxAmount;
        const codeVal = advFilters.code || advFilters.enquiry_code || advFilters.e_code || advFilters.enquiryCode;
        if (codeVal && String(codeVal).trim() !== '') {
          const trimmed = String(codeVal).trim();
          apiFilters.code = trimmed;
          apiFilters.enquiry_code = trimmed;
          apiFilters.e_code = trimmed;
        }
        if (advFilters.status && advFilters.status !== 'all') {
          apiFilters.status = advFilters.status;
          apiFilters.approvalstatus = advFilters.status;
          const sUpper = String(advFilters.status).toUpperCase().trim();
          if (sUpper === 'AUTO APPROVAL' || sUpper === 'AUTO_APPROVAL' || sUpper === 'AUTOAPPROVAL' || sUpper === 'AUTO APPROVED') {
            apiFilters.approvalflow = 'false';
          }
        }
        if (filters.salesPerson && filters.salesPerson.length > 0) apiFilters.sales_person = filters.salesPerson.join(',');

        const hasAdvFilters = Object.keys(apiFilters).length > 0;
        const hasSalesPersonFilter = filters.salesPerson && filters.salesPerson.length > 0;

        let res;
        if (hasAdvFilters || hasSalesPersonFilter) {
          if (filters.searchQuery) apiFilters.search = filters.searchQuery;
          res = await tradingEnquiryService.filterTradingEnquiries(currPage, apiFilters);
        } else {
          res = await tradingEnquiryService.getTradingEnquiries(currPage, filters.searchQuery, apiFilters);
        }

        const list = getArray(res);
        if (list.length === 0) {
          hasMore = false;
          break;
        }

        const mappedList = list.map((item) => {
          let totalQty = 0;
          if (item.TblEnquiryheaderindetailsTrading && Array.isArray(item.TblEnquiryheaderindetailsTrading)) {
            totalQty = item.TblEnquiryheaderindetailsTrading.reduce((sum: number, detail: any) => sum + (parseFloat(detail.ed_quantity) || 0), 0);
          }
          const customerVal: any = item.e_customer_id;
          const customerId = typeof customerVal === 'object' && customerVal !== null ? customerVal.id : customerVal;
          const customer = companiesList.find((c: any) => c.id === customerId || c.com_code === String(customerId));
          const customerName = typeof customerVal === 'object' && customerVal !== null
            ? (customerVal.com_name || customerVal.com_displayname || `Customer #${customerId}`)
            : (customer?.com_name || customer?.com_displayname || `Customer #${customerId}`);

          const contactVal: any = item.e_contact_id;
          const contactId = typeof contactVal === 'object' && contactVal !== null ? contactVal.id : contactVal;
          const contact = contactsList.find((c: any) => c.id === contactId);
          const contactName = typeof contactVal === 'object' && contactVal !== null
            ? `${contactVal.first_name || ''} ${contactVal.last_name || ''}`.trim() || 'N/A'
            : `${contact?.first_name || ''} ${contact?.last_name || ''}`.trim() || 'N/A';

          const salesPersonVal: any = item.e_sales_person;
          const salesPersonId = typeof salesPersonVal === 'object' && salesPersonVal !== null ? salesPersonVal.id : salesPersonVal;
          const user = usersList.find((u: any) => u.id === salesPersonId);
          const salesPerson = typeof salesPersonVal === 'object' && salesPersonVal !== null
            ? (salesPersonVal.display_name || salesPersonVal.username || `Rep #${salesPersonId}`)
            : (user?.display_name || user?.username || user?.first_name || `Rep #${salesPersonId}`);

          const status = item.deleted ? 'cancelled' : (item.status ? String(item.status).toLowerCase() : 'pending');

          return {
            id: item.id,
            enquiryDate: item.e_date,
            enquiryCode: item.e_code,
            customerName,
            contactName,
            salesPerson,
            salesPersonId: String(salesPersonId),
            totalQuantity: totalQty,
            status,
          };
        });

        allFetched = [...allFetched, ...mappedList];

        if (allFetched.length >= (res.count || total)) {
          hasMore = false;
        } else {
          currPage++;
        }
      }

      setPrintData(allFetched);
      setIsPrinting(true);
      toast.success('Ready to print!', { id: toastId });

      setTimeout(() => {
        window.print();
        setIsPrinting(false);
      }, 500);

    } catch (err) {
      console.error(err);
      toast.error('Failed to prepare print data.', { id: toastId });
      setIsPrinting(false);
    }
  };

  const hasActiveFilter = Boolean(searchTerm || Object.keys(advFilters).length > 0 || (filters.salesPerson && filters.salesPerson.length > 0) || filters.searchQuery);
  const hasDataOrFilter = Boolean(totalRecords > 0 || enquiries.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-3"
    >
      {/* Breadcrumbs */}
      <div className="text-left print:hidden">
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
              <BreadcrumbPage>Enquiry</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm print:hidden">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Enquiry Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords || enquiries.length} ENQUIRIES REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <AdvancedFilter
                  headers={filterHeaders}
                  onApply={(res: FilterResult) => {
                    const nextAdv: Record<string, any> = {};
                    const fieldKey = res.selectedField;
                    const val = res.searchValue;

                    if (fieldKey === 'customerName' || fieldKey === 'customer' || fieldKey === 'customerId' || fieldKey === 'customer_id') {
                      if (val && val !== 'all') {
                        nextAdv.customer_id = val;
                        nextAdv.customerId = val;
                      }
                    } else if (fieldKey === 'enquiryCode' || fieldKey === 'code' || fieldKey === 'enquiry_code' || fieldKey === 'e_code') {
                      if (val && val.trim()) {
                        const trimmed = val.trim();
                        nextAdv.enquiry_code = trimmed;
                        nextAdv.code = trimmed;
                        nextAdv.e_code = trimmed;
                        nextAdv.enquiryCode = trimmed;
                      }
                    } else if (fieldKey === 'enquiryDate' || fieldKey === 'date' || res.fieldType === 'date') {
                      if (res.dateFrom) nextAdv.from = res.dateFrom;
                      if (res.dateTo) nextAdv.to = res.dateTo;
                    } else if (fieldKey === 'salesPerson' || fieldKey === 'sales_person' || fieldKey === 'salesPersonId') {
                      if (val && val !== 'all') {
                        nextAdv.sales_person = val;
                        nextAdv.salesPersonId = val;
                      }
                    } else if (fieldKey === 'totalQuantity' || fieldKey === 'qty' || fieldKey === 'quantity' || res.fieldType === 'number') {
                      if (res.minAmount) {
                        nextAdv.min_amount = res.minAmount;
                        nextAdv.minAmount = res.minAmount;
                      }
                      if (res.maxAmount) {
                        nextAdv.max_amount = res.maxAmount;
                        nextAdv.maxAmount = res.maxAmount;
                      }
                      if (!res.minAmount && !res.maxAmount && val) {
                        nextAdv.min_amount = val;
                        nextAdv.minAmount = val;
                      }
                    } else if (fieldKey === 'approvalstatus' || fieldKey === 'approvalStatus' || fieldKey === 'status' || res.fieldType === 'status') {
                      const nextStatus = res.approvalStatus || res.filters?.approvalstatus || res.status;
                      if (nextStatus && nextStatus !== 'all') {
                        nextAdv.approvalstatus = nextStatus;
                        nextAdv.status = nextStatus;
                      }
                    } else if (val && val.trim()) {
                      nextAdv[fieldKey] = val.trim();
                    }

                    setAdvFilters(nextAdv);
                    setPage(1);
                  }}
                  onReset={() => {
                    setAdvFilters({});
                    setPage(1);
                  }}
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

      {/* KPI Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="print:hidden" />

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm space-y-3 bg-white dark:bg-slate-900 print:shadow-none print:border-none print:p-0 print:bg-transparent">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-sm text-slate-500 mb-3 min-w-0 print:hidden">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords || enquiries.length}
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
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </>
            )}



            {/* Create Action */}
            <Button
              className="h-9 px-4 shrink-0 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/enquiry/create')}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Create enquiry
            </Button>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={isPrinting ? printData : enquiries}
            actions={actions}
            page={isPrinting ? 1 : page}
            pageSize={isPrinting ? Math.max(printData.length, 1) : pageSize}
            totalRecords={isPrinting ? printData.length : (totalRecords || enquiries.length)}
            loading={isEnquiriesLoading && !isPrinting}
            onChangePage={(p) => setPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setPage(1);
            }}
            showRowsPerPage={false}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Trading Enquiry"
        description="Are you sure you want to delete this enquiry? This action cannot be undone."
      />

      {rfqModalOpen && (
        <UnifiedGenerateRFQModal
          isOpen={rfqModalOpen}
          onClose={() => {
            setRfqModalOpen(false);
            setRfqEnquiry(null);
          }}
          documentRef={rfqDetails?.e_code || rfqEnquiry?.e_code || rfqEnquiry?.enquiryCode || ''}
          sourceTypeLabel="Trading Enquiry"
          initialItems={rfqDetails?.TblEnquiryheaderindetailsTrading || rfqEnquiry?.TblEnquiryheaderindetailsTrading || []}
          onDispatch={handleDispatchTradingRfq}
          isSending={isSendingRfq}
        />
      )}

      {/* Cancel Confirmation Dialog */}
      <ConfirmationCancelBox
        isOpen={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        moduleName="Enquiry"
        code={enquiryToCancel?.enquiryCode || enquiryToCancel?.e_code || (enquiryToCancel?.id ? `#${enquiryToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={async () => {
          if (!enquiryToCancel?.id) return;
          try {
            setIsCancelling(true);
            await tradingEnquiryService.updateTradingEnquiry(enquiryToCancel.id, {
              approvalstatus: 'CANCELLED'
            });
            toast.success("Enquiry cancelled successfully! It is now unlocked for editing.");
            refetchEnquiries();
            queryClient.invalidateQueries({ queryKey: ['tradingEnquiries'] });
            setCancelDialogOpen(false);
          } catch (err: any) {
            toast.error(err?.message || "Failed to cancel enquiry");
          } finally {
            setIsCancelling(false);
            setEnquiryToCancel(null);
          }
        }}
      />
    </motion.div>
  );
}
