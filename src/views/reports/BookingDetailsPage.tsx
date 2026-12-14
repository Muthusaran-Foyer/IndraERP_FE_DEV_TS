import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Calendar,
  FileText,
  Filter,
  CheckCircle2,
  Home,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Settings,
  User,
  TrendingUp,
  MoreHorizontal,
  Info,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { reportsService } from '@/services/reportsService';
import { dropdownService } from '@/services/dropdownService';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

const EXCHANGE_RATES: Record<'INR' | 'EUR', Record<string, number>> = {
  INR: {
    INR: 1,
    EUR: 90, // 1 EUR = 90 INR
    USD: 83, // 1 USD = 83 INR
  },
  EUR: {
    EUR: 1,
    INR: 1 / 90, // 1 INR = 0.011 EUR
    USD: 0.92,   // 1 USD = 0.92 EUR
  }
};

const convertCurrency = (amount: number, from: string, to: 'INR' | 'EUR'): number => {
  const fromUpper = (from || 'INR').toUpperCase();
  const rates = EXCHANGE_RATES[to];
  const rate = rates[fromUpper] !== undefined ? rates[fromUpper] : (to === 'INR' ? 1 : 1 / 90);
  return amount * rate;
};

interface TreeRow {
  id: string;
  parentId?: string;
  level: number; // 0: Sales Person, 1: Customer, 2: Supplier, 3: Order, 4: Product
  
  salesPerson?: string;
  customer?: string;
  supplier?: string;
  orderNo?: string;
  scNo?: string;
  scDate?: string;
  
  quantity: number;
  uom?: string;
  price?: number;
  amount: number;
  commPercent?: string | number;
  commAmt: number;
  currency: string;
  
  isGroup: boolean;
  actionType: 'chart' | 'menu';
  type?: 'agency' | 'trading' | 'store';
  
  customerPoNo?: string;
  customerPoDate?: string;
  designDetails?: string;
}

const initialTreeData: TreeRow[] = [];

// Helper formatting dates
const formatDate = (date: Date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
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

export default function BookingDetailsPage() {
  const { primaryColor } = useStore();
  
  const [displayCurrency] = useState<'INR' | 'EUR'>('INR');

  // Track if user clicked Apply Filters to initiate API fetch
  const [hasApplied, setHasApplied] = useState(false);

  // Scrolling helper
  const tableContainerRef = React.useRef<HTMLDivElement>(null);

  const scrollTable = (direction: 'left' | 'right') => {
    if (tableContainerRef.current) {
      const scrollAmount = direction === 'left' ? -350 : 350;
      tableContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const columns = React.useMemo(() => [
    { label: 'Sales Person', sortable: true },
    { label: 'Customer', sortable: true },
    { label: 'Order No', sortable: true },
    { label: 'Supplier', sortable: true },
    { label: 'ScNo', sortable: false },
    { label: 'Sc Date', sortable: true },
    { label: 'Quantity', subLabel: '(MT)', sortable: true, alignRight: true },
    { label: 'Uom', sortable: false },
    { label: 'Price', subLabel: `(${displayCurrency})`, sortable: false, alignRight: true },
    { label: 'Amount', subLabel: `(${displayCurrency})`, sortable: true, alignRight: true },
    { label: 'Comm %', sortable: true, alignRight: true },
    { label: 'Comm Amt', subLabel: `(${displayCurrency})`, sortable: false, alignRight: true },
    { label: 'Currency', sortable: false },
    { label: 'Product', sortable: false },
    { label: 'Design', sortable: false },
    { label: 'Po No', sortable: false },
    { label: 'Po Date', sortable: false },
    { label: 'Actions', sortable: false }
  ], [displayCurrency]);

  // Filter states (Default Type set to '1' for AGENCY)
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultReportType = canTrading ? '2' : '3';
  const [typeFilter, setTypeFilter] = useState(defaultReportType);
  const [salesPersonFilter, setSalesPersonFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [durationFilter, setDurationFilter] = useState('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  
  // Local active filters (applied on Apply Filters button click, default Type is AGENCY '1')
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
  const [activeDuration, setActiveDuration] = useState('all');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');

  // Report query - only enabled after user clicks Apply Filters
  const { data: reportData, isLoading, isError, error } = useQuery({
    queryKey: ['booking-details', activeType, activeSalesPerson, activeCustomer, activeSupplier, activeDuration, activeStartDate, activeEndDate],
    queryFn: async () => {
      const order_type = activeType !== 'ALL' ? Number(activeType) : '';
      const salesperson_id = activeSalesPerson !== 'ALL' ? Number(activeSalesPerson) : '';
      const customer_id = activeCustomer !== 'ALL' ? Number(activeCustomer) : '';
      const supplier_id = activeSupplier !== 'ALL' ? Number(activeSupplier) : '';

      let from_date = '';
      let to_date = '';
      const duration = activeDuration;

      if (duration === 'custom date') {
        from_date = activeStartDate || '';
        to_date = activeEndDate || '';
      }

      return reportsService.getBookingDetailsReport({
        order_type,
        salesperson_id,
        customer_id,
        supplier_id,
        from_date,
        to_date,
        duration,
      });
    },
    enabled: hasApplied,
    placeholderData: (previousData) => previousData,
  });

  // Sales Persons Query (Direct query to /api/configapp/dropdown/users/)
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['dropdowns', 'salesPersons'],
    queryFn: dropdownService.getSalesPersons,
    staleTime: 1000 * 60 * 5,
  });

  const salesPersonsData = React.useMemo(() => {
    const map = new Map<string, string>();
    
    // 1. Items from API dropdown
    const rawApi = Array.isArray(salesPersonsRes) ? salesPersonsRes : (salesPersonsRes?.data || salesPersonsRes?.results || []);
    if (Array.isArray(rawApi)) {
      rawApi.forEach((item: any) => {
        const val = String(item.id !== undefined ? item.id : (item.value || item.user_id || ''));
        const label = String(item.display_name || item.first_name || item.username || item.name || item.user_code || item.label || val).trim();
        if (val && val !== 'undefined') {
          map.set(val, label.toUpperCase());
        }
      });
    }

    // 2. Fallback / supplementary items from current report data
    const rawReport = Array.isArray(reportData) ? reportData : (reportData?.data || reportData?.results || []);
    if (Array.isArray(rawReport)) {
      rawReport.forEach((spItem: any) => {
        if (spItem.salesPerson && spItem.salesPerson !== 'Unknown Sales Person') {
          const spName = String(spItem.salesPerson).trim().toUpperCase();
          if (!Array.from(map.values()).includes(spName)) {
            map.set(spName, spName);
          }
        }
      });
    }

    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [salesPersonsRes, reportData]);

  // Customers Query
  const { data: customersRes } = useQuery({
    queryKey: ['dropdowns', 'customers'],
    queryFn: dropdownService.getCustomers,
    staleTime: 1000 * 60 * 5,
  });

  const customersData = React.useMemo(() => {
    const rawData = Array.isArray(customersRes) ? customersRes : (customersRes?.data || []);
    return rawData.map((item: any) => ({
      label: item.label || item.com_name || String(item.value || item.id),
      value: String(item.value || item.id)
    }));
  }, [customersRes]);

  // Suppliers Query
  const { data: suppliersRes } = useQuery({
    queryKey: ['dropdowns', 'suppliers'],
    queryFn: dropdownService.getSuppliers,
    staleTime: 1000 * 60 * 5,
  });

  const suppliersData = React.useMemo(() => {
    const rawData = Array.isArray(suppliersRes) ? suppliersRes : (suppliersRes?.data || []);
    return rawData.map((item: any) => ({
      label: item.label || item.com_name || String(item.value || item.id),
      value: String(item.value || item.id)
    }));
  }, [suppliersRes]);

  // Transform reportData to flat TreeRow structure
  const treeData = React.useMemo((): TreeRow[] => {
    const rawData = Array.isArray(reportData) ? reportData : (reportData?.data || reportData?.results || []);
    if (!rawData || !Array.isArray(rawData)) return [];

    const result: TreeRow[] = [];

    rawData.forEach((spItem: any, spIdx: number) => {
      const spId = `sp_${spIdx}`;
      const spRow: TreeRow = {
        id: spId,
        level: 0,
        salesPerson: spItem.salesPerson || 'Unknown Sales Person',
        quantity: 0,
        amount: 0,
        commPercent: spItem.commPercent !== undefined ? spItem.commPercent : '-',
        commAmt: 0,
        currency: displayCurrency,
        isGroup: Array.isArray(spItem.customer) && spItem.customer.length > 0,
        actionType: 'chart',
      };
      result.push(spRow);

      if (Array.isArray(spItem.customer)) {
        spItem.customer.forEach((custItem: any, custIdx: number) => {
          const custId = `${spId}_cust_${custIdx}`;
          const custRow: TreeRow = {
            id: custId,
            parentId: spId,
            level: 1,
            customer: custItem.Customer || 'Unknown Customer',
            quantity: 0,
            amount: 0,
            commPercent: custItem.commPercent !== undefined ? custItem.commPercent : '-',
            commAmt: 0,
            currency: displayCurrency,
            isGroup: Array.isArray(custItem.Supplier) && custItem.Supplier.length > 0,
            actionType: 'chart',
          };
          result.push(custRow);

          if (Array.isArray(custItem.Supplier)) {
            custItem.Supplier.forEach((suppItem: any, suppIdx: number) => {
              const suppId = `${custId}_supp_${suppIdx}`;
              const suppRow: TreeRow = {
                id: suppId,
                parentId: custId,
                level: 2,
                supplier: suppItem.SupplierName || 'Unknown Supplier',
                quantity: 0,
                amount: 0,
                commPercent: suppItem.commPercent !== undefined ? suppItem.commPercent : '-',
                commAmt: 0,
                currency: displayCurrency,
                isGroup: Array.isArray(suppItem.scNo) && suppItem.scNo.length > 0,
                actionType: 'chart',
              };
              result.push(suppRow);

              if (Array.isArray(suppItem.scNo)) {
                suppItem.scNo.forEach((ordItem: any, ordIdx: number) => {
                  const ordId = `${suppId}_ord_${ordIdx}`;
                  const ordCurrency = ordItem.currency || 'INR';
                  
                  let formattedDate = '-';
                  if (ordItem.scDate) {
                    try {
                      formattedDate = new Date(ordItem.scDate).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      });
                    } catch (e) {
                      formattedDate = ordItem.scDate;
                    }
                  }

                  const ordRow: TreeRow = {
                    id: ordId,
                    parentId: suppId,
                    level: 3,
                    orderNo: ordItem.orderNo || ordItem.order_number || ordItem.scNO || 'Unknown Order',
                    scNo: ordItem.scNO || 'Unknown Order',
                    scDate: formattedDate,
                    quantity: 0,
                    amount: 0,
                    commPercent: ordItem.commPercent !== undefined ? ordItem.commPercent : '-',
                    commAmt: 0,
                    currency: displayCurrency,
                    isGroup: Array.isArray(ordItem.products) && ordItem.products.length > 0,
                    actionType: 'menu',
                    customerPoNo: ordItem.customerPoNo || '',
                    customerPoDate: ordItem.customerPoDate || '',
                  };
                  result.push(ordRow);

                  if (Array.isArray(ordItem.products) && ordItem.products.length > 0) {
                    ordItem.products.forEach((prodItem: any, prodIdx: number) => {
                      const prodId = `${ordId}_prod_${prodIdx}`;
                      const prodCurrency = prodItem.currency || ordCurrency;
                      
                      const convertedPrice = convertCurrency(prodItem.price || 0, prodCurrency, displayCurrency);
                      const convertedAmt = convertCurrency(prodItem.amount || 0, prodCurrency, displayCurrency);
                      const convertedCommAmt = convertCurrency(prodItem.commAmount || 0, prodCurrency, displayCurrency);

                      ordRow.quantity += prodItem.quantity || 0;
                      ordRow.amount += convertedAmt;
                      ordRow.commAmt += convertedCommAmt;

                      result.push({
                        id: prodId,
                        parentId: ordId,
                        level: 4,
                        scNo: prodItem.product || 'Unknown Product',
                        quantity: prodItem.quantity || 0,
                        uom: prodItem.uom || '',
                        price: convertedPrice,
                        amount: convertedAmt,
                        commPercent: prodItem.commPercent !== undefined ? prodItem.commPercent : '-',
                        commAmt: convertedCommAmt,
                        currency: displayCurrency,
                        isGroup: false,
                        actionType: 'menu',
                        designDetails: prodItem.designDetails || prodItem.design_detail || prodItem.design || '',
                      });
                    });
                  } else {
                    ordRow.quantity = ordItem.quantity || 0;
                    ordRow.amount = convertCurrency(ordItem.amount || 0, ordCurrency, displayCurrency);
                    ordRow.commAmt = convertCurrency(ordItem.commAmount || 0, ordCurrency, displayCurrency);
                  }

                  suppRow.quantity += ordRow.quantity;
                  suppRow.amount += ordRow.amount;
                  suppRow.commAmt += ordRow.commAmt;
                });
              }

              custRow.quantity += suppRow.quantity;
              custRow.amount += suppRow.amount;
              custRow.commAmt += suppRow.commAmt;
            });
          }

          spRow.quantity += custRow.quantity;
          spRow.amount += custRow.amount;
          spRow.commAmt += custRow.commAmt;
        });
      }
    });

    return result;
  }, [reportData, displayCurrency]);

  // Expandable tree row states (Default all nodes closed / collapsed)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpanded(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleApplyFilters = () => {
    setHasApplied(true);
    setActiveType(typeFilter);
    setActiveSalesPerson(salesPersonFilter);
    setActiveCustomer(customerFilter);
    setActiveSupplier(supplierFilter);
    setActiveDuration(durationFilter);
    setActiveStartDate(startDateFilter);
    setActiveEndDate(endDateFilter);
    toast.success('Filters applied successfully');
  };


  // Helper formatting numbers
  const formatNumber = (num?: number) => {
    if (num === undefined || num === null) return '';
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Flatten the tree data depending on expansion states
  const getFlattenedTree = (): TreeRow[] => {
    const items = treeData;
    const result: TreeRow[] = [];
    const roots = items.filter(item => item.level === 0);

    const traverse = (node: TreeRow) => {
      result.push(node);
      if (node.isGroup && expanded[node.id]) {
        const children = items.filter(item => item.parentId === node.id);
        children.forEach(traverse);
      }
    };

    roots.forEach(traverse);
    return result;
  };

  // Label resolvers for dropdown display (showing names instead of IDs)
  const getTypeLabel = (val: string) => {
    if (val === '1') return 'AGENCY';
    if (val === '2') return 'TRADING';
    if (val === '3') return 'STORE';
    return 'ALL';
  };

  const getSalesPersonLabel = (val: string) => {
    if (val === 'ALL' || !val) return 'ALL';
    const found = salesPersonsData.find(sp => sp.value === val);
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

  const getDurationLabel = (val: string) => {
    return (val || 'ALL').toUpperCase();
  };

  // Calculate Metrics from full API tree data (summing all root elements)
  const computeMetrics = () => {
    const allRoots = treeData.filter(item => item.level === 0);
    
    const totalAmount = allRoots.reduce((sum, item) => sum + item.amount, 0);
    const totalQuantity = allRoots.reduce((sum, item) => sum + item.quantity, 0);
    const totalCommAmt = allRoots.reduce((sum, item) => sum + item.commAmt, 0);
    
    // Count orders dynamically (level === 3) from API data
    const totalOrders = treeData.filter(item => item.level === 3).length;

    return { totalAmount, totalQuantity, totalCommAmt, totalOrders };
  };

  const metrics = computeMetrics();
  const flattenedRows = getFlattenedTree();

  // Sorting columns dual-indicator
  const SortIcon = () => (
    <span className="inline-flex flex-col ml-1.5 align-middle select-none opacity-60">
      <ChevronUp className="h-2 w-2 -mb-0.5 text-slate-400 hover:text-slate-655 transition-colors" />
      <ChevronDown className="h-2 w-2 text-slate-400 hover:text-slate-655 transition-colors" />
    </span>
  );

  // Render table content safely without nested JSX ternaries
  const renderTableContent = () => {
    if (!hasApplied) {
      return (
        <tr>
          <td colSpan={columns.length} className="py-16 text-center text-xs text-slate-400 font-semibold space-y-1">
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
            <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800/80">
              {Array.from({ length: columns.length }).map((_, cIdx) => (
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
          <td colSpan={columns.length} className="py-16 text-center text-xs text-rose-500 font-semibold">
            <p>Error loading report: {(error as any)?.message || 'Something went wrong'}</p>
          </td>
        </tr>
      );
    }

    if (flattenedRows.length === 0) {
      return (
        <tr>
          <td colSpan={columns.length} className="py-16 text-center text-xs text-slate-400 font-semibold space-y-1">
            <CheckCircle2 className="h-10 w-10 text-slate-200 dark:text-slate-800 mx-auto mb-2" />
            <p>No records found matching filters</p>
          </td>
        </tr>
      );
    }

    return flattenedRows.map((item) => {
      const isExpanded = expanded[item.id];
      
      return (
        <tr 
          key={item.id} 
          style={item.level === 0 ? { borderLeft: `4px solid ${primaryColor}` } : undefined}
          className={cn(
            "transition-all duration-150 border-b border-slate-100 dark:border-slate-800/80 hover:bg-slate-50/40 dark:hover:bg-slate-850/20 text-left",
            item.level === 0 && "bg-slate-50/30 dark:bg-slate-900/10 font-bold",
            item.level === 1 && "bg-slate-50/10 dark:bg-transparent font-semibold border-l-[3px] border-slate-350 dark:border-slate-700",
            item.level === 2 && "bg-slate-50/5 dark:bg-transparent font-medium border-l-2 border-slate-200 dark:border-slate-800",
            item.level === 3 && "text-slate-655 dark:text-slate-300 font-semibold border-l border-slate-100 dark:border-slate-800/50",
            item.level === 4 && "text-slate-600 dark:text-slate-400 italic text-[11px]"
          )}
        >
          {/* Column 1: Sales Person */}
          <td className="px-4 py-3.5 text-xs text-slate-900 dark:text-white">
            {item.level === 0 && (
              <div 
                className="flex items-center gap-2 cursor-pointer select-none font-bold"
                onClick={() => toggleExpand(item.id)}
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
                )}
                <User className="h-3.5 w-3.5 text-slate-450 shrink-0" style={{ color: primaryColor }} />
                <span>{item.salesPerson}</span>
              </div>
            )}
          </td>

          {/* Column 2: Customer */}
          <td className="px-4 py-3.5 text-xs text-slate-800 dark:text-slate-200">
            {item.level === 1 && (
              <div 
                className="flex items-center gap-2 cursor-pointer select-none font-semibold ml-3"
                onClick={() => toggleExpand(item.id)}
              >
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                )}
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-455 shrink-0" style={{ backgroundColor: primaryColor }} />
                <span>{item.customer}</span>
              </div>
            )}
          </td>

          {/* Column 3: Order No */}
          <td className="px-4 py-3.5 text-xs font-mono font-bold text-indigo-650 dark:text-indigo-400">
            {item.level === 3 && (item.orderNo || item.scNo || '—')}
          </td>

          {/* Column 4: Supplier */}
          <td className="px-4 py-3.5 text-xs text-slate-700 dark:text-slate-355">
            {item.level === 2 && (
              <div 
                className="flex items-center gap-2 cursor-pointer select-none font-medium ml-6"
                onClick={() => toggleExpand(item.id)}
              >
                {isExpanded ? (
                  <ChevronDown className="h-3 w-3 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />
                )}
                <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
                <span>{item.supplier}</span>
              </div>
            )}
          </td>

          {/* Column 4: SC No. */}
          <td className="px-4 py-3.5 text-xs font-mono font-medium">
            {item.level === 3 && (
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 ml-9 font-mono font-bold">
                <div 
                  className="flex items-center gap-1.5 cursor-pointer select-none text-slate-800 dark:text-slate-200"
                  onClick={() => toggleExpand(item.id)}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  )}
                  <FileText className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span>{item.scNo}</span>
                </div>
              </div>
            )}
          </td>

          {/* Column 5: SC Date */}
          <td className="px-4 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400 font-medium">
            {item.level === 3 && item.scDate}
          </td>

          {/* Column 6: Quantity */}
          <td className={cn(
            "px-4 py-3.5 text-xs font-mono text-right font-medium",
            item.level === 0 ? "font-bold text-slate-800 dark:text-white" : "text-slate-655 dark:text-slate-400"
          )}>
            {formatNumber(item.quantity)}
          </td>

          {/* Column 7: UOM */}
          <td className="px-4 py-3.5 text-xs text-center text-slate-500 font-semibold dark:text-slate-400">
            {(item.level === 3 || item.level === 4) && item.uom?.toUpperCase()}
          </td>

          {/* Column 8: Price */}
          <td className="px-4 py-3.5 text-xs font-mono text-right font-medium text-slate-600 dark:text-slate-455">
            {item.level === 4 && item.price !== undefined ? formatNumber(item.price) : ''}
          </td>

          {/* Column 9: Total Amount */}
          <td className={cn(
            "px-4 py-3.5 text-xs font-mono text-right",
            item.level === 0 ? "font-black text-slate-900 dark:text-white" : "font-bold text-slate-800 dark:text-slate-300"
          )}>
            {formatNumber(item.amount)}
          </td>

          {/* Column 10: Comm. % */}
          <td className="px-4 py-3.5 text-xs font-mono text-right font-medium text-slate-550 dark:text-slate-400">
            {item.commPercent}
          </td>

          {/* Column 11: Commission Amt */}
          <td className={cn(
            "px-4 py-3.5 text-xs font-mono text-right font-semibold",
            item.level === 0 ? "text-slate-850 dark:text-slate-100 font-bold" : "text-slate-600 dark:text-slate-400"
          )}>
            {formatNumber(item.commAmt)}
          </td>

          {/* Column 12: Currency */}
          <td className="px-4 py-3.5 text-xs font-bold text-slate-650 dark:text-slate-400">
            {item.currency}
          </td>

          {/* Column 13: Product */}
          <td className="px-4 py-3.5 text-xs text-left font-medium text-slate-600 dark:text-slate-400 italic">
            {item.level === 4 && (
              <div className="flex items-center gap-1.5 ml-12">
                <Package className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                <span>{item.scNo}</span>
              </div>
            )}
          </td>

          {/* Column 14: Design */}
          <td className="px-4 py-3.5 text-xs text-left font-medium text-slate-600 dark:text-slate-400">
            {item.level === 4 && (
              <span className="font-mono text-[11px] text-indigo-650 dark:text-indigo-400 font-semibold">
                {item.designDetails || '—'}
              </span>
            )}
          </td>

          {/* Column 15: Po No */}
          <td className="px-4 py-3.5 text-xs font-mono text-slate-550 dark:text-slate-400 font-semibold font-mono">
            {item.level === 3 && (item.customerPoNo || '-')}
          </td>

          {/* Column 15: Po Date */}
          <td className="px-4 py-3.5 text-xs font-mono text-slate-550 dark:text-slate-400 font-mono">
            {item.level === 3 && formatDisplayDate(item.customerPoDate)}
          </td>

          {/* Column 16: Actions */}
          <td className="px-4 py-3.5 text-xs text-right whitespace-nowrap">
            {item.actionType === 'chart' ? (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-7 w-7 text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-slate-800 rounded-md cursor-pointer inline-flex items-center justify-center transition-colors"
                onClick={() => toast.success(`Viewing chart logs for ${item.salesPerson || item.customer || item.supplier}`)}
              >
                <TrendingUp className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7 text-slate-400 dark:text-slate-555 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer inline-flex items-center justify-center"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="dark:bg-slate-900 dark:border-slate-800">
                  <DropdownMenuItem className="cursor-pointer font-semibold text-xs py-2">View details</DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer font-semibold text-xs py-2">Edit transaction</DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer font-semibold text-xs py-2 text-rose-650">Delete record</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </td>
        </tr>
      );
    });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-4 text-left"
    >
      {/* Breadcrumbs outside the card */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium select-none text-left px-1 pt-1">
        <Home className="h-3.5 w-3.5 text-slate-400" />
        <span className="hover:underline cursor-pointer">Indra</span>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="hover:underline cursor-pointer">Reports</span>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="text-slate-900 dark:text-slate-200 font-semibold">Booking Details</span>
      </div>

      {/* 1. Unified Header Card Design */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 shadow-sm text-left">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> Booking Details Report
            </h1>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {metrics.totalOrders} BOOKINGS FOUND
            </div>

          </div>
        </div>
      </div>

      {/* 2. Advanced Filters Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm text-left animate-in fade-in-50 duration-200">
        <div className="flex flex-wrap items-end gap-4 sm:gap-5">
          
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

          <div className="space-y-1.5 w-full sm:w-[160px] shrink-0">
            <Label className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">Duration</Label>
            <Select value={durationFilter} onValueChange={(val) => setDurationFilter(val || 'all')}>
              <SelectTrigger className="h-9.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 rounded-xl text-xs font-bold w-full focus-visible:ring-1 focus-visible:ring-slate-300 dark:focus-visible:ring-slate-600 text-slate-700 dark:text-slate-200 uppercase truncate">
                <SelectValue placeholder="ALL">{getDurationLabel(durationFilter)}</SelectValue>
              </SelectTrigger>
              <SelectContent className="font-bold text-xs dark:bg-slate-900 dark:border-slate-855 uppercase">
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

          {durationFilter === 'custom date' && (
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

      {/* 3. Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Card 1: Total Amount */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex items-center gap-4 relative text-left">
          <div className="h-12 w-12 rounded-full bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Amount</span>
              <Info className="h-3.5 w-3.5 text-slate-300 dark:text-slate-650 hover:text-slate-550 cursor-pointer" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight font-mono">{formatNumber(metrics.totalAmount)}</span>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase">{displayCurrency}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Quantity */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex items-center gap-4 relative text-left">
          <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <FileText className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Quantity</span>
              <Info className="h-3.5 w-3.5 text-slate-300 dark:text-slate-650 hover:text-slate-550 cursor-pointer" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight font-mono">{formatNumber(metrics.totalQuantity)}</span>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase">MT</span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Commission Amount */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex items-center gap-4 relative text-left">
          <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Settings className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Comm. Amount</span>
              <Info className="h-3.5 w-3.5 text-slate-300 dark:text-slate-650 hover:text-slate-550 cursor-pointer" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight font-mono">{formatNumber(metrics.totalCommAmt)}</span>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase">{displayCurrency}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Total Orders */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex items-center gap-4 relative text-left">
          <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Bookmark className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between w-full">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Orders</span>
              <Info className="h-3.5 w-3.5 text-slate-300 dark:text-slate-650 hover:text-slate-550 cursor-pointer" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight font-mono">{metrics.totalOrders}</span>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-550 uppercase">Orders</span>
            </div>
          </div>
        </div>

      </div>

      {/* 4. Collapsible Tree Table Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Scroll controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Booking Details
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
          className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[400px] scrollbar-thin"
        >
          <table className="border-collapse w-full" style={{ minWidth: 1300 }}>
            
            {/* Table Header matching Agency Enquiry */}
            <thead className="sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-2xs">
              <tr className="border-b border-slate-200 dark:border-slate-700">
                {columns.map((col, idx) => (
                  <th 
                    key={idx} 
                    className={cn(
                      "px-4 py-3 text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300 tracking-wider whitespace-nowrap align-middle border-0 select-none",
                      col.alignRight ? "text-right" : "text-left"
                    )}
                  >
                    <div className={cn("flex flex-col", col.alignRight ? "items-end" : "items-start")}>
                      <span className="flex items-center">
                        {col.label}
                        {col.sortable && <SortIcon />}
                      </span>
                      {col.subLabel && <span className="text-[9px] text-slate-450 dark:text-slate-500 font-normal leading-tight mt-0.5">{col.subLabel}</span>}
                    </div>
                  </th>
                ))}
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
