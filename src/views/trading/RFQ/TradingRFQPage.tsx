import { useEffect, useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import {
  Download,
  Plus,
  Search,
  FileText,
  Mail,
  Building2,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  Layers,
  Briefcase
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { UnifiedRfqOverviewModal } from '@/components/rfq/UnifiedRfqOverviewModal';
import { CreateRfqSourceModal } from '@/components/rfq/CreateRfqSourceModal';
import { UnifiedGenerateRFQModal, RfqProductItem } from '@/components/rfq/UnifiedGenerateRFQModal';
import { AdvancedFilter, FilterResult } from '@/components/store/advancedFilter';
import { tradingRFQService } from '@/services/trading/tradingRFQService';
import { dropdownService } from '@/services/dropdownService';
import { toast } from 'sonner';
import { handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';

const RFQ_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Sent', value: 'Sent' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Closed', value: 'Closed' },
];

export default function TradingRFQPage() {
  const { primaryColor } = useStore();
  const [rfqs, setRfqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [advFilters, setAdvFilters] = useState<Record<string, any>>({});
  const [isExporting, setIsExporting] = useState(false);

  // Dropdowns for Advanced Filter
  const { data: customerDropdownData } = useQuery({
    queryKey: ['customersDropdown'],
    queryFn: () => dropdownService.getCustomerDropdown(),
  });

  const { data: supplierDropdownData } = useQuery({
    queryKey: ['suppliersDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  const customerOptions = useMemo(() => {
    const list = Array.isArray(customerDropdownData)
      ? customerDropdownData
      : customerDropdownData?.data || customerDropdownData?.results || [];

    const mapped = list.map((c: any) => {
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

    return [{ label: 'All Customers', value: 'all' }, ...unique];
  }, [customerDropdownData]);

  const supplierOptions = useMemo(() => {
    const list = Array.isArray(supplierDropdownData)
      ? supplierDropdownData
      : supplierDropdownData?.data || supplierDropdownData?.results || [];

    const mapped = list.map((s: any) => {
      const val = String(
        s.value !== undefined && s.value !== null
          ? s.value
          : (s.id !== undefined && s.id !== null ? s.id : (s.supplier_id || s.com_id || s.com_key || ''))
      );
      const label =
        s.label ||
        s.display_name ||
        s.com_displayname ||
        s.com_name ||
        s.company_name ||
        s.name ||
        (val ? `Supplier #${val}` : '');
      return { label: String(label || val), value: val };
    }).filter((opt: any) => opt.value && opt.value !== 'undefined');

    const seen = new Set<string>();
    const unique = mapped.filter((opt: any) => {
      if (seen.has(opt.value)) return false;
      seen.add(opt.value);
      return true;
    });

    return [{ label: 'All Suppliers', value: 'all' }, ...unique];
  }, [supplierDropdownData]);

  // Selected RFQ for Details Modal
  const [selectedRfq, setSelectedRfq] = useState<any | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  // Delete Dialog
  const [deleteId, setDeleteId] = useState<number | null>(null);
  // Create RFQ state
  const [createSourceModalOpen, setCreateSourceModalOpen] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [selectedSourceForGenerate, setSelectedSourceForGenerate] = useState<any | null>(null);
  const [isSendingRfq, setIsSendingRfq] = useState(false);

  const handleSelectSource = (source: any) => {
    setSelectedSourceForGenerate(source);
    setGenerateModalOpen(true);
  };

  const handleDispatchCreatedRfq = async ({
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
    if (!selectedSourceForGenerate) return;
    setIsSendingRfq(true);
    const totalRecipients = contactIds.length + customEmails.length || supplierIds.length;
    const toastId = toast.loading(`Generating Trading RFQ records for ${totalRecipients} recipient(s)...`);
    try {
      await tradingRFQService.generateRFQ({
        enquiry_id: Number(selectedSourceForGenerate.id),
        supplier_ids: supplierIds,
        contact_ids: contactIds,
        custom_emails: customEmails,
        remarks: remarks,
        products_data: productsData,
        custom_html: customHtml,
        email_content: emailContent
      });

      toast.success('Trading RFQ generated & dispatched successfully!', { id: toastId });
      setGenerateModalOpen(false);
      setSelectedSourceForGenerate(null);
      fetchRfqs(1);
    } catch (err: any) {
      console.error('Failed to generate trading RFQ:', err);
      toast.error(err?.message || 'Failed to generate RFQ', { id: toastId });
    } finally {
      setIsSendingRfq(false);
    }
  };

  const fetchRfqs = async (
    page = currentPage,
    currentSize = pageSize,
    currentAdv = advFilters,
    search = searchQuery
  ) => {
    setLoading(true);
    try {
      let res;
      const hasFilters = Object.keys(currentAdv).length > 0;
      const hasSearch = Boolean(search && search.trim() !== '');

      if (hasFilters) {
        // Use filter endpoint: GET /api/tradingapp/tblrfqtrading/filter/
        const filterPayload: any = {
          page,
          paginate: true,
          page_size: currentSize,
          ...currentAdv
        };
        if (hasSearch) {
          filterPayload.search = search.trim();
        }
        res = await tradingRFQService.filter(page, filterPayload);
      } else if (hasSearch) {
        // Use search endpoint: GET /api/tradingapp/tblrfqtrading/search/
        res = await tradingRFQService.search(page, search.trim(), { page_size: currentSize });
      } else {
        // Default list: GET /api/tradingapp/tblrfqtrading/additional/
        res = await tradingRFQService.getAll(page, { page_size: currentSize });
      }

      const data = res?.data || res;
      if (data?.results) {
        setRfqs(data.results);
        const count = typeof data.count === 'number' ? data.count : (Array.isArray(data.results) ? data.results.length : 0);
        setTotalCount(count);
        const pages = data.total_pages || Math.max(1, Math.ceil(count / currentSize));
        setTotalPages(pages);
        setCurrentPage(data.current_page || page);
      } else if (Array.isArray(data)) {
        setRfqs(data);
        setTotalCount(data.length);
        const pages = Math.max(1, Math.ceil(data.length / currentSize));
        setTotalPages(pages);
        setCurrentPage(1);
      } else {
        setRfqs([]);
        setTotalCount(0);
        setTotalPages(1);
      }
    } catch (err: any) {
      console.error('Failed to load trading RFQs', err);
      toast.error('Failed to load Trading RFQ records');
    } finally {
      setLoading(false);
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
    fetchRfqs(1, newSize, advFilters, searchQuery);
  };

  const handlePageChange = (newPage: number) => {
    const validPage = Math.max(1, Math.min(newPage, totalPages));
    setCurrentPage(validPage);
    fetchRfqs(validPage, pageSize, advFilters, searchQuery);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRfqs(1, pageSize, advFilters, searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleApplyAdvFilter = (res: FilterResult) => {
    const nextAdv: Record<string, any> = {};
    const fieldKey = res.selectedField;
    const val = res.searchValue;

    if (fieldKey === 'code' || fieldKey === 'rfq_code') {
      if (val && val.trim()) nextAdv.code = val.trim();
    } else if (fieldKey === 'enquiry' || fieldKey === 'enquiry_id' || fieldKey === 'enquiry_code') {
      if (val && val.trim()) nextAdv.enquiry = val.trim();
    } else if (fieldKey === 'supplier' || fieldKey === 'supplier_id') {
      if (val && val.trim() && val !== 'all') {
        nextAdv.supplier = val.trim();
      }
    } else if (fieldKey === 'customer' || fieldKey === 'customer_id') {
      if (val && val.trim() && val !== 'all') {
        nextAdv.customer = val.trim();
      }
    } else if (fieldKey === 'date' || fieldKey === 'rfq_date' || res.fieldType === 'date') {
      if (res.dateFrom) nextAdv.from = res.dateFrom;
      if (res.dateTo) nextAdv.to = res.dateTo;
    } else if (fieldKey === 'approvalstatus' || fieldKey === 'approvalStatus') {
      const appSt = res.approvalStatus || res.filters?.approvalstatus;
      if (appSt && appSt !== 'all') {
        nextAdv.approvalstatus = appSt;
      }
    } else if (fieldKey === 'status' || res.fieldType === 'status') {
      if (res.status && res.status !== 'all') {
        nextAdv.status = res.status;
      }
    } else if (val && val.trim() && val !== 'all') {
      nextAdv[fieldKey] = val.trim();
    }

    setAdvFilters(nextAdv);
    setCurrentPage(1);
    fetchRfqs(1, pageSize, nextAdv, searchQuery);
  };

  const handleResetAdvFilter = () => {
    setAdvFilters({});
    setCurrentPage(1);
    fetchRfqs(1, pageSize, {}, searchQuery);
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const filters: any = { ...advFilters };
      if (searchQuery) filters.search = searchQuery;
      const blob = await tradingRFQService.exportCSV(filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Trading_RFQs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Trading RFQs exported successfully');
    } catch (err) {
      toast.error('Failed to export CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      const res = await tradingRFQService.delete(deleteId);
      handleDeleteResponseToast(res, 'RFQ record removed');
      setDeleteId(null);
      fetchRfqs(currentPage);
    } catch (err) {
      toast.error('Failed to delete RFQ');
    }
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = totalCount;
    const mailSent = rfqs.filter((r) => r.is_mail_sent).length;
    const uniqueSuppliers = new Set(
      rfqs.map((r) => r.supplier_id?.id || r.supplier_id?.com_name || r.supplier_id).filter(Boolean)
    ).size;
    const uniqueEnquiries = new Set(
      rfqs.map((r) => r.enquiry_id?.id || r.enquiry_id?.e_code || r.enquiry_id).filter(Boolean)
    ).size;
    return { total, mailSent, uniqueSuppliers, uniqueEnquiries };
  }, [rfqs, totalCount]);

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'code',
      header: 'RFQ Code',
      width: 140,
      sticky: true,
      render: (rfq: any) => (
        <span
          className="text-xs font-bold tracking-tight cursor-pointer hover:underline"
          style={{ color: primaryColor }}
          onClick={() => {
            setSelectedRfq(rfq);
            setDetailsModalOpen(true);
          }}
        >
          {rfq.rfq_code || `RFQ #${rfq.id}`}
        </span>
      )
    },
    {
      key: 'date',
      header: 'RFQ Date',
      type: 'date' as const,
      width: 130,
      render: (rfq: any) => (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {rfq.rfq_date ? new Date(rfq.rfq_date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-') : '-'}
        </span>
      )
    },
    {
      key: 'supplier',
      header: 'Supplier',
      type: 'select' as const,
      options: supplierOptions,
      width: 240,
      render: (rfq: any) => {
        const suppName = rfq.supplier_id?.com_name || rfq.supplier_id?.name || 'Assigned Supplier';
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50">
            <Building2 className="h-3 w-3 shrink-0" />
            <span className="truncate max-w-[190px]">{suppName}</span>
          </span>
        );
      }
    },
    {
      key: 'customer',
      header: 'Customer',
      type: 'select' as const,
      options: customerOptions,
      width: 180,
      render: (rfq: any) => {
        const custName = rfq.customer_id?.com_name || rfq.customer_id?.name || (typeof rfq.customer_id === 'string' ? rfq.customer_id : '') || 'N/A';
        return (
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {custName}
          </span>
        );
      }
    },
    {
      key: 'enquiry',
      header: 'Enquiry Ref',
      width: 140,
      render: (rfq: any) => {
        const enqCode = rfq.enquiry_id?.e_code || (typeof rfq.enquiry_id === 'string' ? rfq.enquiry_id : 'Enquiry Ref');
        return (
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono">
            {enqCode}
          </span>
        );
      }
    },
    {
      key: 'products_data',
      header: 'Items',
      width: 110,
      className: 'text-center',
      render: (rfq: any) => {
        const prodCount = Array.isArray(rfq.products_data) ? rfq.products_data.length : 0;
        return (
          <Badge variant="outline" className="font-semibold text-[11px]">
            {prodCount} Items
          </Badge>
        );
      }
    },
    {
      key: 'is_mail_sent',
      header: 'Mail Dispatch',
      width: 140,
      className: 'text-center',
      render: (rfq: any) => (
        rfq.is_mail_sent ? (
          <span className="inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> Sent
          </span>
        ) : (
          <span className="inline-flex items-center text-xs font-medium text-slate-400 gap-1">
            <XCircle className="h-3.5 w-3.5 shrink-0" /> Not Sent
          </span>
        )
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      className: 'text-center',
      type: 'status' as const,
      options: RFQ_STATUS_OPTIONS,
      render: (rfq: any) => (
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          {rfq.status || 'Sent'}
        </span>
      )
    }
  ], [primaryColor, supplierOptions, customerOptions]);

  const filterHeaders = useMemo(() =>
    columns.filter(c => c.key !== 'products_data' && c.key !== 'is_mail_sent' && c.key !== 'actions'),
    [columns]
  );

  const actions = (rfq: any) => (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950 cursor-pointer"
        onClick={() => {
          setSelectedRfq(rfq);
          setDetailsModalOpen(true);
        }}
        title="View RFQ Details"
      >
        <Eye className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
        onClick={() => setDeleteId(rfq.id)}
        title="Delete RFQ"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );

  const hasActiveFilter = Boolean(searchQuery || Object.keys(advFilters).length > 0);
  const hasDataOrFilter = Boolean(totalCount > 0 || rfqs.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-3"
    >
      {/* Breadcrumb */}
      <div className="text-left print:hidden">
        <Breadcrumb>
          <BreadcrumbList className="dark:text-slate-400">
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="dark:text-slate-300">Request For Quotation (RFQ)</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm print:hidden">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-indigo-600" />
              Trading Request For Quotation (RFQ)
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalCount} RFQS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              {hasDataOrFilter && (
                <AdvancedFilter
                  headers={filterHeaders}
                  statusOptions={RFQ_STATUS_OPTIONS}
                  onApply={handleApplyAdvFilter}
                  onReset={handleResetAdvFilter}
                  primaryColor={primaryColor}
                />
              )}

              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> {isExporting ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Trading RFQs</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{kpis.total}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">RECORDS GENERATED</p>
          </div>
          <div className="h-11 w-11 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Suppliers Contacted</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{kpis.uniqueSuppliers}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">1 RECORD / SUPPLIER</p>
          </div>
          <div className="h-11 w-11 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Trading Enquiries</p>
            <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">{kpis.uniqueEnquiries}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">ASSOCIATED ENQUIRIES</p>
          </div>
          <div className="h-11 w-11 rounded-lg bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Emails Dispatched</p>
            <p className="text-2xl font-black text-violet-600 dark:text-violet-400 mt-1">{kpis.mailSent}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">SUPPLIER NOTIFICATIONS</p>
          </div>
          <div className="h-11 w-11 rounded-lg bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center text-violet-600">
            <Mail className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm space-y-3 bg-white dark:bg-slate-900 print:shadow-none print:border-none print:p-0 print:bg-transparent">
        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-sm text-slate-500 mb-3 min-w-0 print:hidden">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalCount}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <>
                {/* Live Search */}
                <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                  <Input
                    placeholder="Search RFQ code, supplier, enquiry..."
                    className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* Create Action */}
            <Button
              className="h-9 px-4 shrink-0 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center cursor-pointer"
              style={{ backgroundColor: primaryColor }}
              onClick={() => setCreateSourceModalOpen(true)}
            >
              <Plus className="h-4 w-4 mr-1.5" /> Generate RFQ
            </Button>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={rfqs}
            actions={actions}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalCount}
            loading={loading}
            onChangePage={(p) => handlePageChange(p)}
            onChangePageSize={(s) => handlePageSizeChange(s)}
            showRowsPerPage={false}
            title="Trading RFQ"
            emptyMessage="No Trading RFQ records found. Generate an RFQ from a Trading Enquiry to see records here."
          />
        </div>
      </div>

      {/* Details Modal */}
      <UnifiedRfqOverviewModal
        isOpen={detailsModalOpen}
        onClose={() => {
          setDetailsModalOpen(false);
          setSelectedRfq(null);
        }}
        rfq={selectedRfq}
        moduleTitle="Trading Request For Quotation"
        onReDispatch={(rfq) => {
          setSelectedSourceForGenerate({
            id: rfq.enquiry_id?.id || rfq.enquiry_id,
            code: rfq.enquiry_id?.e_code || rfq.rfq_code,
            items: rfq.products_data || []
          });
          setGenerateModalOpen(true);
        }}
      />

      <CreateRfqSourceModal
        isOpen={createSourceModalOpen}
        onClose={() => setCreateSourceModalOpen(false)}
        moduleType="TRADING"
        onSelectSource={handleSelectSource}
      />

      {generateModalOpen && (
        <UnifiedGenerateRFQModal
          isOpen={generateModalOpen}
          onClose={() => {
            setGenerateModalOpen(false);
            setSelectedSourceForGenerate(null);
          }}
          documentRef={selectedSourceForGenerate?.code || ''}
          sourceTypeLabel="Trading Enquiry"
          initialItems={selectedSourceForGenerate?.items || []}
          onDispatch={handleDispatchCreatedRfq}
          isSending={isSendingRfq}
        />
      )}

      {/* Delete Confirmation */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this Trading RFQ record? This action will soft-delete the RFQ.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
