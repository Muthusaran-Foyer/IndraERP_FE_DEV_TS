import React, { useState, useMemo, useRef } from 'react';
import {
  Truck,
  Clock,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import {
  reportsService,
  ShipmentReportPayload,
  ShipmentReportRow,
  ShipmentReportAPIResponse
} from '@/services/reportsService';
import { toast } from 'sonner';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

export interface TrackerRow {
  id: string;
  sub_po: string;
  is_pending: boolean;
  ertex_etd: string;
  invoice_no: string;
  invoice_date: string;
  etd_port: string;
  eta_port: string;
  transit_time: string | number | null;
  container_no: string;
  liner: string;
  quantity: number;
  value_eur: number;
  documents_status: string;
  payment_date: string;
  payment_status: string;
  supplier_name?: string;
  customer_name?: string;
  destination_port?: string;
  departure_port?: string;
  salesperson_name?: string;
  product_name?: string;
  business_type?: string;
}

const cleanName = (val?: string) => {
  if (!val) return '-';
  const cleaned = val.replace(/\s*\/\/\s*DETAILS NOT AVAILABLE/gi, '').trim();
  return cleaned || '-';
};

export default function ShipmentOrderStatusTrackerPage() {
  const { primaryColor } = useStore();
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Filter Form States (TYPE, SALES PERSON, CUSTOMER NAME, SUPPLIER NAME, DURATION)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('ALL');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  // Active Applied Filter States for API Query
  const [hasApplied, setHasApplied] = useState(false);
  const [activeType, setActiveType] = useState(defaultReportType);

  React.useEffect(() => {
    if (!canAll && (typeFilter === 'ALL' || activeType === 'ALL')) {
      setTypeFilter(defaultReportType);
      setActiveType(defaultReportType);
    } else if (!canTrading && (typeFilter === '2' || activeType === '2')) {
      setTypeFilter('3');
      setActiveType('3');
    } else if (!canStore && (typeFilter === '3' || activeType === '3')) {
      setTypeFilter('2');
      setActiveType('2');
    }
  }, [canAll, canTrading, canStore, defaultReportType, typeFilter, activeType]);
  const [activeSalesPerson, setActiveSalesPerson] = useState('ALL');
  const [activeCustomer, setActiveCustomer] = useState('ALL');
  const [activeSupplier, setActiveSupplier] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('ALL');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');

  // Modal State
  const [selectedPendingOrder, setSelectedPendingOrder] = useState<TrackerRow | null>(null);
  const [isSampleModalOpen, setIsSampleModalOpen] = useState(false);

  // Dropdown Queries
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['dropdowns', 'salesPersons'],
    queryFn: dropdownService.getSalesPersons,
    staleTime: 1000 * 60 * 5,
  });

  const { data: customersRes } = useQuery({
    queryKey: ['dropdowns', 'customers'],
    queryFn: dropdownService.getCustomers,
    staleTime: 1000 * 60 * 5,
  });

  const { data: suppliersRes } = useQuery({
    queryKey: ['dropdowns', 'suppliers'],
    queryFn: dropdownService.getSuppliers,
    staleTime: 1000 * 60 * 5,
  });

  const salesPersonsData = useMemo(() => {
    const raw = Array.isArray(salesPersonsRes) ? salesPersonsRes : (salesPersonsRes?.data || salesPersonsRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.display_name || item.name || item.username || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [salesPersonsRes]);

  const customersData = useMemo(() => {
    const raw = Array.isArray(customersRes) ? customersRes : (customersRes?.data || customersRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.com_name || item.company_name || item.name || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [customersRes]);

  const suppliersData = useMemo(() => {
    const raw = Array.isArray(suppliersRes) ? suppliersRes : (suppliersRes?.data || suppliersRes?.results || []);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      value: String(item.id ?? item.value ?? ''),
      label: String(item.com_name || item.company_name || item.name || item.label || item.id)
    })).filter(i => i.value && i.label) : [];
  }, [suppliersRes]);

  // Label resolvers for dropdown triggers
  const getTypeLabel = (val: string) => {
    if (val === '1') return 'AGENCY';
    if (val === '2') return 'TRADING';
    if (val === '3') return 'STORE';
    return 'ALL';
  };

  const getSalesPersonLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = salesPersonsData.find((sp) => sp.value === val);
    return found ? found.label : val;
  };

  const getCustomerLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = customersData.find((c) => c.value === val);
    return found ? found.label : val;
  };

  const getSupplierLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = suppliersData.find((s) => s.value === val);
    return found ? found.label : val;
  };

  const getDurationLabel = (val: string) => {
    if (val === '1') return 'THIS MONTH';
    if (val === '2') return 'LAST MONTH';
    if (val === '3') return 'LAST 3 MONTHS';
    if (val === '7') return 'CUSTOM DATE';
    return 'ALL';
  };

  // Main Report Query for /api/reports/shipment-report/
  const { data: reportResponse, isLoading } = useQuery({
    queryKey: [
      'shipmentReport',
      activeType,
      activeSalesPerson,
      activeCustomer,
      activeSupplier,
      activeDuration,
      activeStartDate,
      activeEndDate
    ],
    queryFn: async () => {
      // Build clean payload matching backend endpoint spec
      const payload: ShipmentReportPayload = {
        duration: activeDuration || 'ALL',
        business_type: activeType === '1' || activeType === 'agency'
          ? 'agency'
          : activeType === '2' || activeType === 'trading'
            ? 'trading'
            : activeType === '3' || activeType === 'store'
              ? 'store'
              : 'all'
      };

      if (activeDuration === '7') {
        if (activeStartDate) payload.from_date = activeStartDate;
        if (activeEndDate) payload.to_date = activeEndDate;
      }

      // Add integer ID filters when specific option is selected
      if (activeSupplier && activeSupplier !== 'ALL' && activeSupplier !== 'all') {
        const suppId = Number(activeSupplier);
        if (!isNaN(suppId)) payload.supplier_id = suppId;
      }

      if (activeCustomer && activeCustomer !== 'ALL' && activeCustomer !== 'all') {
        const custId = Number(activeCustomer);
        if (!isNaN(custId)) payload.customer_id = custId;
      }

      if (activeSalesPerson && activeSalesPerson !== 'ALL' && activeSalesPerson !== 'all') {
        const spId = Number(activeSalesPerson);
        if (!isNaN(spId)) payload.sales_person_id = spId;
      }

      return reportsService.getShipmentReport(payload);
    },
    enabled: hasApplied,
    retry: 1,
    staleTime: 1000 * 60 * 2,
  });

  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success("Filters applied successfully.");
  };

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const amount = direction === 'left' ? -350 : 350;
      tableContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  // Process data from API - Return empty array if response is empty (no static fallback)
  const reportRows: TrackerRow[] = useMemo(() => {
    const apiData = Array.isArray(reportResponse?.data)
      ? reportResponse.data
      : (Array.isArray(reportResponse) ? reportResponse : []);

    if (apiData.length > 0) {
      return apiData.map((item: ShipmentReportRow | any, idx: number) => ({
        id: String(idx + 1),
        sub_po: item.sub_po || 'YET TO REC',
        is_pending: item.sub_po === 'YET TO REC' || item.inv_no === 'N/A' || item.inv_no === '-' || !item.inv_no || String(item.doc_status || '').toLowerCase().includes('yet') || String(item.doc_status || '').toLowerCase().includes('pending'),
        ertex_etd: item.ertex_etd || '-',
        invoice_no: item.inv_no || item.invoice_no || '-',
        invoice_date: item.invoice_date || '-',
        etd_port: item.etd || item.etd_port || '-',
        eta_port: item.eta || item.eta_port || '-',
        transit_time: item.transit_time || '-',
        container_no: item.container_no || '-',
        liner: item.liner || '-',
        quantity: item.quantity || 0,
        value_eur: item.value || item.value_eur || 0,
        documents_status: item.doc_status || item.documents_status || 'YET TO REC',
        payment_date: item.payment_date || '-',
        payment_status: item.payment_status || 'PENDING',
        customer_name: item.customer_name || '-',
        supplier_name: item.supplier_name || '-',
        salesperson_name: item.sales_person || item.salesperson_name || '-',
        product_name: item.product_name || '-',
        business_type: item.business_type || 'TRADING',
        departure_port: item.departure_port || item.loading_port || item.port_of_loading || item.pol || (item.etd && item.etd !== '-' ? item.etd : undefined) || '-',
        destination_port: item.destination_port || item.port_of_discharge || item.pod || (item.eta && item.eta !== '-' ? item.eta : undefined) || '-'
      }));
    }

    return [];
  }, [reportResponse]);

  // Helper to render documents status badge dynamically with proper color coding
  const renderDocumentStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase().trim();
    if (s.includes('received') || s.includes('done') || s.includes('original') || s.includes('complete')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
          {status}
        </span>
      );
    }
    if (s.includes('yet') || s.includes('pending') || s.includes('draft') || s.includes('delay')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/40">
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/40">
        {status || '-'}
      </span>
    );
  };

  // Helper to render payment status badge dynamically with proper color coding
  const renderPaymentStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase().trim();
    if (s.includes('paid') || s.includes('received') || s.includes('settled') || s.includes('completed')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/40">
          {status}
        </span>
      );
    }
    if (s.includes('partial') || s.includes('progress')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border border-sky-300/40">
          {status}
        </span>
      );
    }
    if (s.includes('pending') || s.includes('unpaid') || s.includes('due') || s.includes('yet')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 border border-rose-300/40">
          {status}
        </span>
      );
    }
    return (
      <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300/40">
        {status || '-'}
      </span>
    );
  };

  const handleOpenSamplePendingModal = (row?: TrackerRow) => {
    const target = row || reportRows.find(r => r.is_pending) || null;
    setSelectedPendingOrder(target);
    setIsSampleModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-5 w-full pb-10 text-left">
      {/* 1. Header Section */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
          <Truck className="h-6 w-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
          Shipment &amp; Order Status Tracker
        </h1>
      </div>

      {/* 2. Standard ERP Filter Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-end gap-4 sm:gap-5">
          {/* TYPE */}
          <div className="space-y-1.5 w-full sm:w-[130px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">TYPE</Label>
            <Select value={typeFilter} onValueChange={(val) => setTypeFilter(val || '1')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="TRADING">{getTypeLabel(typeFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* SALES PERSON */}
          <div className="space-y-1.5 w-full sm:w-[170px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">SALES PERSON</Label>
            <Select value={salesPersonFilter} onValueChange={(val) => setSalesPersonFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getSalesPersonLabel(salesPersonFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[240px] max-w-[480px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {salesPersonsData.map((sp) => (
                  <SelectItem key={sp.value} value={sp.value} className="py-1.5 pr-8 pl-2.5 text-xs">{sp.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* CUSTOMER NAME */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">CUSTOMER NAME</Label>
            <Select value={customerFilter} onValueChange={(val) => setCustomerFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getCustomerLabel(customerFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[280px] max-w-[520px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {customersData.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="py-1.5 pr-8 pl-2.5 text-xs">{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* SUPPLIER NAME */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">SUPPLIER NAME</Label>
            <Select value={supplierFilter} onValueChange={(val) => setSupplierFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getSupplierLabel(supplierFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} className="w-max min-w-[280px] max-w-[520px] font-semibold text-xs max-h-[280px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {suppliersData.map((s) => (
                  <SelectItem key={s.value} value={s.value} className="py-1.5 pr-8 pl-2.5 text-xs">{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* DURATION */}
          <div className="space-y-1.5 w-full sm:w-[160px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">DURATION</Label>
            <Select value={durationFilter} onValueChange={(val) => setDurationFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full text-slate-700 dark:text-slate-200">
                <SelectValue placeholder="ALL">{getDurationLabel(durationFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-semibold text-xs">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                <SelectItem value="1">THIS MONTH</SelectItem>
                <SelectItem value="2">LAST MONTH</SelectItem>
                <SelectItem value="3">LAST 3 MONTHS</SelectItem>
                <SelectItem value="7">CUSTOM DATE</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Custom Date Inputs */}
          {durationFilter === '7' && (
            <>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Start Date</Label>
                <Input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="h-9.5 text-xs font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl"
                />
              </div>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">End Date</Label>
                <Input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="h-9.5 text-xs font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl"
                />
              </div>
            </>
          )}

          {/* APPLY FILTERS BUTTON */}
          <div className="pt-2 sm:pt-0">
            <Button
              onClick={handleApplyFilters}
              disabled={isLoading}
              className="h-9.5 px-5 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-xs gap-2"
              style={{ backgroundColor: primaryColor }}
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Filter className="w-3.5 h-3.5" />}
              APPLY FILTERS
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Main Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col">
        {/* Table Toolbar */}
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-wide uppercase">
              Shipment &amp; Order Status Matrix
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              ({reportRows.length} records)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => scrollTable('left')}
              title="Scroll Table Left"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={() => scrollTable('right')}
              title="Scroll Table Right"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable Table Area */}
        <div ref={tableContainerRef} className="overflow-x-auto reports-scrollbar">
          <table className="w-full text-left text-xs border-collapse min-w-[1250px]">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-3 min-w-[120px] text-center border-r border-slate-200 dark:border-slate-700">
                  SUB PO
                </th>
                <th className="py-3 px-3 min-w-[140px] text-center border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  SUB ETD
                </th>
                <th className="py-3 px-3 min-w-[140px] border-r border-slate-200 dark:border-slate-700">
                  Invv no
                </th>
                <th className="py-3 px-3 min-w-[110px] text-center border-r border-slate-200 dark:border-slate-700">
                  invoice date
                </th>
                <th className="py-3 px-3 min-w-[125px] text-center border-r border-slate-200 dark:border-slate-700">
                  ETD
                </th>
                <th className="py-3 px-3 min-w-[135px] text-center border-r border-slate-200 dark:border-slate-700">
                  ETA
                </th>
                <th className="py-3 px-3 min-w-[100px] text-center border-r border-slate-200 dark:border-slate-700">
                  Transit time(DAY)
                </th>
                <th className="py-3 px-3 min-w-[125px] border-r border-slate-200 dark:border-slate-700">
                  Container no.
                </th>
                <th className="py-3 px-3 min-w-[90px] text-center border-r border-slate-200 dark:border-slate-700">
                  LINER
                </th>
                <th className="py-3 px-3 min-w-[95px] text-right border-r border-slate-200 dark:border-slate-700">
                  Quantity
                </th>
                <th className="py-3 px-3 min-w-[115px] text-right border-r border-slate-200 dark:border-slate-700 font-black text-slate-900 dark:text-white">
                  Value
                </th>
                <th className="py-3 px-3 min-w-[125px] text-center border-r border-slate-200 dark:border-slate-700">
                  Documents Status
                </th>
                <th className="py-3 px-3 min-w-[110px] text-center border-r border-slate-200 dark:border-slate-700">
                  PAYMENT DATE
                </th>
                <th className="py-3 px-3 min-w-[130px] text-center border-r border-slate-200 dark:border-slate-700">
                  PAYMENT STATUS
                </th>
                <th className="py-3 px-3 min-w-[90px] text-center">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
              {!hasApplied ? (
                <tr>
                  <td colSpan={15} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Filter className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-1" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Select filters and click &quot;Apply&quot; to view report
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        Configure your search parameters above and press Apply Filters to generate data.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="border-b border-slate-100 dark:border-slate-800">
                    {Array.from({ length: 15 }).map((_, cIdx) => (
                      <td key={cIdx} className="px-3 py-3">
                        <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : reportRows.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        No shipment records found matching the selected filters.
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        Please adjust your filter options or date range and click Apply Filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                reportRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
                      <span className={cn(
                        "inline-block px-2.5 py-1 rounded text-xs border font-bold",
                        row.is_pending
                          ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300"
                          : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300"
                      )}>
                        {row.sub_po}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
                      {row.ertex_etd}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 dark:border-slate-700/60 font-mono text-[11px]">
                      {row.invoice_no !== '-' && row.invoice_no !== 'N/A' ? (
                        <span className="text-slate-900 dark:text-white font-bold">{row.invoice_no}</span>
                      ) : (
                        <span className="text-slate-400 italic">N/A</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
                      {row.invoice_date}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
                      {row.etd_port}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300">
                      {row.eta_port}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-slate-900 dark:text-white">
                      {row.transit_time}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200/80 dark:border-slate-700/60 font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {row.container_no}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold text-slate-800 dark:text-slate-200">
                      {row.liner}
                    </td>
                    <td className="py-2.5 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
                      {typeof row.quantity === 'number' ? row.quantity.toLocaleString('en-US') : row.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right border-r border-slate-200/80 dark:border-slate-700/60 font-black text-slate-900 dark:text-white">
                      &euro; {typeof row.value_eur === 'number' ? row.value_eur.toLocaleString('en-US', { minimumFractionDigits: 2 }) : row.value_eur}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-bold">
                      {renderDocumentStatusBadge(row.documents_status)}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 font-semibold">
                      {row.payment_date}
                    </td>
                    <td className="py-2.5 px-3 text-center border-r border-slate-200/80 dark:border-slate-700/60 font-extrabold">
                      {renderPaymentStatusBadge(row.payment_status)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenSamplePendingModal(row)}
                        className="h-7 px-2 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/50"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold">
            Showing <strong className="text-slate-900 dark:text-white">{reportRows.length}</strong> Entries
          </span>
        </div>
      </div>

      {/* PENDING ORDER DETAILS MODAL */}
      <Dialog open={isSampleModalOpen} onOpenChange={setIsSampleModalOpen}>
        <DialogContent className="max-w-2xl bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-left shadow-xl">
          <DialogHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  Pending Order Details ({selectedPendingOrder?.sub_po || '-'})
                </span>
                <p className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  Detailed status overview and shipping logistics for this pending order
                </p>
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-3 text-xs">
            {/* Metric Overview Cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-1">SUB ETD Date</span>
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">{selectedPendingOrder?.ertex_etd || '-'}</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-1">Quantity</span>
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {typeof selectedPendingOrder?.quantity === 'number'
                    ? selectedPendingOrder.quantity.toLocaleString('en-US')
                    : selectedPendingOrder?.quantity || 0} Pcs
                </span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 dark:text-slate-500 block mb-1">Estimated Value</span>
                <span className="font-extrabold text-sm text-indigo-600 dark:text-indigo-400">
                  &euro; {typeof selectedPendingOrder?.value_eur === 'number'
                    ? selectedPendingOrder.value_eur.toLocaleString('en-US', { minimumFractionDigits: 2 })
                    : selectedPendingOrder?.value_eur || '0.00'}
                </span>
              </div>
            </div>

            {/* Order Details Card */}
            <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-3">
              <h4 className="font-extrabold text-slate-900 dark:text-white text-xs uppercase tracking-wider">Order Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-600 dark:text-slate-300">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Supplier</span>
                  <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                    {cleanName(selectedPendingOrder?.supplier_name)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Customer</span>
                  <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                    {cleanName(selectedPendingOrder?.customer_name)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Sales Person</span>
                  <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                    {selectedPendingOrder?.salesperson_name || '-'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Product</span>
                  <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                    {selectedPendingOrder?.product_name || '-'}
                  </strong>
                </div>
                {selectedPendingOrder?.departure_port && selectedPendingOrder.departure_port !== '-' && selectedPendingOrder.departure_port !== 'N/A' && (
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Loading Port</span>
                    <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                      {selectedPendingOrder.departure_port}
                    </strong>
                  </div>
                )}
                {selectedPendingOrder?.destination_port && selectedPendingOrder.destination_port !== '-' && selectedPendingOrder.destination_port !== 'N/A' && (
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-slate-500 block">Destination Port</span>
                    <strong className="text-slate-900 dark:text-white text-xs font-semibold">
                      {selectedPendingOrder.destination_port}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <Button
              onClick={() => setIsSampleModalOpen(false)}
              size="sm"
              className="text-white text-xs font-semibold px-5 rounded-xl"
              style={{ backgroundColor: primaryColor }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
