import React, { useState, useRef, useMemo } from 'react';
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
  Home,
  UserCheck,
  Package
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
import { reportsService, PendingShipmentDetailsParams } from '@/services/reportsService';
import { dropdownService } from '@/services/dropdownService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const formatNumber = (num?: number | string | null): string => {
  if (num === null || num === undefined || num === '') return '0.00';
  const parsed = typeof num === 'number' ? num : parseFloat(String(num));
  if (isNaN(parsed)) return '0.00';
  return parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDisplayDate = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
};

export default function PendingShipmentDetailsPage() {
  const { primaryColor } = useStore();

  // Scroll helpers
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
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('ALL');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  
  // Applied filters state (Default Type set to '1')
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
  const [activeProduct, setActiveProduct] = useState('ALL');
  const [activeDuration, setActiveDuration] = useState('ALL');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [hasApplied, setHasApplied] = useState(false);

  // Expanded tree states (closed by default)
  const [expandedSalesPersons, setExpandedSalesPersons] = useState<string[]>([]);
  const [expandedCustomers, setExpandedCustomers] = useState<string[]>([]);
  const [expandedSuppliers, setExpandedSuppliers] = useState<string[]>([]);

  const toggleSalesPerson = (id: string) => {
    setExpandedSalesPersons(prev => 
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const toggleCustomer = (id: string) => {
    setExpandedCustomers(prev => 
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const toggleSupplier = (id: string) => {
    setExpandedSuppliers(prev => 
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  // Fetch report data dynamically
  const { data: reportResponse, isLoading, isError, error } = useQuery({
    queryKey: [
      'pendingShipmentDetailsReport',
      activeType,
      activeSalesPerson,
      activeCustomer,
      activeSupplier,
      activeProduct,
      activeDuration,
      activeStartDate,
      activeEndDate
    ],
    queryFn: async () => {
      let order_type: number | null = null;
      if (activeType === '1' || activeType === 'agency') order_type = 1;
      else if (activeType === '2' || activeType === 'trading') order_type = 2;
      else if (activeType === '3' || activeType === 'store') order_type = 3;

      let duration: number | string | null = null;
      if (activeDuration === 'this month' || activeDuration === 'this-month' || activeDuration === '1') duration = 1;
      else if (activeDuration === 'last month' || activeDuration === 'last-month' || activeDuration === '2') duration = 2;
      else if (activeDuration === 'last 3 months' || activeDuration === '90-days' || activeDuration === '3') duration = 3;
      else if (activeDuration === 'last 6 months' || activeDuration === '180-days' || activeDuration === '4') duration = 4;
      else if (activeDuration === 'last 9 months' || activeDuration === '270-days' || activeDuration === '5') duration = 5;
      else if (activeDuration === 'last 1 year' || activeDuration === '365-days' || activeDuration === '6') duration = 6;
      else if (activeDuration === 'custom date' || activeDuration === 'custom' || activeDuration === '7') duration = 7;

      const payload: PendingShipmentDetailsParams = {
        order_type: order_type || undefined,
        salesperson: activeSalesPerson !== 'ALL' ? Number(activeSalesPerson) : null,
        customer: activeCustomer !== 'ALL' ? Number(activeCustomer) : null,
        supplier: activeSupplier !== 'ALL' ? Number(activeSupplier) : null,
        product: activeProduct !== 'ALL' ? Number(activeProduct) : null,
        duration: duration || undefined,
        from_date: (activeDuration === 'custom' || activeDuration === 'custom date' || activeDuration === '7') && activeStartDate ? activeStartDate : null,
        to_date: (activeDuration === 'custom' || activeDuration === 'custom date' || activeDuration === '7') && activeEndDate ? activeEndDate : null,
      };

      return reportsService.getPendingShipmentDetailsReport(payload);
    },
    enabled: hasApplied,
  });

  const treeData = React.useMemo(() => {
    return reportResponse?.data || [];
  }, [reportResponse]);

  // Salespersons Query
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['dropdowns', 'salesPersons'],
    queryFn: dropdownService.getSalesPersons,
    staleTime: 1000 * 60 * 5,
  });

  const salesPersonsData = React.useMemo(() => {
    const rawData = Array.isArray(salesPersonsRes) ? salesPersonsRes : (salesPersonsRes?.data || salesPersonsRes?.results || []);
    const itemsMap = new Map<string, string>();

    if (Array.isArray(rawData) && rawData.length > 0) {
      rawData.forEach((item: any) => {
        const val = String(item.id !== undefined ? item.id : (item.value || item.user_id || ''));
        const label = String(item.display_name || item.username || item.name || item.first_name || item.contact_person_name || item.label || val).trim();
        if (val && label && val !== 'undefined') {
          itemsMap.set(val, label.toUpperCase());
        }
      });
    }

    if (Array.isArray(treeData)) {
      treeData.forEach((sp: any) => {
        if (sp.salesperson_name) {
          const spName = String(sp.salesperson_name).trim();
          const spId = String(sp.id || spName).trim();
          if (spName && !itemsMap.has(spId)) {
            itemsMap.set(spId, spName.toUpperCase());
          }
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [salesPersonsRes, treeData]);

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

    if (Array.isArray(treeData)) {
      treeData.forEach((sp: any) => {
        if (Array.isArray(sp.children)) {
          sp.children.forEach((cust: any) => {
            if (cust.customer_name) {
              const cName = String(cust.customer_name).trim();
              const cId = String(cust.id || cName).trim();
              if (cName && !itemsMap.has(cId)) {
                itemsMap.set(cId, cName.toUpperCase());
              }
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [customersRes, treeData]);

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

    if (Array.isArray(treeData)) {
      treeData.forEach((sp: any) => {
        if (Array.isArray(sp.children)) {
          sp.children.forEach((cust: any) => {
            if (Array.isArray(cust.children)) {
              cust.children.forEach((child: any) => {
                if (child.type === 'supplier' && child.supplier_name) {
                  const sName = String(child.supplier_name).trim();
                  const sId = String(child.id || sName).trim();
                  if (sName && !itemsMap.has(sId)) {
                    itemsMap.set(sId, sName.toUpperCase());
                  }
                }
              });
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [suppliersRes, treeData]);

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
        const val = String(item.id !== undefined ? item.id : (item.value || item.p_id || item.product_id || ''));
        const label = String(item.p_name || item.p_shortname || item.p_code || item.name || item.product_name || item.label || val).trim();
        if (val && label && val !== 'undefined') {
          itemsMap.set(val, label.toUpperCase());
        }
      });
    }

    if (Array.isArray(treeData)) {
      treeData.forEach((sp: any) => {
        if (Array.isArray(sp.children)) {
          sp.children.forEach((cust: any) => {
            if (Array.isArray(cust.children)) {
              cust.children.forEach((child: any) => {
                const items = child.type === 'supplier' ? (child.children || []) : [child];
                items.forEach((item: any) => {
                  if (item.product_name || item.product) {
                    const pName = String(item.product_name || item.product).trim();
                    const pId = String(item.product_id || pName).trim();
                    if (pName && !itemsMap.has(pId)) {
                      itemsMap.set(pId, pName.toUpperCase());
                    }
                  }
                });
              });
            }
          });
        }
      });
    }

    return Array.from(itemsMap.entries()).map(([value, label]) => ({ value, label }));
  }, [productsRes, treeData]);

  // Remove auto-expand effect so nodes stay closed by default

  // Use treeData directly
  const filteredTreeData = treeData;

  // Compute metrics from the active tree data
  const metrics = React.useMemo(() => {
    let totalOpenQty = 0;
    let totalOpenQtyAmt = 0;
    let totalShipmentRecords = 0;
    const uniqueSalespersons = new Set<string | number>();
    const uniqueCustomers = new Set<string | number>();
    const uniqueSuppliers = new Set<string | number>();

    const traverse = (node: any) => {
      if (node.salesperson_name) {
        uniqueSalespersons.add(node.salesperson_name);
      }
      if (node.type === 'customer' || node.customer_name) {
        uniqueCustomers.add(node.customer_name || node.id);
      } else if (node.type === 'supplier' || node.supplier_name) {
        uniqueSuppliers.add(node.supplier_name || node.id);
      } else if (node.type === 'schedule') {
        totalShipmentRecords += 1;
        const oQty = Number(node.open_qty) || 0;
        const oAmt = Number(node.open_qty_amount) || 0;

        totalOpenQty += oQty;
        totalOpenQtyAmt += oAmt;
      }
      
      if (node.children) {
        node.children.forEach(traverse);
      }
    };

    filteredTreeData.forEach(traverse);

    return {
      totalOpenQty,
      totalOpenQtyAmt,
      totalShipments: totalShipmentRecords,
      uniqueSalespersons: uniqueSalespersons.size,
      uniqueCustomers: uniqueCustomers.size,
      uniqueSuppliers: uniqueSuppliers.size
    };
  }, [filteredTreeData]);

  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveProduct(productFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied successfully');
  };

  // Label resolvers for dropdown display (showing names instead of IDs)
  const getTypeLabel = (val: string) => {
    if (val === '1' || val === 'agency') return 'AGENCY';
    if (val === '2' || val === 'trading') return 'TRADING';
    if (val === '3' || val === 'store') return 'STORE';
    return 'ALL';
  };

  const getSalesPersonLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = salesPersonsData.find(s => s.value === val);
    return found ? found.label : val;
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

  const renderTableBody = () => {
    if (!hasApplied) {
      return (
        <tr>
          <td colSpan={17} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold">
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
              {Array.from({ length: 17 }).map((_, cIdx) => (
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
          <td colSpan={17} className="px-4 py-16 text-center text-xs text-rose-500 font-semibold">
            <p>Error loading report: {(error as any)?.message || 'Something went wrong'}</p>
          </td>
        </tr>
      );
    }

    if (filteredTreeData.length === 0) {
      return (
        <tr>
          <td colSpan={17} className="px-4 py-16 text-center font-medium text-slate-400 dark:text-slate-600 text-xs">
            No pending shipment records found matching the active filters.
          </td>
        </tr>
      );
    }

    return filteredTreeData.map((sp: any) => {
      const spIdStr = String(sp.id);
      const isSpExpanded = expandedSalesPersons.includes(spIdStr);

      return (
        <React.Fragment key={`sp_${sp.id}`}>
          {/* LEVEL 0: Salesperson Header Row */}
          <tr className="bg-slate-100/70 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-extrabold text-slate-900 dark:text-white text-left">
            <td className="px-4 py-3 text-left" colSpan={8}>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleSalesPerson(spIdStr)}
                  className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded select-none cursor-pointer"
                >
                  {isSpExpanded ? '▼' : '►'}
                </button>
                <UserCheck className="h-4 w-4" style={{ color: primaryColor }} />
                <span>{sp.salesperson_name?.toUpperCase()}</span>
              </div>
            </td>
            <td className="px-4 py-3 text-right font-mono font-extrabold">
              {formatNumber(sp.total_open_qty)}
            </td>
            <td className="px-4 py-3 text-right font-mono font-extrabold">
              {formatNumber(sp.total_open_amount)}
            </td>
            <td className="px-4 py-3 text-right font-mono font-extrabold">
              {formatNumber(sp.total_quantity)}
            </td>
            <td className="px-4 py-3 text-right font-mono font-extrabold">
              {formatNumber(sp.total_scheduled_amount)}
            </td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3"></td>
            <td className="px-4 py-3 text-right font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatNumber(sp.total_commission_amount)}
            </td>
            <td className="px-4 py-3" colSpan={2}></td>
          </tr>

          {/* LEVEL 1: Customer under Salesperson */}
          {isSpExpanded && sp.children?.map((cust: any) => {
            const custIdStr = String(cust.id);
            const isCustExpanded = expandedCustomers.includes(custIdStr);

            return (
              <React.Fragment key={`cust_${cust.id}`}>
                <tr className="bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200 text-left">
                  <td className="px-4 py-2.5 text-left pl-8" colSpan={8}>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleCustomer(custIdStr)}
                        className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded select-none cursor-pointer"
                      >
                        {isCustExpanded ? '▼' : '►'}
                      </button>
                      <span>{cust.customer_name?.toUpperCase()}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">
                    {formatNumber(cust.total_open_qty)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">
                    {formatNumber(cust.total_open_amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">
                    {formatNumber(cust.total_quantity)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-700 dark:text-slate-300 text-xs">
                    {formatNumber(cust.total_scheduled_amount)}
                  </td>
                  <td className="px-4 py-2.5"></td>
                  <td className="px-4 py-2.5"></td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                    {formatNumber(cust.total_commission_amount)}
                  </td>
                  <td className="px-4 py-2.5" colSpan={2}></td>
                </tr>

                {/* LEVEL 2: Supplier / Schedule Items under Customer */}
                {isCustExpanded && cust.children?.map((child: any, idx: number) => {
                  if (child.type === 'supplier') {
                    const suppIdStr = String(child.id);
                    const isSuppExpanded = expandedSuppliers.includes(suppIdStr);

                    return (
                      <React.Fragment key={`supp_${child.id}_${idx}`}>
                        {/* Supplier Row */}
                        <tr className="bg-slate-50/30 dark:bg-slate-900/30 border-b border-slate-100/80 dark:border-slate-800/50 text-slate-700 dark:text-slate-300 text-left font-semibold text-xs">
                          <td className="px-4 py-2 text-left pl-14" colSpan={8}>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => toggleSupplier(suppIdStr)}
                                className="text-[9px] w-4 h-4 flex items-center justify-center font-bold text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded select-none cursor-pointer"
                              >
                                {isSuppExpanded ? '▼' : '►'}
                              </button>
                              <span className="font-bold text-slate-600 dark:text-slate-400">{child.supplier_name?.toUpperCase()}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {formatNumber(child.total_open_qty)}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {formatNumber(child.total_open_amount)}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {formatNumber(child.total_quantity)}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-slate-600 dark:text-slate-400">
                            {formatNumber(child.total_scheduled_amount)}
                          </td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2"></td>
                          <td className="px-4 py-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatNumber(child.total_commission_amount)}
                          </td>
                          <td className="px-4 py-2" colSpan={2}></td>
                        </tr>

                        {/* Level 3: Schedule Items under Supplier */}
                        {isSuppExpanded && child.children?.map((item: any, sIdx: number) => (
                          <tr 
                            key={`sched_${item.id || sIdx}`}
                            className="border-b border-slate-100/60 dark:border-slate-855/50 hover:bg-slate-50/20 dark:hover:bg-slate-900/10 transition-colors text-slate-555 dark:text-slate-450 text-left font-medium"
                          >
                            <td className="px-4 py-2 pl-4 text-slate-400">-</td>
                            <td className="px-4 py-2 text-slate-400">-</td>
                            <td className="px-4 py-2 pl-20 font-mono text-slate-600 dark:text-slate-400 font-semibold">{item.schedule_code || '-'}</td>
                            <td className="px-4 py-2 font-mono">{formatDisplayDate(item.schedule_date)}</td>
                            <td className="px-4 py-2 text-slate-600 dark:text-slate-300 font-semibold">{item.supplier_name || '-'}</td>
                            <td className="px-4 py-2 font-mono">{item.customer_po || '-'}</td>
                            <td className="px-4 py-2 font-mono text-slate-655 dark:text-slate-355">{item.supplier_sc || '-'}</td>
                            <td className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-300">
                              <div className="flex items-center gap-1">
                                <Package className="h-3 w-3 text-slate-400" />
                                <span>{item.product_name || '-'}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 dark:text-white">{formatNumber(item.open_qty)}</td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 dark:text-white">
                              {formatNumber(item.open_qty_amount)}
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">{formatNumber(item.scheduled_qty)}</td>
                            <td className="px-4 py-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {formatNumber(item.scheduled_qty_amount)}
                            </td>
                            <td className="px-4 py-2 font-mono">{formatDisplayDate(item.supplier_sc_date)}</td>
                            <td className="px-4 py-2 text-center font-mono">{item.commission !== undefined && item.commission !== null ? `${item.commission}%` : '-'}</td>
                            <td className="px-4 py-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatNumber(item.commission_amount)}
                            </td>
                            <td className="px-4 py-2 font-mono">{item.order_code || '-'}</td>
                            <td className="px-4 py-2"></td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  } else {
                    // Direct Schedule Item under Customer
                    return (
                      <tr 
                        key={`direct_sched_${child.id || idx}`}
                        className="border-b border-slate-100/60 dark:border-slate-855/50 hover:bg-slate-50/20 dark:hover:bg-slate-900/10 transition-colors text-slate-555 dark:text-slate-450 text-left font-medium"
                      >
                        <td className="px-4 py-2 pl-4 text-slate-400">-</td>
                        <td className="px-4 py-2 text-slate-400">-</td>
                        <td className="px-4 py-2 pl-14 font-mono text-slate-600 dark:text-slate-400 font-semibold">{child.schedule_code || '-'}</td>
                        <td className="px-4 py-2 font-mono">{formatDisplayDate(child.schedule_date)}</td>
                        <td className="px-4 py-2 text-slate-400">-</td>
                        <td className="px-4 py-2 font-mono">{child.customer_po || '-'}</td>
                        <td className="px-4 py-2 font-mono text-slate-655 dark:text-slate-355">{child.supplier_sc || '-'}</td>
                        <td className="px-4 py-2 font-semibold text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-1">
                            <Package className="h-3 w-3 text-slate-400" />
                            <span>{child.product_name || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 dark:text-white">{formatNumber(child.open_qty)}</td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-slate-800 dark:text-white">
                          {formatNumber(child.open_qty_amount)}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">{formatNumber(child.scheduled_qty)}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatNumber(child.scheduled_qty_amount)}
                        </td>
                        <td className="px-4 py-2 font-mono">{formatDisplayDate(child.supplier_sc_date)}</td>
                        <td className="px-4 py-2 text-center font-mono">{child.commission !== undefined && child.commission !== null ? `${child.commission}%` : '-'}</td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatNumber(child.commission_amount)}
                        </td>
                        <td className="px-4 py-2 font-mono">{child.order_code || '-'}</td>
                        <td className="px-4 py-2"></td>
                      </tr>
                    );
                  }
                })}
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
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Pending Shipment Details</span>
      </div>

      {/* 2. Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm mb-6 text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Pending Shipment Details Report
            </h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {!hasApplied ? 'Select filters and click "Apply"' : `${filteredTreeData.length} SALES PERSONS (${metrics.totalShipments} PENDING SHIPMENT RECORDS FOUND)`}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Dynamic Advanced Filters Panel */}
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

          {/* Salesperson Filter */}
          <div className="space-y-1.5 w-full sm:w-[180px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Sales Person</Label>
            <Select value={salesPersonFilter} onValueChange={(val) => setSalesPersonFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getSalesPersonLabel(salesPersonFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase max-h-[300px] overflow-y-auto">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
                {salesPersonsData.map((sp) => (
                  <SelectItem key={sp.value} value={sp.value}>
                    {sp.label?.toUpperCase() || ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Customer Filter */}
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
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
          <div className="space-y-1.5 w-full sm:w-[190px] shrink-0">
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
          <div className="space-y-1.5 w-full sm:w-[180px] shrink-0">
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
          <div className="space-y-1.5 w-full sm:w-[160px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Duration</Label>
            <Select value={durationFilter} onValueChange={(val) => setDurationFilter(val || 'ALL')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getDurationLabel(durationFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase">
                {canAll && <SelectItem value="ALL">ALL</SelectItem>}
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

          {(durationFilter === 'custom date' || durationFilter === 'custom' || durationFilter === '7') && (
            <>
              <div className="space-y-1.5 w-full sm:w-[150px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Start Date</Label>
                <Input 
                  type="date" 
                  value={startDateFilter} 
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200" 
                />
              </div>
              <div className="space-y-1.5 w-full sm:w-[150px] shrink-0">
                <Label className="text-[10px] font-extrabold uppercase text-slate-450 dark:text-slate-500 tracking-wider">End Date</Label>
                <Input 
                  type="date" 
                  value={endDateFilter} 
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200" 
                />
              </div>
            </>
          )}

          <Button 
            onClick={handleApplyFilters}
            style={{ backgroundColor: primaryColor }}
            className="h-9.5 px-5 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-sm border-0 active:scale-98 transition-all hover:opacity-90 w-full sm:w-auto shrink-0"
          >
            <Filter className="h-3.5 w-3.5" /> Apply Filters
          </Button>
        </div>
      </div>

      {/* 4. Metric Cards Panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Card 1: Total Amount */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Total Amount</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight flex items-baseline gap-1">
              <span>{formatNumber(metrics.totalOpenQtyAmt)}</span>
            </div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-purple-50 dark:bg-purple-955/50 text-purple-650 dark:text-purple-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Card 2: Pending Qty */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Pending Qty</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight flex items-baseline gap-1">
              <span>{formatNumber(metrics.totalOpenQty)}</span>
              <span className="text-[9px] font-bold text-slate-400 uppercase">MT</span>
            </div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-indigo-50 dark:bg-indigo-955/50 text-indigo-650 dark:text-indigo-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Layers className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Card 3: Pending Shipments */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-550 uppercase tracking-widest block select-none">Pending Shipments</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.totalShipments}</div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-emerald-50 dark:bg-emerald-955/50 text-emerald-655 dark:text-emerald-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Package className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Card 4: Salespersons */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Salespersons</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.uniqueSalespersons}</div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-teal-50 dark:bg-teal-955/50 text-teal-650 dark:text-teal-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <UserCheck className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Card 5: Customers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Customers</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.uniqueCustomers}</div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-sky-50 dark:bg-sky-955/50 text-sky-655 dark:text-sky-450 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <CalendarRange className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Card 6: Suppliers */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 rounded-2xl flex items-center justify-between shadow-xs text-left relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-555 uppercase tracking-widest block select-none">Suppliers</span>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white font-mono tracking-tight">{metrics.uniqueSuppliers}</div>
          </div>
          <div className="h-10 w-10 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-955/50 text-amber-650 dark:text-amber-455 transition-transform group-hover:scale-105 duration-300 z-10 shadow-xs">
            <Coins className="h-4.5 w-4.5" />
          </div>
        </div>
      </div>

      {/* 5. Tree Table Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Pending Shipment Details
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
          <table className="w-full border-collapse text-[11px] font-sans" style={{ minWidth: 1600 }}>
            <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-2xs">
              <tr className="border-b border-slate-200 dark:border-slate-700 select-none">
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Sales Person</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Customer</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Schedule No</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">Scheduled date</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Supplier</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Customer PO</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">Sc No</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[160px]">Product</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[120px]">Open Qty (MT)</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Open Qty Amount</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">Scheduled Qty (MT)</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[150px]">Scheduled Qty Amount</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[110px]">SC Date</th>
                <th className="px-4 py-3.5 text-center text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[100px]">Comm %</th>
                <th className="px-4 py-3.5 text-right text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[140px]">Comm Amount</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap min-w-[130px]">OrderId</th>
                <th className="px-4 py-3.5 text-left text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap w-10"></th>
              </tr>
            </thead>
            <tbody>
              {renderTableBody()}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}