import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';

import { 
  Search, 
  Download, 
  Printer, 
  Calendar,
  FileText,
  Filter,
  CheckCircle2,
  TrendingUp,
  Layers,
  CalendarRange,
  Coins,
  Info,
  Settings,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Bookmark,
  Home,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { reportsService } from '@/services/reportsService';
import { dropdownService } from '@/services/dropdownService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const formatNumber = (num?: number | string) => {
  if (num === undefined || num === null) return '0.00';
  const value = typeof num === 'string' ? parseFloat(num) : num;
  if (isNaN(value)) return '0.00';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const formatDate = (date: Date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDisplayDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return dateStr;
  }
};

export default function AllScheduleDetailsPage() {
  const { primaryColor } = useStore();
  
  const [displayCurrency, setDisplayCurrency] = useState<'INR' | 'EUR'>('INR');
  const tableContainerRef = React.useRef<HTMLDivElement>(null);

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const scrollAmount = direction === 'left' ? -350 : 350;
      tableContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Filters state (Default Type set to '1' for AGENCY)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  
  // Applied filters state (Default Type is AGENCY '1')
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
  const [activeCustomer, setActiveCustomer] = useState('ALL');
  const [activeSupplier, setActiveSupplier] = useState('ALL');
  const [activeProduct, setActiveProduct] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');

  // Track if user clicked Apply Filters to initiate API fetch
  const [hasApplied, setHasApplied] = useState(false);

  // Expanded tree states (Default empty / closed)
  const [expandedCustomers, setExpandedCustomers] = useState<string[]>([]);
  const [expandedSchedules, setExpandedSchedules] = useState<string[]>([]);

  const toggleCustomer = (name: string) => {
    setExpandedCustomers(prev => 
      prev.includes(name) ? prev.filter(c => c !== name) : [...prev, name]
    );
  };

  const toggleSchedule = (schedNo: string) => {
    setExpandedSchedules(prev => 
      prev.includes(schedNo) ? prev.filter(s => s !== schedNo) : [...prev, schedNo]
    );
  };

  // Report query - only enabled after user clicks Apply Filters
  const { data: reportQueryData, isLoading, isError, error } = useQuery({
    queryKey: ['all-schedule-details', activeType, activeCustomer, activeSupplier, activeProduct, activeDuration, activeStartDate, activeEndDate],
    queryFn: async () => {
      const order_type = activeType !== 'ALL' ? Number(activeType) : '';
      const customer_id = activeCustomer !== 'ALL' ? Number(activeCustomer) : '';
      const supplier_id = activeSupplier !== 'ALL' ? Number(activeSupplier) : '';
      const product_id = activeProduct !== 'ALL' ? Number(activeProduct) : '';

      let from_date = '';
      let to_date = '';
      const duration = activeDuration;

      if (duration === 'custom date') {
        from_date = activeStartDate || '';
        to_date = activeEndDate || '';
      }

      return reportsService.getAllScheduleDetailsReport({
        order_type,
        customer_id,
        supplier_id,
        product_id,
        from_date,
        to_date,
        duration,
      });
    },
    enabled: hasApplied,
    placeholderData: (previousData) => previousData,
  });

  const reportData = React.useMemo(() => {
    return reportQueryData?.data || [];
  }, [reportQueryData]);

  // Customers Query
  const { data: customersRes } = useQuery({
    queryKey: ['dropdowns', 'customers'],
    queryFn: dropdownService.getCustomers,
    staleTime: 1000 * 60 * 5,
  });

  const customersData = React.useMemo(() => {
    const rawData = Array.isArray(customersRes) ? customersRes : (customersRes?.data || customersRes?.results || []);
    const itemsMap = new Map<string, string>();

    if (Array.isArray(rawData) && rawData.length > 0) {
      rawData.forEach((item: any) => {
        const val = String(item.id !== undefined ? item.id : (item.value || item.company_id || ''));
        const label = String(item.com_name || item.com_displayname || item.company_name || item.name || item.label || val).trim();
        if (val && label && val !== 'undefined') {
          itemsMap.set(val, label.toUpperCase());
        }
      });
    }

    if (Array.isArray(reportData)) {
      reportData.forEach((cust: any) => {
        if (cust.Customer) {
          const cName = String(cust.Customer).trim();
          const cId = String(cust.Customer_id || cust.customer_id || cName).trim();
          if (cName && !itemsMap.has(cId)) {
            itemsMap.set(cId, cName.toUpperCase());
          }
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [customersRes, reportData]);

  // Suppliers Query
  const { data: suppliersRes } = useQuery({
    queryKey: ['dropdowns', 'suppliers'],
    queryFn: dropdownService.getSuppliers,
    staleTime: 1000 * 60 * 5,
  });

  const suppliersData = React.useMemo(() => {
    const rawData = Array.isArray(suppliersRes) ? suppliersRes : (suppliersRes?.data || suppliersRes?.results || []);
    const itemsMap = new Map<string, string>();

    if (Array.isArray(rawData) && rawData.length > 0) {
      rawData.forEach((item: any) => {
        const val = String(item.id !== undefined ? item.id : (item.value || item.company_id || ''));
        const label = String(item.com_name || item.com_displayname || item.company_name || item.name || item.label || val).trim();
        if (val && label && val !== 'undefined') {
          itemsMap.set(val, label.toUpperCase());
        }
      });
    }

    if (Array.isArray(reportData)) {
      reportData.forEach((cust: any) => {
        if (Array.isArray(cust.schedules)) {
          cust.schedules.forEach((sched: any) => {
            if (sched.Supplier) {
              const sName = String(sched.Supplier).trim();
              const sId = String(sched.Supplier_id || sched.supplier_id || sName).trim();
              if (sName && !itemsMap.has(sId)) {
                itemsMap.set(sId, sName.toUpperCase());
              }
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [suppliersRes, reportData]);

  // Products Query
  const { data: productsRes } = useQuery({
    queryKey: ['dropdowns', 'products'],
    queryFn: dropdownService.getProducts,
    staleTime: 1000 * 60 * 5,
  });

  const productsData = React.useMemo(() => {
    const rawData = Array.isArray(productsRes) ? productsRes : (productsRes?.data || productsRes?.results || []);
    const itemsMap = new Map<string, string>();

    if (Array.isArray(rawData) && rawData.length > 0) {
      rawData.forEach((item: any) => {
        const val = String(item.id !== undefined ? item.id : (item.value || item.p_id || ''));
        const label = String(item.p_name || item.p_shortname || item.p_code || item.name || item.product_name || item.label || val).trim();
        if (val && label && val !== 'undefined') {
          itemsMap.set(val, label.toUpperCase());
        }
      });
    }

    if (Array.isArray(reportData)) {
      reportData.forEach((cust: any) => {
        if (Array.isArray(cust.schedules)) {
          cust.schedules.forEach((sched: any) => {
            if (Array.isArray(sched.products)) {
              sched.products.forEach((prod: any) => {
                const prodName = String(prod.Product || prod.product_name || '').trim();
                const prodId = String(prod.product_id || prod.Product_id || prodName).trim();
                if (prodName && !itemsMap.has(prodId)) {
                  itemsMap.set(prodId, prodName.toUpperCase());
                }
              });
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [productsRes, reportData]);

  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveProduct(productFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied successfully');
  };

  const filteredCustomers = React.useMemo(() => {
    if (!Array.isArray(reportData)) return [];
    return reportData;
  }, [reportData]);

  // Label resolvers for dropdown display (showing names instead of IDs)
  const getTypeLabel = (val: string) => {
    if (val === '1') return 'AGENCY';
    if (val === '2') return 'TRADING';
    if (val === '3') return 'STORE';
    return 'ALL';
  };

  const getCustomerLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = customersData.find(c => c.value === val);
    return found ? found.label : val;
  };

  const getSupplierLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = suppliersData.find(s => s.value === val);
    return found ? found.label : val;
  };

  const getProductLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = productsData.find(p => p.value === val);
    return found ? found.label : val;
  };

  const getDurationLabel = (val: string) => {
    return (val || 'ALL').toUpperCase();
  };

  // Calculate Metrics Panel
  const computeMetrics = () => {
    let totalQty = 0;
    let totalAmount = 0;
    let totalSchedules = 0;
    const uniqueCustomers = new Set<string>();
    const uniqueSuppliers = new Set<string>();

    filteredCustomers.forEach((cust: any) => {
      if (cust.Customer) {
        uniqueCustomers.add(cust.Customer);
      }
      if (Array.isArray(cust.schedules)) {
        cust.schedules.forEach((sched: any) => {
          totalSchedules++;
          if (sched.Supplier) {
            uniqueSuppliers.add(sched.Supplier);
          }
          const qty = typeof sched.scheduleQty === 'number' ? sched.scheduleQty : parseFloat(sched.scheduleQty || '0');
          const amt = typeof sched.scheduleQtyAmount === 'number' ? sched.scheduleQtyAmount : parseFloat(sched.scheduleQtyAmount || '0');
          totalQty += isNaN(qty) ? 0 : qty;
          totalAmount += isNaN(amt) ? 0 : amt;
        });
      }
    });

    return {
      totalQty,
      totalAmount,
      totalSchedules,
      uniqueCustomers: uniqueCustomers.size,
      uniqueSuppliers: uniqueSuppliers.size
    };
  };

  const metrics = computeMetrics();

  const renderTableContent = () => {
    if (!hasApplied) {
      return (
        <tr>
          <td colSpan={10} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold space-y-1">
            <Filter className="h-10 w-10 text-slate-200 dark:text-slate-800 mx-auto mb-2" />
            <p>Select filters and click "Apply Filters" to view report</p>
          </td>
        </tr>
      );
    }

    if (isLoading) {
      return (
        <>
          {Array.from({ length: 6 }).map((_, rIdx) => (
            <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
              {Array.from({ length: 10 }).map((_, cIdx) => (
                <td key={cIdx} className="px-4 py-3.5">
                  <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                </td>
              ))}
            </tr>
          ))}
        </>
      );
    }


    if (isError) {
      return (
        <tr>
          <td colSpan={10} className="px-4 py-16 text-center text-xs text-rose-500 font-semibold">
            <p>Error loading report: {(error as any)?.message || 'Something went wrong'}</p>
          </td>
        </tr>
      );
    }

    if (filteredCustomers.length === 0) {
      return (
        <tr>
          <td colSpan={10} className="px-4 py-16 text-center font-medium text-slate-400 dark:text-slate-600 text-xs">
            No schedule records found matching the active filters.
          </td>
        </tr>
      );
    }

    return filteredCustomers.map((cust: any) => {
      const isCustExpanded = expandedCustomers.includes(cust.Customer);

      return (
        <React.Fragment key={cust.Customer}>
          {/* LEVEL 0: Customer Row */}
          <tr className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/25 transition-colors font-bold text-slate-900 dark:text-white text-left">
            <td className="px-4 py-3 text-left">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => toggleCustomer(cust.Customer)}
                  className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded select-none cursor-pointer"
                >
                  {isCustExpanded ? '▼' : '►'}
                </button>
                <span>{cust.Customer}</span>
              </div>
            </td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3 text-right font-extrabold text-slate-900 dark:text-white font-mono">
              {displayCurrency === 'EUR' ? '€' : '₹'} {formatNumber(cust.scheduleQtyAmount)}
            </td>
          </tr>

          {/* LEVEL 1: Schedules under Customer */}
          {isCustExpanded && Array.isArray(cust.schedules) && cust.schedules.map((sched: any) => {
            const isSchedExpanded = expandedSchedules.includes(sched.ScheduleNoScheduleQtySCDate);

            return (
              <React.Fragment key={sched.ScheduleNoScheduleQtySCDate}>
                <tr className="border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/15 dark:bg-slate-900/10 hover:bg-slate-50/30 dark:hover:bg-slate-800/15 transition-colors text-slate-700 dark:text-slate-300 text-left">
                  <td className="px-4 py-2.5 text-left pl-8">
                    <button
                      onClick={() => toggleSchedule(sched.ScheduleNoScheduleQtySCDate)}
                      className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-400 dark:text-slate-550 hover:bg-slate-200 dark:hover:bg-slate-800 rounded select-none cursor-pointer"
                    >
                      {isSchedExpanded ? '▼' : '►'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-left font-mono font-semibold text-slate-655 dark:text-slate-355">
                    {sched.ScheduleNoScheduleQtySCDate}
                  </td>
                  <td className="px-4 py-2.5 text-left font-semibold text-slate-500 dark:text-slate-450">
                    {sched.Supplier}
                  </td>
                  <td className="px-4 py-2.5 text-left font-mono font-medium text-slate-500 dark:text-slate-400">
                    {sched.CustomerPO}
                  </td>
                  <td className="px-4 py-2.5 text-left font-mono font-medium text-slate-500 dark:text-slate-400">
                    {sched.orderId || '-'}
                  </td>
                  <td className="px-4 py-2.5 text-left font-mono font-medium text-slate-500 dark:text-slate-400">
                    {sched.ScNo}
                  </td>
                  <td className="px-4 py-2.5"></td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-600 dark:text-slate-400">
                    {formatNumber(sched.scheduleQty)}
                  </td>
                  <td className="px-4 py-2.5 text-left font-mono font-medium text-slate-550 dark:text-slate-405">
                    {formatDisplayDate(sched.products?.[0]?.ScheduleDate)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-700 dark:text-slate-300 font-mono">
                    {displayCurrency === 'EUR' ? '€' : '₹'} {formatNumber(sched.scheduleQtyAmount)}
                  </td>
                </tr>

                {/* LEVEL 2: Products under Schedule */}
                {isSchedExpanded && Array.isArray(sched.products) && sched.products.map((prod: any, idx: number) => (
                  <tr 
                    key={idx} 
                    className="border-b border-slate-100/60 dark:border-slate-855/50 hover:bg-slate-50/20 dark:hover:bg-slate-900/10 transition-colors text-slate-555 dark:text-slate-455 text-left"
                  >
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2 text-left font-medium text-slate-550 dark:text-slate-355">
                      {prod.Product}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">
                      {formatNumber(prod.ScheduleQty)}
                    </td>
                    <td className="px-4 py-2 text-left font-mono">
                      {formatDisplayDate(prod.ScheduleDate)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-medium">
                      {displayCurrency === 'EUR' ? '€' : '₹'} {formatNumber(prod.ScheduleQtyAmount)}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            );
          })}
        </React.Fragment>
      );
    });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-slate-800 dark:text-slate-100"
    >
      {/* 1. Breadcrumbs Header (Outside Card) */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-2 select-none text-left">
        <Home className="h-3.5 w-3.5 text-slate-400" />
        <span className="hover:underline cursor-pointer">Indra</span>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="hover:underline cursor-pointer">Reports</span>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="text-slate-900 dark:text-slate-200 font-semibold">All Schedule Details</span>
      </div>

      {/* 2. Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm mb-6 text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> All Schedule Details Report
            </h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {filteredCustomers.length} CUSTOMERS ({metrics.totalSchedules} SCHEDULES FOUND)
            </div>
          </div>
        </div>
      </div>

      {/* 3. Dynamic Advanced Filters Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm text-left animate-in fade-in-50 duration-200">
        <div className="flex flex-wrap items-end gap-4 sm:gap-5">
          
          {/* Type Filter */}
          <div className="space-y-1.5 w-full sm:w-[130px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Type</Label>
            <Select value={typeFilter} onValueChange={(val) => setTypeFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getTypeLabel(typeFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {canTrading && <SelectItem value="2">TRADING</SelectItem>}
                {canStore && <SelectItem value="3">STORE</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Customer Filter */}
          <div className="space-y-1.5 w-full sm:w-[200px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Customer Name</Label>
            <Select value={customerFilter} onValueChange={(val) => setCustomerFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getCustomerLabel(customerFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase max-h-[300px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {customersData.map((cust) => (
                  <SelectItem key={cust.value} value={cust.value}>
                    {cust.label?.toUpperCase() || ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Supplier Filter */}
          <div className="space-y-1.5 w-full sm:w-[200px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Supplier Name</Label>
            <Select value={supplierFilter} onValueChange={(val) => setSupplierFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getSupplierLabel(supplierFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase max-h-[300px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {suppliersData.map((supp) => (
                  <SelectItem key={supp.value} value={supp.value}>
                    {supp.label?.toUpperCase() || ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Product Filter */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Product</Label>
            <Select value={productFilter} onValueChange={(val) => setProductFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getProductLabel(productFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase max-h-[300px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {productsData.map((prod) => (
                  <SelectItem key={prod.value} value={prod.value}>
                    {prod.label?.toUpperCase() || ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Duration Filter */}
          <div className="space-y-1.5 w-full sm:w-[130px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Duration</Label>
            <Select value={durationFilter} onValueChange={(val) => setDurationFilter(val || 'all')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getDurationLabel(durationFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase max-h-[300px] overflow-y-auto">
                <SelectItem value="all">ALL</SelectItem>
                <SelectItem value="this month">THIS MONTH</SelectItem>
                <SelectItem value="last month">LAST MONTH</SelectItem>
                <SelectItem value="last 3 months">LAST 3 MONTHS</SelectItem>
                <SelectItem value="last 6 months">LAST 6 MONTHS</SelectItem>
                <SelectItem value="last 9 months">LAST 9 MONTHS</SelectItem>
                <SelectItem value="last 1 year">LAST 1 YEAR</SelectItem>
                <SelectItem value="custom date">CUSTOM DATE</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Custom Date Filters */}
          {durationFilter === 'custom date' && (
            <>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Start Date</Label>
                <Input
                  type="date"
                  className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 w-full sm:w-[140px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">End Date</Label>
                <Input
                  type="date"
                  className="h-9.5 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-200"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                />
              </div>
            </>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 mt-2">
            <Button
              onClick={handleApplyFilters}
              style={{ backgroundColor: primaryColor }}
              className="h-9.5 px-4 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs border-0 active:scale-98 transition-all hover:opacity-90 shrink-0"
            >
              <Filter className="h-3.5 w-3.5" /> Apply
            </Button>
          </div>


        </div>
      </div>

      {/* 4. Metric Cards Panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        {/* Card 1: Total Value */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1.5 z-10">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Total Value</span>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight flex items-baseline gap-1">
              <span>{formatNumber(metrics.totalAmount)}</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase">{displayCurrency}</span>
            </div>
          </div>
          <div className="h-11 w-11 rounded-full flex items-center justify-center bg-purple-50 dark:bg-purple-955/50 text-purple-650 dark:text-purple-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Card 2: Total Qty */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1.5 z-10">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Total Qty</span>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight flex items-baseline gap-1">
              <span>{formatNumber(metrics.totalQty)}</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase">MT</span>
            </div>
          </div>
          <div className="h-11 w-11 rounded-full flex items-center justify-center bg-indigo-50 dark:bg-indigo-955/50 text-indigo-650 dark:text-indigo-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Layers className="h-5 w-5" />
          </div>
        </div>

        {/* Card 3: Total Schedules */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1.5 z-10">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase tracking-widest block select-none">Total Schedules</span>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.totalSchedules}</div>
          </div>
          <div className="h-11 w-11 rounded-full flex items-center justify-center bg-emerald-50 dark:bg-emerald-955/50 text-emerald-655 dark:text-emerald-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Bookmark className="h-5 w-5" />
          </div>
        </div>

        {/* Card 4: Customers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1.5 z-10">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Customers</span>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.uniqueCustomers}</div>
          </div>
          <div className="h-11 w-11 rounded-full flex items-center justify-center bg-sky-50 dark:bg-sky-955/50 text-sky-655 dark:text-sky-450 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <CalendarRange className="h-5 w-5" />
          </div>
        </div>

        {/* Card 5: Suppliers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1.5 z-10">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Suppliers</span>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.uniqueSuppliers}</div>
          </div>
          <div className="h-11 w-11 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-955/50 text-amber-650 dark:text-amber-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Coins className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* 5. Tree Table Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            All Schedule Details
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => scrollTable('left')}
              className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
              title="Scroll left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => scrollTable('right')}
              className="h-7 w-7 flex items-center justify-center rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:border-slate-400 transition-all cursor-pointer shadow-xs"
              title="Scroll right"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div 
          ref={tableContainerRef}
          className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[400px] w-full scrollbar-thin"
        >
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1400 }}>
            <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-2xs">
              <tr className="border-b border-slate-200 dark:border-slate-700 select-none">
                <th className="px-4 py-3.5 text-left w-[16%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Customer</th>
                <th className="px-4 py-3.5 text-left w-[18%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">ScheduleNo</th>
                <th className="px-4 py-3.5 text-left w-[12%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Supplier</th>
                <th className="px-4 py-3.5 text-left w-[10%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Customer PO</th>
                <th className="px-4 py-3.5 text-left w-[8%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Order ID</th>
                <th className="px-4 py-3.5 text-left w-[8%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Sc No</th>
                <th className="px-4 py-3.5 text-left w-[10%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Product</th>
                <th className="px-4 py-3.5 text-right w-[8%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Schedule Qty</th>
                <th className="px-4 py-3.5 text-left w-[8%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap">Schedule Date</th>
                <th className="px-4 py-3.5 text-right w-[10%] text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap font-mono">Schedule Qty Amount ({displayCurrency})</th>
              </tr>
            </thead>
            <tbody>
              {renderTableContent()}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
