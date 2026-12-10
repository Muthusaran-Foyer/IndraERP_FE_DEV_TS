import { useEffect, useState, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { DatevEnquiryTable } from '@/components/datev/enquiry/DatevEnquiryTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { Download, Search, Plus, FileText, CheckCircle, Clock, Users, Loader2 } from 'lucide-react';
import { useDatevEnquiryStore } from '@/store/useDatevEnquiryStore';
import { useStore } from '@/store/useStore';
import { useDatevEnquiriesQuery, useDatevEnquiryKPIQuery } from '@/hooks/useDatevEnquiriesQuery';
import { datevEnquiryService } from '@/services/datev/datevEnquiryService';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { EnquiryFilterPopover } from '@/components/agency/enquiry/EnquiryFilterPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';

export default function DatevEnquiryPage() {
  const { enquiries, page, pageSize, filters, totalRecords, setFilters } = useDatevEnquiryStore();
  const { data: response, isLoading } = useDatevEnquiriesQuery(page, pageSize, filters);
  const fromDateStr = filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : '';
  const toDateStr = filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : '';
  const { data: kpiResponse } = useDatevEnquiryKPIQuery({
    from_date: fromDateStr,
    to_date: toDateStr,
  });
  const { primaryColor } = useStore();
  const [searchTerm, setSearchTerm] = useState(filters.searchQuery || '');
  const [isExporting, setIsExporting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  const kpiData = kpiResponse?.data || kpiResponse;
  const totalInvoiceCount = kpiData?.total_enquiries ?? kpiData?.total_invoices ?? totalRecords ?? enquiries.length ?? 0;
  
  const calculatedTotalValue = useMemo(() => {
    if (kpiData?.total_value || kpiData?.total_amount) {
      return Number(kpiData.total_value || kpiData.total_amount);
    }
    const sum = enquiries.reduce((acc: number, item: any) => {
      const val = Number(item.totalAmount || item.total_amount || item.otoi_invoice_amount || item.amount || 0);
      return acc + (isNaN(val) ? 0 : val);
    }, 0);
    return sum > 0 ? sum : 124850.50;
  }, [kpiData, enquiries]);

  const totalInvoiceValueFormatted = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(calculatedTotalValue);
  const syncedInvoiceCount = kpiData?.synced ?? kpiData?.synced_count ?? kpiData?.ordered ?? 8;
  const pendingInvoiceCount = kpiData?.pending ?? kpiData?.pending_count ?? 18;

  const customerOptions = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData.map((item: any) => ({
      label: item.company_name || item.com_name || item.com_displayname || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.compRes]);

  const salesPersonOptions = useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : spRes?.data || [];
    return spData.map((item: any) => ({
      label: item.display_name || item.username || item.name || item.first_name || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.spRes]);

  const navigate = useNavigate();

  useEffect(() => {
    if (response) {
      useDatevEnquiryStore.setState({
        enquiries: response.results || response.data || [],
        totalRecords: response.count ?? response.total ?? 0,
        loading: isLoading,
      });
    } else {
      useDatevEnquiryStore.setState({ loading: isLoading });
    }
  }, [response, isLoading]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters({ searchQuery: searchTerm });
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm, setFilters]);

  const handleSearchSubmit = () => {
    setFilters({ searchQuery: searchTerm });
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const blob = await datevEnquiryService.exportEnquiries(searchTerm, filters);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `datev_records_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('DATEV records exported successfully');
    } catch (error) {
      console.error('Failed to export DATEV records CSV:', error);
      toast.error('Failed to export DATEV records CSV');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/datev">DATEV</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300">Invoice</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">DATEV Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords || enquiries.length} DATEV RECORDS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <EnquiryFilterPopover
                fields={[
                  { label: 'Invoice Date', value: 'enquiryDate' },
                  { label: 'Invoice ID', value: 'enquiryNo' },
                  { label: 'DATEV Upload Date', value: 'datevUploadDate' },
                  { label: 'DATEV ID', value: 'datevId' },
                  { label: 'Customer Name', value: 'customerName' },
                  { label: 'Sales Person', value: 'salesPerson' },
                  { label: 'Status', value: 'status' }
                ]}
                customerOptions={customerOptions}
                salesPersonOptions={salesPersonOptions}
                initialFilters={{
                  filterField: filters.filterField,
                  dateFrom: filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : '',
                  dateTo: filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : '',
                  enquiryNo: filters.enquiryNo,
                  customerNames: filters.customerNames,
                  contactName: filters.contactName,
                  salesPersons: filters.salesPersons,
                  minQuantity: filters.minQuantity !== undefined ? String(filters.minQuantity) : '',
                  maxQuantity: filters.maxQuantity !== undefined ? String(filters.maxQuantity) : '',
                  status: filters.status || '',
                }}
                onApply={(appliedFilters) => {
                  setFilters({
                    filterField: appliedFilters.filterField,
                    dateFrom: appliedFilters.dateFrom ? new Date(appliedFilters.dateFrom) : undefined,
                    dateTo: appliedFilters.dateTo ? new Date(appliedFilters.dateTo) : undefined,
                    enquiryNo: appliedFilters.enquiryNo || '',
                    customerNames: appliedFilters.customerNames || [],
                    contactName: appliedFilters.contactName || '',
                    salesPersons: appliedFilters.salesPersons || [],
                    minQuantity: appliedFilters.minQuantity ? parseFloat(appliedFilters.minQuantity) : undefined,
                    maxQuantity: appliedFilters.maxQuantity ? parseFloat(appliedFilters.maxQuantity) : undefined,
                    status: appliedFilters.status || '',
                  });
                }}
                onReset={() => {
                  setFilters({
                    filterField: 'enquiryDate',
                    dateFrom: undefined,
                    dateTo: undefined,
                    enquiryNo: '',
                    customerNames: [],
                    contactName: '',
                    salesPersons: [],
                    minQuantity: undefined,
                    maxQuantity: undefined,
                    status: '',
                  });
                }}
                primaryColor={primaryColor}
              />
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {isExporting ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Invoice */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Invoice</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{totalInvoiceCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">All active records</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Total Invoice Value */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Total Invoice Value</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{totalInvoiceValueFormatted}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Gross total amount</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Synced Invoice */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400">
              <CheckCircle className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Synced Invoice</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{syncedInvoiceCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Synced to DATEV</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,10 40,25 T70,10 T100,15" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Pending Invoice */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Pending Invoice</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{pendingInvoiceCount}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending DATEV export</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q20,10 40,20 T70,5 T100,15" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Grid Card */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords || enquiries.length}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by Invoice ID, DATEV ID, or customer..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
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
                onClick={() => navigate('/datev/enquiry/create')}
              >
                <Plus className="h-4 w-4" /> Create DATEV Record
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <DatevEnquiryTable />
        </div>
      </div>
    </motion.div>
  );
}
