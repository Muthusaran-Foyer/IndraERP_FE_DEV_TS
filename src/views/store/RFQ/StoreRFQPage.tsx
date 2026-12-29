import { useEffect, useState, useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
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
  Calendar,
  CheckCircle2,
  XCircle,
  X,
  Eye,
  Trash2,
  Layers,
  Clock,
  Store as StoreIcon,
  Ban,
  MoreHorizontal
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { UnifiedRfqOverviewModal } from '@/components/rfq/UnifiedRfqOverviewModal';
import { CreateRfqSourceModal } from '@/components/rfq/CreateRfqSourceModal';
import { UnifiedGenerateRFQModal, RfqProductItem } from '@/components/rfq/UnifiedGenerateRFQModal';
import { storeRFQService } from '@/services/store/storeServices';
import { toast } from 'sonner';
import { handleDeleteResponseToast, resolveApprovalStatus, approvalStatusBadgeStyles, getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  // DropdownMenu,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ConfirmationCancelBox } from '@/components/ui/ConfirmationCancelBox';
import { AdvancedFilter, FilterResult, FilterHeaderOption } from '@/components/store/advancedFilter';

export default function StoreRFQPage() {
  const { primaryColor } = useStore();
  const [rfqs, setRfqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilters, setActiveFilters] = useState<any | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // KPI Data from endpoint
  const [kpiData, setKpiData] = useState<any>(null);
  const [loadingKpi, setLoadingKpi] = useState(false);

  // Selected RFQ for Details Modal
  const [selectedRfq, setSelectedRfq] = useState<any | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  // Delete Dialog
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [rfqToDelete, setRfqToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Cancel Dialog
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [rfqToCancel, setRfqToCancel] = useState<any | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const handleCancelConfirm = async () => {
    if (!rfqToCancel?.id) return;
    try {
      setIsCancelling(true);
      await storeRFQService.patch(rfqToCancel.id, {
        approvalstatus: 'CANCELLED'
      });
      toast.success('RFQ cancelled successfully!');
      setCancelModalOpen(false);
      setRfqToCancel(null);
      fetchRfqs(currentPage);
      fetchKpiData();
    } catch (error: any) {
      console.error('Failed to cancel RFQ:', error);
      toast.error(error?.message || 'Failed to cancel RFQ');
    } finally {
      setIsCancelling(false);
    }
  };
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
    const toastId = toast.loading(`Generating Store RFQ records for ${totalRecipients} recipient(s)...`);
    try {
      await storeRFQService.generateRFQ({
        module_type: 'STORE',
        source_type: 'ENQUIRY',
        source_id: Number(selectedSourceForGenerate.id),
        supplier_ids: supplierIds,
        contact_ids: contactIds,
        custom_emails: customEmails,
        remarks: remarks,
        products_data: productsData,
        custom_html: customHtml,
        email_content: emailContent
      });

      toast.success('Store RFQ generated & dispatched successfully!', { id: toastId });
      setGenerateModalOpen(false);
      setSelectedSourceForGenerate(null);
      fetchRfqs(1);
      fetchKpiData();
    } catch (err: any) {
      console.error('Failed to generate store RFQ:', err);
      toast.error(err?.message || 'Failed to generate RFQ', { id: toastId });
    } finally {
      setIsSendingRfq(false);
    }
  };

  // Fetch KPI data from GET /api/kpi/store-rfq/ or GET /api/storeapp/tblrfqstore/kpi/
  const fetchKpiData = async () => {
    setLoadingKpi(true);
    try {
      const params: any = {};
      if (activeFilters?.from_date) params.from_date = activeFilters.from_date;
      if (activeFilters?.to_date) params.to_date = activeFilters.to_date;
      const res = await storeRFQService.getKPI(params);
      if (res) {
        setKpiData(res);
      }
    } catch (err) {
      console.error('Failed to load Store RFQ KPI cards', err);
    } finally {
      setLoadingKpi(false);
    }
  };

  useEffect(() => {
    fetchKpiData();
  }, [activeFilters?.from_date, activeFilters?.to_date]);

  // Fetch RFQ records: Search or Advanced Filter or Standard list
  const fetchRfqs = async (page = 1) => {
    setLoading(true);
    try {
      let res: any;
      if (activeFilters) {
        // Advanced Filter payload
        res = await storeRFQService.getAll(page, {
          ...activeFilters,
          page,
        });
      } else if (searchQuery.trim()) {
        // Search endpoint: GET /api/storeapp/tblrfqstore/search/?page=1&search={searchTerm}
        res = await storeRFQService.search(searchQuery.trim(), page);
      } else {
        // Standard list
        res = await storeRFQService.getAll(page);
      }

      const data = res?.data || res;
      if (data?.results) {
        setRfqs(data.results);
        setTotalCount(data.count ?? data.results.length);
        setTotalPages(data.total_pages || Math.ceil((data.count || data.results.length) / 10) || 1);
        setCurrentPage(data.current_page || page);
      } else if (Array.isArray(data)) {
        setRfqs(data);
        setTotalCount(data.length);
        setTotalPages(1);
        setCurrentPage(1);
      }
    } catch (err: any) {
      console.error('Failed to load store RFQs', err);
      toast.error('Failed to load Store RFQ records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRfqs(1);
  }, [activeFilters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRfqs(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const filters: any = {};
      if (searchQuery) filters.search = searchQuery;
      if (activeFilters?.from_date) filters.from = activeFilters.from_date;
      if (activeFilters?.to_date) filters.to = activeFilters.to_date;
      const blob = await storeRFQService.exportCSV(filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Store_RFQs_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Store RFQs exported successfully');
    } catch (err) {
      toast.error('Failed to export CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!rfqToDelete) return;
    try {
      setIsDeleting(true);
      await storeRFQService.delete(String(rfqToDelete.id));
      toast.success('Store RFQ record removed');
      setDeleteModalOpen(false);
      setRfqToDelete(null);
      fetchRfqs(currentPage);
      fetchKpiData();
    } catch (err) {
      toast.error('Failed to delete RFQ');
    } finally {
      setIsDeleting(false);
    }
  };

  // KPI card values mapping according to specification
  const kpiValues = useMemo(() => {
    const rawCards = kpiData?.cards || (Array.isArray(kpiData) ? kpiData : null);

    // Card 1: Total Store RFQs
    const totalRfqs = kpiData?.total_rfqs ?? rawCards?.[0]?.value ?? totalCount;
    const totalSubtext = rawCards?.[0]?.subtext || "RECORDS GENERATED";

    // Card 2: Suppliers Contacted
    const suppliersContacted = kpiData?.suppliers_contacted ?? rawCards?.[1]?.value ?? (
      new Set(
        rfqs.map((r) => r.supplier_id?.id || r.supplier_id?.com_name || (Array.isArray(r.suppliers_detail) ? r.suppliers_detail[0]?.id : null)).filter(Boolean)
      ).size
    );
    const suppliersSubtext = kpiData?.cards?.[1]?.subtext || kpiData?.suppliers_subtext || "1 RECORD / SUPPLIER";

    // Card 3: Store Enquiries
    const storeEnquiries = kpiData?.store_enquiries ?? rawCards?.[2]?.value ?? (
      new Set(
        rfqs.map((r) => r.store_enquiry_id?.id || r.store_enquiry_id?.e_code || r.store_enquiry_id).filter(Boolean)
      ).size
    );
    const enquiriesSubtext = rawCards?.[2]?.subtext || "SOURCE ENQUIRIES";

    // Card 4: Mails Dispatched
    const mailsDispatched = kpiData?.mails_dispatched ?? rawCards?.[3]?.value ?? (
      rfqs.filter((r) => r.is_mail_sent).length
    );
    const mailsSubtext = rawCards?.[3]?.subtext || "SUPPLIER NOTIFICATIONS";

    return {
      totalRfqs,
      totalSubtext,
      suppliersContacted,
      suppliersSubtext,
      storeEnquiries,
      enquiriesSubtext,
      mailsDispatched,
      mailsSubtext,
    };
  }, [kpiData, totalCount, rfqs]);

  // Fetch suppliers dropdown for Advanced Filter: /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['supplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
    staleTime: 1000 * 60 * 5,
  });

  const supplierOptions = useMemo(() => {
    const rawData =
      supplierDropdownRes?.data?.results ||
      supplierDropdownRes?.data ||
      supplierDropdownRes?.results ||
      supplierDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];
    return list
      .map((s: any) => {
        const id = s.id ?? s.value ?? s.supplier_id ?? s.com_id;
        const name =
          s.label ||
          s.com_displayname ||
          s.com_name ||
          s.name ||
          s.company_name ||
          s.com_legalname ||
          (id ? `Supplier #${id}` : '');
        return {
          label: String(name),
          value: String(id),
        };
      })
      .filter((item: any) => Boolean(item.value && item.value !== 'undefined'));
  }, [supplierDropdownRes]);

  // Configured filter headers for AdvancedFilter
  const filterHeaders: FilterHeaderOption[] = useMemo(() => [
    {
      key: 'RFQ Date',
      label: 'RFQ Date',
      type: 'date',
    },
    {
      key: 'RFQ Code',
      label: 'RFQ Code',
      type: 'text',
    },
    {
      key: 'Supplier Name',
      label: 'Supplier Name',
      type: 'select',
      options: supplierOptions,
    },
    {
      key: 'Enquiry Ref',
      label: 'Enquiry Ref',
      type: 'text',
    },
  ], [supplierOptions]);

  // Columns for ReusableTable
  const columns = useMemo<ColumnConfig<any>[]>(() => [
    {
      key: 'rfq_code',
      header: 'RFQ Code',
      render: (rfq: any) => (
        <span
          className="text-xs font-bold hover:underline cursor-pointer font-mono tracking-tight"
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
      key: 'rfq_date',
      header: 'RFQ Date',
      render: (rfq: any) => {
        const d = rfq.rfq_date ? new Date(rfq.rfq_date) : null;
        return (
          <span className="text-xs text-slate-650 font-semibold font-mono dark:text-slate-350">
            {d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-GB').replace(/\//g, '-') : (rfq.rfq_date || '-')}
          </span>
        );
      }
    },
    {
      key: 'supplier',
      header: 'Supplier (1 Record / Supplier)',
      render: (rfq: any) => {
        const suppName = rfq.supplier_id?.com_name || rfq.supplier_id?.name || (Array.isArray(rfq.suppliers_detail) && rfq.suppliers_detail[0] ? rfq.suppliers_detail[0].com_name : 'N/A');
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50">
            <Building2 className="h-3 w-3" />
            {suppName}
          </span>
        );
      }
    },
    {
      key: 'enquiry_ref',
      header: 'Enquiry Ref',
      render: (rfq: any) => {
        const enqCode = rfq.store_enquiry_id?.e_code || (typeof rfq.store_enquiry_id === 'string' ? rfq.store_enquiry_id : (rfq.store_enquiry_id?.id ? `ENQ#${rfq.store_enquiry_id.id}` : 'Enquiry Ref'));
        return (
          <span className="text-xs font-semibold font-mono text-slate-600 dark:text-slate-400">
            {enqCode}
          </span>
        );
      }
    },
    {
      key: 'items',
      header: 'Items',
      align: 'center',
      render: (rfq: any) => {
        const prodCount = Array.isArray(rfq.products_data) ? rfq.products_data.length : 0;
        return (
          <Badge variant="outline" className="font-semibold text-[11px] px-2.5 py-0.5">
            {prodCount} Items
          </Badge>
        );
      }
    },
    {
      key: 'mail_dispatch',
      header: 'Mail Dispatch',
      align: 'center',
      render: (rfq: any) => (
        rfq.is_mail_sent ? (
          <span className="inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Sent
          </span>
        ) : (
          <span className="inline-flex items-center text-xs font-medium text-slate-400 gap-1">
            <XCircle className="h-3.5 w-3.5" /> Not Sent
          </span>
        )
      )
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (rfq: any) => {
        const status = resolveApprovalStatus(rfq.raw || rfq);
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
  ], [primaryColor]);

  const actions = (rfq: any) => {
    const { isApprovalFlow, isApproved, isPending, isCancelled, isRejected, canCancel } = getStoreApprovalFlowState(rfq.raw || rfq);

    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          } />
          <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800 dark:border-slate-700">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="dark:text-slate-200">RFQ Actions</DropdownMenuLabel>
              <DropdownMenuSeparator className="dark:bg-slate-700" />
              <DropdownMenuItem
                className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                onClick={() => {
                  setSelectedRfq(rfq);
                  setDetailsModalOpen(true);
                }}
              >
                <Eye className="h-4 w-4 text-blue-650" /> View Details
              </DropdownMenuItem>

              {canCancel && (
                <DropdownMenuItem
                  className="gap-2 cursor-pointer font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20"
                  onClick={() => {
                    setRfqToCancel(rfq);
                    setCancelModalOpen(true);
                  }}
                >
                  <Ban className="h-4 w-4 text-amber-500" /> Cancel RFQ
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            {!isCancelled && !isRejected && (
              <>
                <DropdownMenuSeparator className="dark:bg-slate-700" />
                <DropdownMenuItem
                  className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700 font-medium"
                  onClick={() => {
                    setRfqToDelete(rfq);
                    setDeleteModalOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete RFQ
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
      className="max-w-[1600px] mx-auto space-y-6 text-left pb-16"
    >
      {/* Breadcrumb */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList className="dark:text-slate-400">
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="dark:text-slate-300">Request For Quotation (RFQ)</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Unified Header Card matching Store Enquiry / Credit Note */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <StoreIcon className="h-6 w-6 text-indigo-600" />
              Store Request For Quotation (RFQ)
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalCount} RFQ RECORDS REGISTERED
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Track quotation requests dispatched to registered suppliers from Store enquiries
            </p>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <AdvancedFilter
                headers={filterHeaders}
                onApply={(res: FilterResult) => {
                  const field = res.selectedField;
                  const payload: any = {
                    isFilter: true,
                    page: 1,
                    paginate: true,
                  };

                  if (field === 'RFQ Date' || res.fieldType === 'date') {
                    const dates = res.dateFrom && res.dateTo ? [res.dateFrom, res.dateTo] : (res.dateFrom ? [res.dateFrom, res.dateFrom] : []);
                    payload.rfq_date = dates.length > 0 ? dates : undefined;
                    payload.from_date = res.dateFrom || undefined;
                    payload.to_date = res.dateTo || undefined;
                    if (dates.length > 0) {
                      payload.filters = [{ field: 'RFQ Date', value: dates }];
                    }
                  } else if (field === 'RFQ Code') {
                    const code = res.searchValue?.trim();
                    if (code) {
                      payload.rfq_code = code;
                      payload.filters = [{ field: 'RFQ Code', value: code }];
                    }
                  } else if (
                    field === 'Supplier Name' ||
                    field === 'Supplier' ||
                    field === 'supplier' ||
                    field === 'supplier_id' ||
                    field === 'supplierName'
                  ) {
                    const suppId = (res.selectedValues && res.selectedValues.length === 1 ? res.selectedValues[0] : res.searchValue)?.trim();
                    if (suppId) {
                      payload.supplier = suppId;
                      payload.supplier_id = !isNaN(Number(suppId)) ? Number(suppId) : suppId;
                      payload.filters = [{ field: 'Supplier Name', value: suppId }];
                    }
                  } else if (field === 'Enquiry Ref') {
                    const enq = res.searchValue?.trim();
                    if (enq) {
                      payload.enquiry_ref = enq;
                      payload.filters = [{ field: 'Enquiry Ref', value: enq }];
                    }
                  } else if (field === 'approvalstatus' || res.approvalStatus || res.filters?.approvalstatus) {
                    const appSt = res.approvalStatus || res.filters?.approvalstatus || res.status;
                    if (appSt && appSt.toLowerCase() !== 'all') {
                      payload.approvalstatus = appSt;
                      payload.filters = [{ field: 'Approval Status', value: appSt }];
                    }
                  } else if (field === 'Status' || res.fieldType === 'status') {
                    const st = res.status;
                    if (st && st.toLowerCase() !== 'all') {
                      payload.status = st;
                      payload.filters = [{ field: 'Status', value: st }];
                    }
                  }

                  setActiveFilters(payload);
                  setSearchQuery('');
                }}
                onReset={() => {
                  setActiveFilters(null);
                  setSearchQuery('');
                }}
                primaryColor={primaryColor}
              />
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> {isExporting ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards Grid according to specification */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 mb-6">
        {/* Card 1: Total Store RFQs */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">TOTAL STORE RFQS</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{kpiValues.totalRfqs}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium uppercase tracking-wider">{kpiValues.totalSubtext}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-600">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        {/* Card 2: Suppliers Contacted */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">SUPPLIERS CONTACTED</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">{kpiValues.suppliersContacted}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium uppercase tracking-wider">{kpiValues.suppliersSubtext}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        {/* Card 3: Store Enquiries */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">STORE ENQUIRIES</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 font-mono">{kpiValues.storeEnquiries}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium uppercase tracking-wider">{kpiValues.enquiriesSubtext}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Card 4: Mails Dispatched */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">MAILS DISPATCHED</p>
            <p className="text-2xl font-bold text-violet-600 dark:text-violet-400 font-mono">{kpiValues.mailsDispatched}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium uppercase tracking-wider">{kpiValues.mailsSubtext}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/20 flex items-center justify-center text-violet-600">
            <Mail className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0 text-left">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalCount}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search - Placed on the Right! */}
            <div className="relative w-full sm:w-80 md:w-96 max-w-full shrink min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search RFQ, supplier, enquiry..."
                title="Search RFQ, supplier, enquiry..."
                aria-label="Search RFQ, supplier, enquiry"
                className="w-full pl-10 pr-8 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeFilters) setActiveFilters(null);
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center cursor-pointer"
                style={{ backgroundColor: primaryColor }}
                onClick={() => setCreateSourceModalOpen(true)}
              >
                <Plus className="h-4 w-4" /> Create RFQ
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={rfqs}
            actions={actions}
            page={currentPage}
            pageSize={10}
            totalRecords={totalCount}
            onChangePage={(p) => {
              setCurrentPage(p);
              fetchRfqs(p);
            }}
            showRowsPerPage={false}
            loading={loading}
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
        moduleTitle="Store Request For Quotation"
        onReDispatch={(rfq) => {
          setSelectedSourceForGenerate({
            id: rfq.store_enquiry_id?.id || rfq.store_enquiry_id || rfq.id,
            code: rfq.store_enquiry_id?.e_code || rfq.rfq_code,
            items: rfq.products_data || []
          });
          setGenerateModalOpen(true);
        }}
      />

      <CreateRfqSourceModal
        isOpen={createSourceModalOpen}
        onClose={() => setCreateSourceModalOpen(false)}
        moduleType="STORE"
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
          sourceTypeLabel="Store Source"
          initialItems={selectedSourceForGenerate?.items || []}
          onDispatch={handleDispatchCreatedRfq}
          isSending={isSendingRfq}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setRfqToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Store RFQ"
        description="Are you sure you want to delete this RFQ? This action cannot be undone."
        isDeleting={isDeleting}
      />

      <ConfirmationCancelBox
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setRfqToCancel(null);
        }}
        title="Cancel Store RFQ"
        moduleName="Store RFQ"
        code={rfqToCancel?.rfq_code || rfqToCancel?.code || (rfqToCancel?.id ? `#${rfqToCancel.id}` : '')}
        isCancelling={isCancelling}
        onConfirm={handleCancelConfirm}
      />
    </motion.div>
  );
}
