import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  FileText,
  Filter,
  TrendingUp,
  Layers,
  CalendarRange,
  Coins,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Bookmark,
  Home,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion } from 'motion/react';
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
  const value = typeof num === 'string' ? parseFloat(num.replace(/\./g, '').replace(/,/g, '.')) : num;
  if (isNaN(value)) return '0.00';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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

export default function PendingSchedulePage() {
  const { primaryColor } = useStore();
  
  const tableContainerRef = React.useRef<HTMLDivElement>(null);

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const scrollAmount = direction === 'left' ? -350 : 350;
      tableContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Filters state (Defaulting to '1' for AGENCY)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  
  // Applied filters state (Defaulting type to '1')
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
  const [hasApplied, setHasApplied] = useState(false);

  // Expanded tree states (closed by default)
  const [expandedCustomers, setExpandedCustomers] = useState<string[]>([]);
  const [expandedSuppliers, setExpandedSuppliers] = useState<string[]>([]);

  const toggleCustomer = (name: string) => {
    setExpandedCustomers(prev => 
      prev.includes(name) ? prev.filter(c => c !== name) : [...prev, name]
    );
  };

  const toggleSupplier = (suppName: string) => {
    setExpandedSuppliers(prev => 
      prev.includes(suppName) ? prev.filter(s => s !== suppName) : [...prev, suppName]
    );
  };

  // Report query — enabled only after user clicks Apply
  const { data: reportQueryData, isLoading, isError, error } = useQuery({
    queryKey: ['pending-schedule-details', activeType, activeCustomer, activeSupplier, activeProduct, activeDuration, activeStartDate, activeEndDate],
    queryFn: async () => {
      const rawParams: Record<string, any> = {};

      if (activeType !== 'ALL' && activeType !== '') rawParams.order_type = Number(activeType);
      if (activeCustomer !== 'ALL' && activeCustomer !== '') rawParams.customer_id = Number(activeCustomer);
      if (activeSupplier !== 'ALL' && activeSupplier !== '') rawParams.supplier_id = Number(activeSupplier);
      if (activeProduct !== 'ALL' && activeProduct !== '') rawParams.product_id = Number(activeProduct);

      if (activeDuration && activeDuration !== 'ALL' && activeDuration !== 'all') {
        rawParams.duration = activeDuration;
      }
      if (activeDuration === 'custom date') {
        if (activeStartDate) rawParams.from_date = activeStartDate;
        if (activeEndDate) rawParams.to_date = activeEndDate;
      }

      return reportsService.getPendingScheduleReport(rawParams);
    },
    enabled: hasApplied,
    placeholderData: (previousData) => previousData,
  });

  const rawReportList = React.useMemo(() => {
    if (Array.isArray(reportQueryData)) return reportQueryData;
    if (Array.isArray(reportQueryData?.data)) return reportQueryData.data;
    if (Array.isArray(reportQueryData?.results)) return reportQueryData.results;
    if (Array.isArray(reportQueryData?.report_data)) return reportQueryData.report_data;
    return [];
  }, [reportQueryData]);

  // Transformed data matching level structure
  const transformedCustomers = React.useMemo(() => {
    if (!Array.isArray(rawReportList)) return [];

    return rawReportList.map((cust: any) => {
      // FIX: [] is truthy in JS so we must check .length, not just presence
      // API returns 'suppliers' (Agency) or 'orders' (Trading/Store) — pick whichever has data
      const suppliersArr = Array.isArray(cust.suppliers) ? cust.suppliers : [];
      const ordersArr = Array.isArray(cust.orders) ? cust.orders : [];
      const rawGroups = suppliersArr.length > 0 ? suppliersArr : ordersArr;

      const groups = rawGroups.map((g: any) => {
        const name = g.SupplierName || g.OrderCode || 'Unknown';
        const products = (g.products || []).map((prod: any) => ({
          ...prod,
          customerPoNo: prod.customerPoNo || '',
          scNo: prod.scNo || '',
          scDate: prod.scDate || '',
          product: prod.productName || prod.product || '',
          qty: typeof prod.openQuantity === 'number' ? prod.openQuantity : parseFloat(String(prod.openQuantity || prod.qty || '0')),
          orderQty: typeof prod.orderQty === 'number' ? prod.orderQty : parseFloat(String(prod.orderQty || '0')),
          openQtyAmount: typeof prod.openQtyAmount === 'number' ? prod.openQtyAmount : parseFloat(String(prod.openQtyAmount || '0')),
          uom: prod.uom || '',
          unitPrice: typeof prod.price === 'number' ? prod.price : parseFloat(String(prod.price || prod.unitPrice || '0')),
          orderQtyAmount: typeof prod.orderQtyAmount === 'number' ? prod.orderQtyAmount : parseFloat(String(prod.orderQtyAmount || '0')),
          orderId: prod.orderId || '',
          orderDate: prod.orderDate || '',
          customerPoDate: prod.customerPoDate || '',
        }));
        return { name, products };
      });

      return {
        ...cust,
        open_qty_amount: cust.open_qty_amount || cust.open_quantity || 0,
        order_qty_amount: cust.order_qty_amount || cust.order_qty || 0,
        groups
      };
    });
  }, [rawReportList]);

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

    if (Array.isArray(transformedCustomers)) {
      transformedCustomers.forEach((cust: any) => {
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
  }, [customersRes, transformedCustomers]);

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

    if (Array.isArray(transformedCustomers)) {
      transformedCustomers.forEach((cust: any) => {
        if (Array.isArray(cust.groups)) {
          cust.groups.forEach((group: any) => {
            if (group.name) {
              const sName = String(group.name).trim();
              const sId = String(group.Supplier_id || group.supplier_id || sName).trim();
              if (sName && !itemsMap.has(sId)) {
                itemsMap.set(sId, sName.toUpperCase());
              }
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [suppliersRes, transformedCustomers]);

  // Products Query
  const { data: productsRes } = useQuery({
    queryKey: ['dropdowns', 'products'],
    queryFn: () => dropdownService.getProducts(),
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

    if (Array.isArray(transformedCustomers)) {
      transformedCustomers.forEach((cust: any) => {
        if (Array.isArray(cust.groups)) {
          cust.groups.forEach((group: any) => {
            if (Array.isArray(group.products)) {
              group.products.forEach((prod: any) => {
                const prodName = String(prod.product || prod.productName || '').trim();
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
  }, [productsRes, transformedCustomers]);

  // Remove auto-expand effect so nodes stay closed by default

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

  // Perform filtration based on applied filters
  const filteredCustomers = transformedCustomers;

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
    let totalSchedules = 0;
    let totalOpenQtyAmount = 0;
    const uniqueCustomers = new Set<string>();
    const uniqueSuppliers = new Set<string>();

    filteredCustomers.forEach((cust: any) => {
      if (cust.Customer) {
        uniqueCustomers.add(cust.Customer);
      }
      if (Array.isArray(cust.groups)) {
        cust.groups.forEach((group: any) => {
          if (group.name) {
            uniqueSuppliers.add(group.name);
          }
          if (Array.isArray(group.products)) {
            group.products.forEach((prod: any) => {
              totalSchedules++;
              totalQty += prod.qty || 0;
              totalOpenQtyAmount += prod.openQtyAmount || 0;
            });
          }
        });
      }
    });

    return {
      totalQty,
      totalSchedules,
      totalOpenQtyAmount,
      uniqueCustomers: uniqueCustomers.size,
      uniqueSuppliers: uniqueSuppliers.size
    };
  };

  const metrics = computeMetrics();

  // Sorting columns dual-indicator
  const SortIcon = () => (
    <span className="inline-flex flex-col ml-1.5 align-middle select-none opacity-60">
      <ChevronUp className="h-2.5 w-2.5 -mb-0.5 text-slate-400 dark:text-slate-655 hover:text-slate-655 transition-colors" />
      <ChevronDown className="h-2.5 w-2.5 text-slate-400 dark:text-slate-655 hover:text-slate-655 transition-colors" />
    </span>
  );

  const renderTableContent = () => {
    if (!hasApplied) {
      return (
        <tr>
          <td colSpan={15} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold">
            Select filters and click "Apply" to view report.
          </td>
        </tr>
      );
    }

    if (isLoading) {
      return (
        <>
          {Array.from({ length: 6 }).map((_, rIdx) => (
            <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
              {Array.from({ length: 15 }).map((_, cIdx) => (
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
          <td colSpan={15} className="px-4 py-16 text-center text-xs text-rose-500 font-semibold">
            <p>Error loading report: {(error as any)?.message || 'Something went wrong'}</p>
          </td>
        </tr>
      );
    }

    if (filteredCustomers.length === 0) {
      return (
        <tr>
          <td colSpan={15} className="px-4 py-16 text-center font-medium text-slate-400 dark:text-slate-600 text-xs">
            No pending schedule records found matching the active filters.
          </td>
        </tr>
      );
    }

    return filteredCustomers.map((cust: any) => {
      const isCustExpanded = expandedCustomers.includes(cust.Customer);

      return (
        <React.Fragment key={cust.Customer}>
          {/* LEVEL 0: Customer Row */}
          <tr 
            onClick={() => toggleCustomer(cust.Customer)}
            className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/25 transition-colors font-bold text-slate-900 dark:text-white text-left cursor-pointer select-none"
          >
            <td className="px-4 py-3 text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-500 dark:text-slate-400">
                  {isCustExpanded ? '▼' : '►'}
                </span>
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
            <td className="px-4 py-3 text-right font-extrabold text-slate-900 dark:text-white font-mono">
              {formatNumber(cust.open_qty_amount)}
            </td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3 text-right font-extrabold text-slate-900 dark:text-white font-mono">
              {formatNumber(cust.order_qty_amount)}
            </td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
          </tr>

          {/* LEVEL 1: Suppliers (groups) under Customer */}
          {isCustExpanded && Array.isArray(cust.groups) && cust.groups.map((group: any) => {
            const isSuppExpanded = expandedSuppliers.includes(group.name);

            return (
              <React.Fragment key={group.name}>
                <tr 
                  onClick={() => toggleSupplier(group.name)}
                  className="border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/15 dark:bg-slate-900/10 hover:bg-slate-50/30 dark:hover:bg-slate-800/15 transition-colors text-slate-700 dark:text-slate-300 text-left font-bold cursor-pointer select-none"
                >
                  <td className="px-4 py-2.5"></td>
                  <td className="px-4 py-2.5 text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-400 dark:text-slate-550">
                        {isSuppExpanded ? '▼' : '►'}
                      </span>
                      <span>{group.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5" colSpan={13}></td>
                </tr>

                {/* LEVEL 2: Products under Supplier */}
                {isSuppExpanded && Array.isArray(group.products) && group.products.map((prod: any, idx: number) => (
                  <tr 
                    key={idx} 
                    className="border-b border-slate-100/60 dark:border-slate-850/50 hover:bg-slate-50/20 dark:hover:bg-slate-900/10 transition-colors text-slate-555 dark:text-slate-450 text-left font-medium"
                  >
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2"></td>
                    <td className="px-4 py-2 font-mono">{prod.customerPoNo}</td>
                    <td className="px-4 py-2 font-mono text-slate-655 dark:text-slate-355">{prod.scNo}</td>
                    <td className="px-4 py-2 font-mono">{formatDisplayDate(prod.scDate)}</td>
                    <td className="px-4 py-2 font-semibold text-slate-650 dark:text-slate-300">{prod.product || prod.productName}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatNumber(prod.qty)}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatNumber(prod.orderQty)}</td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-slate-700 dark:text-slate-300">
                      {formatNumber(prod.openQtyAmount)}
                    </td>
                    <td className="px-4 py-2 font-mono">{prod.uom}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatNumber(prod.unitPrice)}</td>
                    <td className="px-4 py-2 text-right font-mono font-bold text-slate-700 dark:text-slate-300">
                      {formatNumber(prod.orderQtyAmount)}
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-500">{prod.orderId}</td>
                    <td className="px-4 py-2 font-mono text-slate-500">{formatDisplayDate(prod.orderDate)}</td>
                    <td className="px-4 py-2 font-mono text-slate-500">{formatDisplayDate(prod.customerPoDate)}</td>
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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Pending Order Schedule</span>
      </div>

      {/* 2. Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm mb-6 text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Pending Schedule For The Order Details Report
            </h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {!hasApplied ? 'Select filters and click "Apply"' : `${filteredCustomers.length} CUSTOMERS (${metrics.totalSchedules} PENDING SCHEDULES FOUND)`}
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
            <Select value={typeFilter} onValueChange={(val) => setTypeFilter(val || '1')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="TRADING">{getTypeLabel(typeFilter)}</SelectValue>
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

          {/* Action Button */}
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
              <span>{formatNumber(metrics.totalOpenQtyAmount)}</span>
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
            Pending Order Schedule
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
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1500 }}>
            <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-2xs">
              <tr className="border-b border-slate-200 dark:border-slate-700 select-none">
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Customer</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Supplier</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Customer PO Number</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">Sc No</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">Sc Date</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[160px]">Product Name</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">Open Quantity</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">Order Qty</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Open Qty Amount</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[80px]">UOM</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[100px]">Unit Price</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Order Qty Amount</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">Order ID</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">Order Date</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">Customer PO Date</th>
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
