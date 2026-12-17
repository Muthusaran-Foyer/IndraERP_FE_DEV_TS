import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search, MapPin, Phone, Mail, Globe, FileText,
  ArrowUpRight, ArrowDownRight, Package, FileSpreadsheet, IndianRupee,
  ChevronRight, ChevronDown, ChevronLeft, Eye, Briefcase, Building2,
  Layers, Truck, ReceiptText, CreditCard, RefreshCw,
  Printer, BarChart2, Info
} from 'lucide-react';
import { NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { dashboardService } from '@/services/dashboardService';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  DocumentPdfPreviewModal,
  DocumentPreviewData,
  numberToIndianWords
} from '@/components/common/DocumentPdfPreviewModal';
import {
  CardsSummaryChartModal,
  MetricType
} from './components/CardsSummaryChartModal';
import { CompanyLogoBadge } from '@/components/common/CompanyLogoBadge';
import { useBusinessUnitAccess } from '@/hooks/useBusinessUnitAccess';

// --- Hierarchical Supplier PO Lifecycle Dataset Types ---
interface SupplierPaymentRecord {
  id: string;
  payNo: string;
  date: string;
  amount: string;
  mode: string;
  reference: string;
  bank: string;
  details?: string;
  status: string;
}

interface SupplierInvoiceRecord {
  id: string;
  no: string;
  date: string;
  dueDate: string;
  taxableAmount: string;
  gstAmount: string;
  amount: string;
  details?: string;
  status: string;
  industry_type?: string;
  items: Array<{ description: string; hsn: string; qty: number | string; unit: string; rate: string; taxRate: string; amount: string }>;
  payments: SupplierPaymentRecord[];
}

interface SupplierShipmentRecord {
  id: string;
  no: string;
  date: string;
  carrier: string;
  trackingNo: string;
  vehicleNo: string;
  packages: string;
  details?: string;
  amount: string;
  status: string;
  industry_type?: string;
  invoices: SupplierInvoiceRecord[];
}

interface SupplierPORecord {
  id: string;
  no: string;
  date: string;
  expectedDate: string;
  itemSummary: string;
  amount: string;
  status: string;
  industry_type?: string;
  line_items_count?: number;
  items: Array<{ description: string; hsn: string; qty: number | string; unit: string; rate: string; taxRate: string; amount: string }>;
  shipments: SupplierShipmentRecord[];
}

const StatusBadge = ({ status }: { status: string }) => {
  const sLower = String(status || '').trim().toLowerCase();
  let bg = "bg-slate-100 text-slate-700 border-slate-200";
  if (
    sLower === "confirmed" ||
    sLower === "paid" ||
    sLower === "delivered" ||
    sLower === "success" ||
    sLower === "approved" ||
    sLower === "auto approved"
  ) {
    bg = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (sLower === "shipped" || sLower === "in transit") {
    bg = "bg-blue-50 text-blue-700 border-blue-200";
  } else if (sLower === "part paid" || sLower === "pending") {
    bg = "bg-amber-50 text-amber-700 border-amber-200";
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${bg}`}>
      {status}
    </span>
  );
};

export default function SupplierOverviewPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { canTrading, canStore, canAll } = useBusinessUnitAccess();
  const defaultIndustry: 'All' | 'Trading' | 'Store' = canAll ? 'All' : canTrading ? 'Trading' : 'Store';

  const [industryType, setIndustryType] = useState<'All' | 'Trading' | 'Store'>(() => {
    if (!canAll) return defaultIndustry;
    const saved = (searchParams.get('industry') || sessionStorage.getItem('supplier_overview_industry') || 'All') as string;
    return saved === 'Trading' || saved === 'Store' ? saved : 'All';
  });

  useEffect(() => {
    if (!canAll && industryType !== defaultIndustry) {
      setIndustryType(defaultIndustry);
    }
  }, [canAll, defaultIndustry, industryType]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(
    searchParams.get('supplierId') || sessionStorage.getItem('supplier_overview_supplier_id') || ''
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fetchType, setFetchType] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('EUR');

  // Annual Cards Summary Bar Chart Modal State
  const currentYear = new Date().getFullYear();
  const [isChartModalOpen, setIsChartModalOpen] = useState<boolean>(false);
  const [activeChartMetric, setActiveChartMetric] = useState<MetricType>('total_orders');

  const handleIndustryChange = (val: 'All' | 'Trading' | 'Store') => {
    setIndustryType(val);
    sessionStorage.setItem('supplier_overview_industry', val);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('industry', val);
      return next;
    }, { replace: true });
  };

  const handleSupplierChange = (val: string) => {
    setSelectedSupplierId(val);
    sessionStorage.setItem('supplier_overview_supplier_id', val);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('supplierId', val);
      return next;
    }, { replace: true });
  };

  const openChartModal = (metric: MetricType) => {
    setActiveChartMetric(metric);
    setIsChartModalOpen(true);
  };

  // Fetch Supplier Dropdown from API: /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownData, isLoading: isLoadingSuppliers } = useQuery({
    queryKey: ['supplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  // Fetch Supplier Details from API: POST /api/supplier-overview/details/
  // Fetch UOM Dropdown for resolving numeric UOM IDs in item summaries
  const { data: uomDropdownData } = useQuery({
    queryKey: ['uomDropdown'],
    queryFn: () => dropdownService.getUomDropdown(),
    staleTime: 10 * 60 * 1000,
  });

  const uomMap = useMemo(() => {
    const map: Record<string, string> = { '1': 'Kgs.', '2': 'Mtrs', '3': 'Pcs' };
    const list = Array.isArray(uomDropdownData)
      ? uomDropdownData
      : uomDropdownData?.data || uomDropdownData?.results || [];
    list.forEach((u: any) => {
      const id = u?.id ?? u?.uom_id;
      const name = u?.uom_name || u?.name || u?.label;
      if (id !== undefined && id !== null && name) {
        map[String(id)] = String(name).trim();
      }
    });
    return map;
  }, [uomDropdownData]);

  const { data: supplierDetailsData, isLoading: isLoadingDetails } = useQuery({
    queryKey: ['supplierOverviewDetails', selectedSupplierId, industryType],
    queryFn: () => dashboardService.getSupplierOverviewDetails({
      supplier_id: selectedSupplierId,
      industry_type: industryType.toLowerCase() as 'all' | 'trading' | 'store'
    }),
    enabled: !!selectedSupplierId && selectedSupplierId !== '0'
  });

  // Fetch Supplier Financials & KPI Cards from API: POST /api/supplier-overview/financials/
  const { data: supplierFinancialsData, isLoading: isLoadingFinancials } = useQuery({
    queryKey: ['supplierOverviewFinancials', selectedSupplierId, industryType],
    queryFn: () => dashboardService.getSupplierOverviewFinancials({
      supplier_id: selectedSupplierId,
      industry_type: industryType.toLowerCase() as 'all' | 'trading' | 'store'
    }),
    enabled: !!selectedSupplierId && selectedSupplierId !== '0',
    retry: 1
  });

  // Fetch Supplier Cards Summary & Monthly Breakdown from API: POST /api/supplier-overview/cards-summary/
  const { data: cardsSummaryData, isLoading: isLoadingCardsSummary } = useQuery({
    queryKey: ['supplierOverviewCardsSummary', selectedSupplierId, industryType, currentYear],
    queryFn: () => dashboardService.getSupplierOverviewCardsSummary({
      supplier_id: selectedSupplierId,
      industry_type: industryType.toLowerCase(),
      fromDate: `${currentYear}-01-01`,
      toDate: `${currentYear}-12-31`
    }),
    enabled: !!selectedSupplierId && selectedSupplierId !== '0',
    retry: 1
  });

  const formatCurrency = (val: number | string | undefined | null) => {
    const num = Number(val) || 0;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(num);
  };

  // Fetch Supplier PO Tree Flow from API: POST /api/supplier-overview/tree-flow/ OR POST /api/supplier-overview/po-search/
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [selectedSupplierId, industryType, debouncedSearchQuery, fetchType]);

  const { data: treeFlowData, isLoading: isLoadingTree } = useQuery({
    queryKey: ['supplierOverviewTreeFlow', selectedSupplierId, industryType, debouncedSearchQuery, fetchType, page, pageSize],
    queryFn: () => {
      if (debouncedSearchQuery.trim()) {
        return dashboardService.searchSupplierOverviewPO({
          supplier_id: selectedSupplierId,
          search_query: debouncedSearchQuery.trim(),
          industry_type: industryType.toLowerCase() as 'all' | 'trading' | 'store',
          fetch_type: fetchType,
          page,
          page_size: pageSize
        });
      }
      return dashboardService.getSupplierOverviewTreeFlow({
        supplier_id: selectedSupplierId,
        industry_type: industryType.toLowerCase() as 'all' | 'trading' | 'store',
        fetch_type: fetchType,
        page,
        page_size: pageSize
      });
    },
    enabled: !!selectedSupplierId && selectedSupplierId !== '0'
  });

  const supplierPOsList: SupplierPORecord[] = useMemo(() => {
    const rawData = Array.isArray(treeFlowData)
      ? treeFlowData
      : (treeFlowData?.data || treeFlowData?.results || []);

    if (Array.isArray(rawData) && rawData.length > 0) {
      // Deduplicate POs if backend returns duplicate rows for the same PO
      const mergedPOs: any[] = [];
      const seenPOMap = new Map<string, any>();

      for (const rawPO of rawData) {
        const poKey = `${rawPO.industry_type || rawPO.industry || rawPO.com_type || ''}-${rawPO.id || rawPO.document_no || rawPO.no}`;
        if (seenPOMap.has(poKey)) {
          const existing = seenPOMap.get(poKey);
          // Merge shipments if any
          if (Array.isArray(rawPO.shipments) && rawPO.shipments.length > 0) {
            const existingShipmentIds = new Set((existing.shipments || []).map((s: any) => String(s.id || s.document_no || s.no)));
            for (const s of rawPO.shipments) {
              const sKey = String(s.id || s.document_no || s.no);
              if (!existingShipmentIds.has(sKey)) {
                existingShipmentIds.add(sKey);
                existing.shipments.push(s);
              }
            }
          }
          // Merge items if any
          if (Array.isArray(rawPO.items) && rawPO.items.length > 0) {
            existing.items = [...(existing.items || []), ...rawPO.items];
          }
        } else {
          const copy = {
            ...rawPO,
            shipments: Array.isArray(rawPO.shipments) ? [...rawPO.shipments] : [],
            items: Array.isArray(rawPO.items) ? [...rawPO.items] : []
          };
          seenPOMap.set(poKey, copy);
          mergedPOs.push(copy);
        }
      }

      return mergedPOs.map((order: any, oIdx: number) => {
        const orderId = String(order.id || `po-${order.document_no || order.no || oIdx}`);
        const orderNo = order.document_no || order.no || `PO-${orderId}`;
        const orderDate = order.formatted_date || order.date || '-';
        const expectedDate = order.due_date || order.formatted_due_date || order.expectedDate || '-';
        const rawCount = Number(order.line_items_count) || (Array.isArray(order.items) ? order.items.length : 0);
        const formattedCount = rawCount > 0 ? (rawCount === 1 ? '1 Line Item' : `${rawCount} Line Items`) : '-';
        const itemSummary = order.item_summary || formattedCount;
        const resolveApprovalStatus = (rec: any, fallback: string) => {
          if (rec?.approvalflow === false) return 'Auto Approved';
          if (rec?.approvalstatus && String(rec.approvalstatus).trim()) return String(rec.approvalstatus).trim();
          return rec?.status || fallback;
        };

        const amount = typeof order.amount === 'number' ? order.amount.toLocaleString('en-IN') : String(order.amount || '0');
        const status = resolveApprovalStatus(order, 'Confirmed');
        const poIndustry = order.industry_type || order.industry || order.com_type;

        const shipments: SupplierShipmentRecord[] = (order.shipments || []).map((shp: any, sIdx: number) => {
          const shpId = String(shp.id || `shp-${orderId}-${sIdx}`);
          const shpNo = shp.document_no || shp.no || `SHP-${shpId}`;
          const shpDate = shp.formatted_date || shp.date || '-';
          const carrier = shp.carrier_info || shp.carrier || shp.transport_mode || '-';
          const trackingNo = shp.tracking_no || shp.trackingNo || '-';
          const vehicleNo = shp.vehicle_info || shp.vehicle_no || shp.vehicleNo || '-';
          const packages = shp.details || shp.packages || (shp.package_count ? `${shp.package_count} ${Number(shp.package_count) === 1 ? 'Package' : 'Packages'}` : '-');
          const details = shp.details || `${carrier !== '-' ? carrier : ''} ${vehicleNo !== '-' ? `• ${vehicleNo}` : ''}`.trim() || undefined;
          const shpAmount = typeof shp.amount === 'number' ? shp.amount.toLocaleString('en-IN') : String(shp.amount || '0');
          const shpStatus = shp.status || 'Received';
          const shpIndustry = shp.industry_type || shp.industry || poIndustry;

          const invoices: SupplierInvoiceRecord[] = (shp.invoices || []).map((inv: any, iIdx: number) => {
            const invId = String(inv.id || `inv-${shpId}-${iIdx}`);
            const invNo = inv.document_no || inv.no || `INV-${invId}`;
            const invDate = inv.formatted_date || inv.date || '-';
            const dueDate = inv.due_date || inv.dueDate || '-';
            const taxableAmount = typeof inv.taxable_amount === 'number' ? inv.taxable_amount.toLocaleString('en-IN') : String(inv.taxable_amount || inv.taxableAmount || '0');
            const gstAmount = typeof inv.gst_amount === 'number' ? inv.gst_amount.toLocaleString('en-IN') : String(inv.gst_amount || inv.gstAmount || '0');
            const invAmount = typeof inv.amount === 'number' ? inv.amount.toLocaleString('en-IN') : String(inv.amount || '0');
            const invDetails = inv.details || (taxableAmount !== '0' ? `Taxable: ₹ ${taxableAmount} • GST: ₹ ${gstAmount}` : undefined);
            const invStatus = inv.status || 'Approved';
            const invIndustry = inv.industry_type || inv.industry || shpIndustry;

            const payments: SupplierPaymentRecord[] = (inv.payments || []).map((pay: any, pIdx: number) => {
              const payId = String(pay.id || `pay-${invId}-${pIdx}`);
              const payNo = pay.document_no || pay.pay_no || pay.payNo || `PAY-${payId}`;
              const payDate = pay.formatted_date || pay.date || '-';
              const payAmount = typeof pay.amount === 'number' ? pay.amount.toLocaleString('en-IN') : String(pay.amount || '0');
              const mode = pay.payment_mode || pay.mode || 'Bank Transfer';
              const reference = pay.reference_no || pay.reference || pay.utr_no || '-';
              const bank = pay.bank_name || pay.bank || '-';
              const payDetails = pay.details || `Disbursed via ${mode}`;
              const payStatus = pay.status || 'Success';

              return {
                id: payId,
                payNo,
                date: payDate,
                amount: payAmount,
                amountFormatted: pay.amount_formatted,
                currencySymbol: pay.currency_symbol,
                mode,
                reference,
                bank,
                details: payDetails,
                status: payStatus,
              };
            });

            const invoiceItems = (inv.items && inv.items.length > 0)
              ? inv.items
              : [{
                  description: `${order.item_summary ? order.item_summary.split('\n')[0] : 'Supplier Goods Delivery'}`,
                  hsn: '520811',
                  qty: '1',
                  unit: 'Unit',
                  rate: invAmount,
                  taxRate: '5%',
                  amount: invAmount
                }];

            return {
              id: invId,
              no: invNo,
              date: invDate,
              dueDate,
              taxableAmount,
              gstAmount,
              amount: invAmount,
              amountFormatted: inv.amount_formatted,
              currencySymbol: inv.currency_symbol,
              details: invDetails,
              status: invStatus,
              industry_type: invIndustry,
              items: invoiceItems,
              payments,
            };
          });

          return {
            id: shpId,
            no: shpNo,
            date: shpDate,
            carrier,
            trackingNo,
            vehicleNo,
            packages,
            details,
            amount: shpAmount,
            amountFormatted: shp.amount_formatted,
            currencySymbol: shp.currency_symbol,
            status: shpStatus,
            industry_type: shpIndustry,
            invoices,
          };
        });

        const poItems = (order.items && order.items.length > 0)
          ? order.items
          : [{
              description: `${itemSummary.split('\n')[0]}`,
              hsn: '520811',
              qty: order.line_items_count || '1',
              unit: 'Unit',
              rate: amount,
              taxRate: '5%',
              amount: amount
            }];

        return {
          id: orderId,
          no: orderNo,
          date: orderDate,
          expectedDate,
          itemSummary,
          amount,
          amountFormatted: order.amount_formatted,
          currencySymbol: order.currency_symbol,
          status,
          industry_type: poIndustry,
          line_items_count: order.line_items_count,
          items: poItems,
          shipments,
        };
      });
    }

    return [];
  }, [treeFlowData]);

  const totalRecords = treeFlowData?.total_records
    ?? treeFlowData?.data?.total_records
    ?? treeFlowData?.count
    ?? treeFlowData?.data?.count
    ?? (Array.isArray(treeFlowData?.data) ? treeFlowData.data.length : undefined)
    ?? (Array.isArray(treeFlowData) ? treeFlowData.length : undefined)
    ?? (Array.isArray(treeFlowData?.results) ? treeFlowData.results.length : undefined)
    ?? supplierPOsList.length
    ?? 0;

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  // Safe numeric parser for string or number currency/amount/count values
  const parseNumericValue = (val: any): number => {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (typeof val === 'string') {
      const cleaned = val.replace(/[^0-9.-]/g, '').trim();
      const num = parseFloat(cleaned);
      return isNaN(num) ? 0 : num;
    }
    return 0;
  };

  // Helper to extract year and 0-indexed month from diverse date formats
  const parseRecordDate = (dateVal?: any): { year: number; month: number } | null => {
    if (!dateVal || dateVal === '-') return null;
    const str = String(dateVal).trim();
    if (!str) return null;

    // Try YYYY-MM-DD or YYYY/MM/DD
    const ymd = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymd) {
      const y = parseInt(ymd[1], 10);
      const m = parseInt(ymd[2], 10) - 1;
      if (m >= 0 && m <= 11) return { year: y, month: m };
    }

    // Try DD-MM-YYYY or DD/MM/YYYY
    const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmy) {
      const y = parseInt(dmy[3], 10);
      const m = parseInt(dmy[2], 10) - 1;
      if (m >= 0 && m <= 11) return { year: y, month: m };
    }

    // Try standard Date parsing
    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return { year: d.getFullYear(), month: d.getMonth() };
    }

    return null;
  };

  // Ground-truth KPI totals derived directly from the tree records to ensure consistency
  const treeKpiTotals = useMemo(() => {
    let totalPoAmount = 0;
    const poSet = new Set<string>();

    let totalShipmentAmount = 0;
    const shipmentSet = new Set<string>();

    let totalInvoiceAmount = 0;
    const invoiceSet = new Set<string>();

    let totalPaymentAmount = 0;
    const paymentSet = new Set<string>();

    supplierPOsList.forEach((po, pIdx) => {
      const poKey = String(po.id || po.no || `po-${pIdx}`);
      if (!poSet.has(poKey)) {
        poSet.add(poKey);
        totalPoAmount += parseNumericValue(po.amount);
      }

      (po.shipments || []).forEach((shp, sIdx) => {
        const shpKey = String(shp.id || shp.no || `shp-${poKey}-${sIdx}`);
        if (!shipmentSet.has(shpKey)) {
          shipmentSet.add(shpKey);
          totalShipmentAmount += parseNumericValue(shp.amount);
        }

        (shp.invoices || []).forEach((inv, iIdx) => {
          const invKey = String(inv.id || inv.no || `inv-${shpKey}-${iIdx}`);
          if (!invoiceSet.has(invKey)) {
            invoiceSet.add(invKey);
            totalInvoiceAmount += parseNumericValue(inv.amount);
          }

          (inv.payments || []).forEach((pay, payIdx) => {
            const payKey = String(pay.id || pay.payNo || pay.reference || `pay-${invKey}-${payIdx}`);
            if (!paymentSet.has(payKey)) {
              paymentSet.add(payKey);
              totalPaymentAmount += parseNumericValue(pay.amount);
            }
          });
        });
      });
    });

    const posCount = poSet.size;
    const shipmentsCount = shipmentSet.size;
    const invoicesCount = invoiceSet.size;
    const paymentsCount = paymentSet.size;

    // Cleared percentage
    let clearedPercentage = 0;
    if (totalInvoiceAmount > 0) {
      clearedPercentage = Math.min(100, Math.round((totalPaymentAmount / totalInvoiceAmount) * 100));
    } else if (totalPoAmount > 0) {
      clearedPercentage = Math.min(100, Math.round((totalPaymentAmount / totalPoAmount) * 100));
    } else if (totalPaymentAmount > 0) {
      clearedPercentage = 100;
    }

    // Outstanding payable
    let payableOutstanding = 0;
    if (totalInvoiceAmount > 0) {
      payableOutstanding = Math.max(0, totalInvoiceAmount - totalPaymentAmount);
    } else if (totalPoAmount > 0) {
      payableOutstanding = Math.max(0, totalPoAmount - totalPaymentAmount);
    }

    return {
      posCount,
      posAmount: totalPoAmount,
      shipmentsCount,
      shipmentsAmount: totalShipmentAmount,
      invoicesCount,
      invoicesAmount: totalInvoiceAmount,
      paymentsCount,
      paymentsAmount: totalPaymentAmount,
      clearedPercentage,
      payableOutstanding
    };
  }, [supplierPOsList]);

  const financials = useMemo(() => {
    const raw = supplierFinancialsData?.data || supplierFinancialsData;
    return raw?.data || raw;
  }, [supplierFinancialsData]);

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>(['EUR']);
    const rawSummary = cardsSummaryData?.data || cardsSummaryData;
    if (rawSummary?.currency) set.add(String(rawSummary.currency).toUpperCase());
    const cardsArray = Array.isArray(rawSummary?.cards) ? rawSummary.cards : [];
    cardsArray.forEach((c: any) => {
      (c?.currency_breakdown || []).forEach((b: any) => {
        if (b?.currency) set.add(String(b.currency).toUpperCase());
      });
      (c?.overdue_currency_breakdown || []).forEach((b: any) => {
        if (b?.currency) set.add(String(b.currency).toUpperCase());
      });
    });
    return Array.from(set);
  }, [cardsSummaryData]);

  // Merge backend KPI cards with ground-truth procurement tree records
  const kpiCards = useMemo(() => {
    const rawSummary = cardsSummaryData?.data || cardsSummaryData;
    const cardsArray = Array.isArray(rawSummary?.cards) ? rawSummary.cards : [];
    const summaryById: Record<string, any> = {};
    cardsArray.forEach((c: any) => {
      if (c?.id) summaryById[c.id] = c;
    });

    const getSymForCode = (code: string) => {
      const map: Record<string, string> = { EUR: '€', INR: '₹', USD: '$', GBP: '£', AED: 'AED' };
      return map[code] || code;
    };

    const applyCurrencyFilter = (card: any) => {
      if (!card || selectedCurrency === 'ALL') return card;
      const hasBreakdown = Array.isArray(card.currency_breakdown) || Array.isArray(card.overdue_currency_breakdown);
      if (!hasBreakdown) return card;

      const sym = getSymForCode(selectedCurrency);
      const breakdown = Array.isArray(card.currency_breakdown) ? card.currency_breakdown : [];
      const match = breakdown.find((b: any) => String(b?.currency || '').toUpperCase() === selectedCurrency);

      const overdueBreakdown = Array.isArray(card.overdue_currency_breakdown) ? card.overdue_currency_breakdown : null;
      const overdueMatch = overdueBreakdown?.find((b: any) => String(b?.currency || '').toUpperCase() === selectedCurrency);

      return {
        ...card,
        amount: match ? Number(match.raw_value ?? 0) : 0,
        amount_formatted: match ? match.formatted_value : `${sym} 0`,
        count: match && match.count !== undefined ? match.count : (match ? card.count : 0),
        ...(overdueBreakdown !== null ? {
          overdue_amount: overdueMatch ? Number(overdueMatch.raw_value ?? 0) : 0,
          overdue_amount_formatted: overdueMatch ? overdueMatch.formatted_value : `${sym} 0`,
        } : {}),
      };
    };

    const pickCard = (key: string) => {
      const sumCard = summaryById[key];
      const finCard = financials?.kpi_cards?.[key];
      let merged;
      if (sumCard && finCard) {
        merged = {
          ...finCard,
          ...sumCard,
          trend: sumCard.trend ?? sumCard.trend_percentage ?? finCard.trend,
        };
      } else if (sumCard) {
        merged = {
          ...sumCard,
          trend: sumCard.trend ?? sumCard.trend_percentage ?? 0,
        };
      } else {
        merged = finCard;
      }
      return applyCurrencyFilter(merged);
    };

    const apiCards = {
      total_pos: pickCard('total_pos'),
      inward_shipments: pickCard('inward_shipments'),
      vendor_invoices: pickCard('vendor_invoices'),
      payments_made: pickCard('payments_made'),
      payable_outstanding: pickCard('payable_outstanding'),
    };

    const mergeCard = (
      apiCard: any,
      treeCount: number,
      treeAmount: number,
      extraProps?: Record<string, any>
    ) => {
      if (apiCard?.amount_formatted !== undefined) {
        return { ...apiCard, ...extraProps };
      }

      const apiCount = Number(apiCard?.count) || 0;
      const apiAmount = Number(apiCard?.amount) || 0;

      // If API card has positive data, preserve API values while ensuring at least tree totals
      if (apiCount > 0 || apiAmount > 0) {
        return {
          ...apiCard,
          count: Math.max(apiCount, treeCount),
          amount: Math.max(apiAmount, treeAmount),
          ...extraProps
        };
      }

      // If API card has zero values or is missing, but tree has transaction records, use tree totals
      if (treeCount > 0 || treeAmount > 0) {
        return {
          count: treeCount,
          amount: treeAmount,
          trend: 0,
          ...extraProps
        };
      }

      // If neither has data
      return apiCard || { count: 0, amount: 0, trend: 0, ...extraProps };
    };

    const effectivePoCount = Math.max(treeKpiTotals.posCount, totalRecords);
    const total_pos = mergeCard(apiCards?.total_pos, effectivePoCount, treeKpiTotals.posAmount);
    const inward_shipments = mergeCard(apiCards?.inward_shipments, treeKpiTotals.shipmentsCount, treeKpiTotals.shipmentsAmount);
    const vendor_invoices = mergeCard(apiCards?.vendor_invoices, treeKpiTotals.invoicesCount, treeKpiTotals.invoicesAmount);

    // Payments Made
    const apiPayAmount = Number(apiCards?.payments_made?.amount) || 0;
    const apiPayCount = Number(apiCards?.payments_made?.count) || 0;
    let payments_made;
    if (apiCards?.payments_made?.amount_formatted !== undefined) {
      payments_made = {
        ...apiCards.payments_made,
        cleared_percentage: apiCards.payments_made.cleared_percentage ?? treeKpiTotals.clearedPercentage,
      };
    } else if (apiPayAmount > 0 || apiPayCount > 0) {
      payments_made = {
        ...apiCards?.payments_made,
        amount: Math.max(apiPayAmount, treeKpiTotals.paymentsAmount),
        count: Math.max(apiPayCount, treeKpiTotals.paymentsCount),
        cleared_percentage: apiCards?.payments_made?.cleared_percentage ?? treeKpiTotals.clearedPercentage
      };
    } else if (treeKpiTotals.paymentsCount > 0 || treeKpiTotals.paymentsAmount > 0) {
      payments_made = {
        amount: treeKpiTotals.paymentsAmount,
        count: treeKpiTotals.paymentsCount,
        cleared_percentage: treeKpiTotals.clearedPercentage,
        trend: 0
      };
    } else {
      payments_made = apiCards?.payments_made || { amount: 0, count: 0, cleared_percentage: 0, trend: 0 };
    }

    // Payable Outstanding
    const apiOutstanding = Number(apiCards?.payable_outstanding?.amount) || 0;
    let payable_outstanding;
    if (apiCards?.payable_outstanding?.amount_formatted || apiOutstanding > 0) {
      payable_outstanding = apiCards.payable_outstanding;
    } else if (treeKpiTotals.payableOutstanding > 0) {
      payable_outstanding = {
        amount: treeKpiTotals.payableOutstanding,
        overdue_amount: apiCards?.payable_outstanding?.overdue_amount ?? 0,
        trend: 0
      };
    } else {
      payable_outstanding = apiCards?.payable_outstanding || { amount: 0, overdue_amount: 0, trend: 0 };
    }

    return {
      total_pos,
      inward_shipments,
      vendor_invoices,
      payments_made,
      payable_outstanding
    };
  }, [financials, cardsSummaryData, treeKpiTotals, totalRecords, selectedCurrency]);

  // Derived monthly breakdown with tree data fallback
  const monthlyBreakdown = useMemo(() => {
    const raw = cardsSummaryData?.data || cardsSummaryData;
    const apiBreakdown = raw?.monthly_creation_breakdown || raw?.data?.monthly_creation_breakdown || [];

    // Check if API breakdown contains any actual non-zero activity
    const apiHasData = Array.isArray(apiBreakdown) && apiBreakdown.some((item: any) => {
      const pCnt = Number(item?.pos?.count ?? item?.orders?.count ?? 0);
      const pAmt = Number(item?.pos?.amount ?? item?.orders?.amount ?? 0);
      const sCnt = Number(item?.inward_shipments?.count ?? item?.shipments?.count ?? 0);
      const sAmt = Number(item?.inward_shipments?.amount ?? item?.shipments?.amount ?? 0);
      const iCnt = Number(item?.vendor_invoices?.count ?? item?.invoices?.count ?? 0);
      const iAmt = Number(item?.vendor_invoices?.amount ?? item?.invoices?.amount ?? 0);
      const payAmt = Number(item?.payments_made?.amount ?? item?.payments?.amount ?? 0);
      return (pCnt > 0 || pAmt > 0 || sCnt > 0 || sAmt > 0 || iCnt > 0 || iAmt > 0 || payAmt > 0);
    });

    let effectiveBreakdown: any[];
    if (apiHasData) {
      effectiveBreakdown = apiBreakdown;
    } else {
      // If API breakdown is missing or all zeros, synthesize monthly breakdown from tree records
      const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthsData = MONTH_NAMES.map((mName, idx) => ({
        month: mName,
        month_key: `${currentYear}-${String(idx + 1).padStart(2, '0')}`,
        pos: { count: 0, amount: 0 },
        inward_shipments: { count: 0, amount: 0 },
        vendor_invoices: { count: 0, amount: 0 },
        payments_made: { count: 0, amount: 0 },
        payable_outstanding: { amount: 0 }
      }));

      const poSet = new Set<string>();
      const shpSet = new Set<string>();
      const invSet = new Set<string>();
      const paySet = new Set<string>();

      supplierPOsList.forEach((po, pIdx) => {
        const poKey = String(po.id || po.no || `po-${pIdx}`);
        if (!poSet.has(poKey)) {
          poSet.add(poKey);
          const ym = parseRecordDate(po.date);
          if (ym && ym.year === currentYear && ym.month >= 0 && ym.month <= 11) {
            monthsData[ym.month].pos.count += 1;
            monthsData[ym.month].pos.amount += parseNumericValue(po.amount);
          }
        }

        (po.shipments || []).forEach((shp, sIdx) => {
          const shpKey = String(shp.id || shp.no || `shp-${poKey}-${sIdx}`);
          if (!shpSet.has(shpKey)) {
            shpSet.add(shpKey);
            const ym = parseRecordDate(shp.date);
            if (ym && ym.year === currentYear && ym.month >= 0 && ym.month <= 11) {
              monthsData[ym.month].inward_shipments.count += 1;
              monthsData[ym.month].inward_shipments.amount += parseNumericValue(shp.amount);
            }
          }

          (shp.invoices || []).forEach((inv, iIdx) => {
            const invKey = String(inv.id || inv.no || `inv-${shpKey}-${iIdx}`);
            if (!invSet.has(invKey)) {
              invSet.add(invKey);
              const ym = parseRecordDate(inv.date);
              if (ym && ym.year === currentYear && ym.month >= 0 && ym.month <= 11) {
                monthsData[ym.month].vendor_invoices.count += 1;
                monthsData[ym.month].vendor_invoices.amount += parseNumericValue(inv.amount);
              }
            }

            (inv.payments || []).forEach((pay, payIdx) => {
              const payKey = String(pay.id || pay.payNo || pay.reference || `pay-${invKey}-${payIdx}`);
              if (!paySet.has(payKey)) {
                paySet.add(payKey);
                const ym = parseRecordDate(pay.date);
                if (ym && ym.year === currentYear && ym.month >= 0 && ym.month <= 11) {
                  monthsData[ym.month].payments_made.count += 1;
                  monthsData[ym.month].payments_made.amount += parseNumericValue(pay.amount);
                }
              }
            });
          });
        });
      });

      // Compute monthly payable outstanding
      monthsData.forEach(m => {
        m.payable_outstanding.amount = Math.max(0, m.vendor_invoices.amount - m.payments_made.amount);
      });
      effectiveBreakdown = monthsData;
    }

    const isPayZero = (Number(kpiCards?.payments_made?.count) || 0) <= 0 || (Number(kpiCards?.payments_made?.amount) || 0) <= 0;
    const isInvZero = (Number(kpiCards?.vendor_invoices?.count) || 0) <= 0 || (Number(kpiCards?.vendor_invoices?.amount) || 0) <= 0;
    const isShpZero = (Number(kpiCards?.inward_shipments?.count) || 0) <= 0 || (Number(kpiCards?.inward_shipments?.amount) || 0) <= 0;
    const isPoZero = (Number(kpiCards?.total_pos?.count) || 0) <= 0 || (Number(kpiCards?.total_pos?.amount) || 0) <= 0;

    return effectiveBreakdown.map((item: any) => {
      const sanitized = { ...item };
      if (isPayZero) {
        sanitized.payments_made = { count: 0, amount: 0 };
        if (sanitized.payments) sanitized.payments = { count: 0, amount: 0 };
        if (sanitized.disbursements) sanitized.disbursements = { count: 0, amount: 0 };
      }
      if (isInvZero) {
        sanitized.vendor_invoices = { count: 0, amount: 0 };
        if (sanitized.invoices) sanitized.invoices = { count: 0, amount: 0 };
      }
      if (isShpZero) {
        sanitized.inward_shipments = { count: 0, amount: 0 };
        if (sanitized.shipments) sanitized.shipments = { count: 0, amount: 0 };
      }
      if (isPoZero) {
        sanitized.pos = { count: 0, amount: 0 };
        if (sanitized.orders) sanitized.orders = { count: 0, amount: 0 };
      }
      return sanitized;
    });
  }, [cardsSummaryData, supplierPOsList, currentYear, kpiCards]);

  // Helper to determine the exact industry branch ('trading' | 'store')
  const getEffectiveIndustry = (item?: any): 'trading' | 'store' => {
    const ind = (item?.industry_type || item?.industry || item?.com_type || item?.module || item?.type || (industryType !== 'All' ? industryType : 'trading')).toLowerCase();
    if (ind.includes('store')) return 'store';
    return 'trading';
  };

  // Helper to extract clean product summary without raw backend "(s)" count suffix
  // and resolve numeric UOM IDs (e.g. "(1,000 2)" -> "(Qty: 1,000 Mtrs)")
  const getCleanItemSummary = (summary?: string) => {
    if (!summary || summary.trim() === '' || summary === '-') return '-';
    let cleaned = summary.replace(/\s*,?\s*\d+\s*Line\s*Item(\(s\)|s)?\s*$/i, '').trim();
    cleaned = cleaned.replace(/\((\s*[\d,]+(?:\.\d+)?)\s+(\d+)\s*\)/g, (_m, qty, uomId) => {
      const uomName = uomMap[String(uomId)] || String(uomId);
      return `(Qty: ${qty.trim()} ${uomName})`;
    });
    return cleaned || summary;
  };

  // Helper to get grammatically correct line item count string
  const getLineItemsLabel = (item: { line_items_count?: number; items?: any[]; itemSummary?: string; item_summary?: string }) => {
    let count = Number(item.line_items_count) || (Array.isArray(item.items) && item.items.length > 0 ? item.items.length : 0);
    if (!count) {
      const raw = item.itemSummary || item.item_summary || '';
      const match = raw.match(/(\d+)\s*Line\s*Item/i);
      if (match) {
        count = parseInt(match[1], 10);
      }
    }
    if (!count) count = 1;
    return count === 1 ? '1 Line Item' : `${count} Line Items`;
  };

  // Dedicated Print Page Navigation Handlers for Supplier
  const isNumericId = (val: any) => /^\d+$/.test(String(val ?? '').trim());

  const appendCurrencyParam = (url: string, item?: any) => {
    const sym = item?.currencySymbol;
    return sym ? `${url}?currency=${encodeURIComponent(sym)}` : url;
  };

  const handlePrintPO = (po: SupplierPORecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isNumericId(po?.id)) return;
    const ind = getEffectiveIndustry(po);
    const base = ind === 'store'
      ? `/store/purchase-order/print/${po.id}`
      : `/trading/supplier-po/print/${po.id}`;
    navigate(appendCurrencyParam(base, po));
  };

  const handlePrintShipment = (po: SupplierPORecord, shipment: SupplierShipmentRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const ind = getEffectiveIndustry(shipment || po);
    const base = ind === 'store'
      ? `/store/shipment/print/${shipment.id}`
      : `/trading/shipment-details/print-debit-note/${shipment.id}`;
    navigate(appendCurrencyParam(base, shipment || po));
  };

  const handlePrintInvoice = (po: SupplierPORecord, shipment: SupplierShipmentRecord, invoice: SupplierInvoiceRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const ind = getEffectiveIndustry(invoice || shipment || po);
    const base = ind === 'store'
      ? `/store/invoice-one-many/print/${invoice.id}`
      : `/trading/invoice-one-one/print/${invoice.id}`;
    navigate(appendCurrencyParam(base, invoice || shipment || po));
  };

  const supplierList = useMemo(() => {
    const rawList = Array.isArray(supplierDropdownData)
      ? supplierDropdownData
      : (supplierDropdownData?.data || supplierDropdownData?.results || supplierDropdownData?.data?.results || []);

    if (rawList.length > 0) {
      return rawList.map((s: any, idx: number) => {
        const id = String(s.value !== undefined && s.value !== null ? s.value : (s.id !== undefined && s.id !== null ? s.id : idx));
        const name = s.label || s.com_displayname || s.com_name || s.display_name || s.s_company_name || s.supplier_name || s.name || `Supplier #${id}`;
        const code = s.com_code || s.code || `SUP-${id}`;
        const city = s.com_city || s.city || '-';
        const state = s.com_state || s.state || '-';
        const country = s.com_country_name || (typeof s.com_country === 'string' ? s.com_country : '') || s.country || 'India';
        const phone = s.com_phone || s.com_mobile || s.phone || '-';
        const email = s.com_email || s.email || '-';
        const web = s.com_website || s.web || '-';
        const gst = s.com_ustid || s.com_gst || s.gst || '-';
        const pan = s.com_pan || s.pan || '-';
        const contactName = s.primary_contact?.name || s.contactName || (s.first_name ? `${s.first_name} ${s.last_name || ''}`.trim() : '-');
        const contactDesig = s.primary_contact?.designation || s.contactDesig || s.job_title || '-';
        const type = s.com_type || s.type || industryType;

        return {
          id,
          name,
          code,
          type,
          city,
          state,
          country,
          phone,
          email,
          web,
          gst,
          pan,
          contactName,
          contactDesig,
          logo: s.logo || s.logo_url || s.com_logo || s.company_logo || s.image || s.avatar || null,
          raw: s
        };
      });
    }

    return [];
  }, [supplierDropdownData, industryType]);

  useEffect(() => {
    if (supplierList.length > 0) {
      const targetId = selectedSupplierId || searchParams.get('supplierId') || sessionStorage.getItem('supplier_overview_supplier_id');
      const exists = supplierList.some(s => String(s.id) === String(targetId));
      if (exists && targetId) {
        if (selectedSupplierId !== targetId) {
          setSelectedSupplierId(targetId);
        }
      } else if (!selectedSupplierId && supplierList[0]?.id) {
        setSelectedSupplierId(supplierList[0].id);
        sessionStorage.setItem('supplier_overview_supplier_id', supplierList[0].id);
        setSearchParams(prev => {
          const next = new URLSearchParams(prev);
          next.set('supplierId', supplierList[0].id);
          return next;
        }, { replace: true });
      }
    }
  }, [supplierList]);

  // Expanded Tree State
  const [expandedPOs, setExpandedPOs] = useState<Record<string, boolean>>({});
  const [expandedShipments, setExpandedShipments] = useState<Record<string, boolean>>({});
  const [expandedInvoices, setExpandedInvoices] = useState<Record<string, boolean>>({});

  // Auto-expand POs and child nodes when supplierPOsList arrives or when filter pills are selected
  useEffect(() => {
    if (supplierPOsList.length > 0) {
      const newExpPOs: Record<string, boolean> = {};
      const newExpShps: Record<string, boolean> = {};
      const newExpInvs: Record<string, boolean> = {};

      supplierPOsList.forEach((po, idx) => {
        // Expand POs that have shipments, or the first PO
        if (po.shipments.length > 0 || idx === 0) {
          newExpPOs[po.id] = true;
        }

        po.shipments.forEach((shp) => {
          if (fetchType === 'shipment' || fetchType === 'invoice' || fetchType === 'payment' || idx === 0) {
            newExpShps[shp.id] = true;
          }
          if (fetchType === 'invoice' || fetchType === 'payment' || idx === 0) {
            (shp.invoices || []).forEach((inv) => {
              newExpInvs[inv.id] = true;
            });
          }
        });
      });

      setExpandedPOs(newExpPOs);
      setExpandedShipments(newExpShps);
      setExpandedInvoices(newExpInvs);
    }
  }, [supplierPOsList, fetchType]);

  // PDF Preview Modal State
  const [pdfPreviewData, setPdfPreviewData] = useState<DocumentPreviewData | null>(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  // Detail Summary Dialog & Table Horizontal Scroll State
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [detailModalData, setDetailModalData] = useState<{
    type: string;
    docNo: string;
    date: string;
    summary: string;
    meta: string;
    amount: string;
    status: string;
    poId?: string;
    industryType?: string;
    currencySymbol?: string;
    items?: Array<{
      description: string;
      qty: number | string;
      uom?: string;
      unit?: string;
      hsn?: string;
      price?: number | string;
      rate?: number | string;
      amount?: number | string;
    }>;
  } | null>(null);

  const hasPricedItems = useMemo(() => {
    const items = detailModalData?.items || [];
    return items.some(
      (it) => it.unit !== 'Unit' && it.hsn !== '520811' && (it.price !== undefined || it.rate !== undefined)
    );
  }, [detailModalData]);

  const { data: fetchedPODetailRes, isFetching: isFetchingPODetail } = useQuery({
    queryKey: ['supplierOverviewPODetail', detailModalData?.poId, detailModalData?.industryType],
    queryFn: async () => {
      const id = detailModalData?.poId;
      if (!id) return null;
      const isStore = String(detailModalData?.industryType || '').toLowerCase() === 'store';
      const url = isStore
        ? `/api/storeapp/tblpurchaseorderheaderstore/?id=${id}`
        : `/api/tradingapp/tblpurchaseorderheadertrading/?id=${id}`;
      return apiClient.get<any>(url);
    },
    enabled:
      !!detailModalData &&
      detailModalData.type === 'Purchase Order' &&
      /^\d+$/.test(String(detailModalData.poId || '').trim()) &&
      !hasPricedItems,
    staleTime: 5 * 60 * 1000,
  });

  const fetchedPODetail = useMemo(() => {
    if (!fetchedPODetailRes) return null;
    const d = fetchedPODetailRes?.data !== undefined ? fetchedPODetailRes.data : fetchedPODetailRes;
    if (d && typeof d === 'object' && Array.isArray(d.results)) return d.results[0] || null;
    if (Array.isArray(d)) return d[0] || null;
    return d;
  }, [fetchedPODetailRes]);

  const scrollTableHorizontally = (direction: 'left' | 'right') => {
    if (!tableScrollRef.current) return;
    const offset = direction === 'left' ? -280 : 280;
    tableScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const renderSummaryCell = (payload: {
    type: string;
    docNo: string;
    date: string;
    summary: string;
    meta: string;
    amount: string;
    status: string;
    poId?: string;
    industryType?: string;
    currencySymbol?: string;
    items?: Array<{
      description: string;
      qty: number | string;
      uom?: string;
      unit?: string;
      hsn?: string;
      price?: number | string;
      rate?: number | string;
      amount?: number | string;
    }>;
    summaryClassName?: string;
  }) => {
    const cleanSummary = (payload.summary || '-').trim();
    const isLong = cleanSummary.length > 48;

    return (
      <TooltipProvider delay={200}>
        <Tooltip>
          <TooltipTrigger
            render={
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailModalData(payload);
                }}
                className="group max-w-[260px] cursor-pointer rounded-md px-1.5 py-1 -mx-1.5 -my-1 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors"
              />
            }
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={cn(
                  "truncate font-medium text-slate-800 dark:text-slate-200 block",
                  payload.summaryClassName
                )}
              >
                {cleanSummary}
              </span>
              {isLong && (
                <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0 opacity-75 group-hover:opacity-100" />
              )}
            </div>
            <div className="text-[10px] text-slate-500 truncate mt-0.5">
              {payload.meta}
            </div>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-sm text-xs leading-relaxed break-words">
            <p className="font-semibold mb-0.5">{payload.type} &bull; {payload.docNo}</p>
            <p>{cleanSummary}</p>
            <p className="text-[10px] opacity-80 mt-1">Click to open full details</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const selectedSupplier = useMemo(() => {
    const fromDropdown = supplierList.find(s => String(s.id) === String(selectedSupplierId));
    const details = supplierDetailsData?.data || supplierDetailsData;

    if (details && (details.id || details.name || details.display_name)) {
      return {
        id: String(details.id || selectedSupplierId),
        name: details.display_name || details.name || fromDropdown?.name || (selectedSupplierId ? `Supplier #${selectedSupplierId}` : ''),
        code: details.supplier_code || fromDropdown?.code || (selectedSupplierId ? `SUP-${selectedSupplierId}` : '-'),
        type: details.supplier_type || fromDropdown?.type || industryType,
        address: details.address || (fromDropdown ? `${fromDropdown.city}, ${fromDropdown.state}, ${fromDropdown.country}` : '-'),
        city: fromDropdown?.city || '-',
        state: fromDropdown?.state || '-',
        country: fromDropdown?.country || 'India',
        phone: details.phone || fromDropdown?.phone || '-',
        email: details.email || fromDropdown?.email || '-',
        web: fromDropdown?.web || '-',
        gst: details.gst_no || fromDropdown?.gst || '-',
        pan: details.pan_no || fromDropdown?.pan || '-',
        contactName: details.primary_contact || fromDropdown?.contactName || '-',
        contactDesig: details.designation || fromDropdown?.contactDesig || '-',
        status: details.status || 'Active',
        logo: details.logo || details.logo_url || details.com_logo || details.company_logo || details.image || details.avatar || fromDropdown?.logo || null,
        raw: details
      };
    }

    return fromDropdown || null;
  }, [supplierDetailsData, supplierList, selectedSupplierId, industryType]);

  const togglePO = (poId: string) => {
    setExpandedPOs(prev => ({ ...prev, [poId]: !prev[poId] }));
  };

  const toggleShipment = (shpId: string) => {
    setExpandedShipments(prev => ({ ...prev, [shpId]: !prev[shpId] }));
  };

  const toggleInvoice = (invId: string) => {
    setExpandedInvoices(prev => ({ ...prev, [invId]: !prev[invId] }));
  };

  const handleExpandAll = () => {
    const allPOs: Record<string, boolean> = {};
    const allShipments: Record<string, boolean> = {};
    const allInvoices: Record<string, boolean> = {};

    supplierPOsList.forEach(po => {
      allPOs[po.id] = true;
      (po.shipments || []).forEach(shp => {
        allShipments[shp.id] = true;
        (shp.invoices || []).forEach(inv => {
          allInvoices[inv.id] = true;
        });
      });
    });

    setExpandedPOs(allPOs);
    setExpandedShipments(allShipments);
    setExpandedInvoices(allInvoices);
  };

  const handleCollapseAll = () => {
    setExpandedPOs({});
    setExpandedShipments({});
    setExpandedInvoices({});
  };

  // Document PDF preview openers
  const openPOPdf = (po: SupplierPORecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!selectedSupplier) return;

    const ind = getEffectiveIndustry(po);
    const printUrl = ind === 'store'
      ? `/store/purchase-order/print/${po.id}`
      : `/trading/supplier-po/print/${po.id}`;

    setPdfPreviewData({
      type: 'po',
      title: 'Purchase Order to Vendor',
      docNo: po.no,
      printUrl,
      date: po.date,
      dueDate: po.expectedDate,
      status: po.status,
      party: {
        name: selectedSupplier.name,
        code: selectedSupplier.code,
        type: selectedSupplier.type,
        address: selectedSupplier.address || '-',
        city: selectedSupplier.city,
        state: selectedSupplier.state,
        country: selectedSupplier.country,
        gst: selectedSupplier.gst,
        pan: selectedSupplier.pan,
        phone: selectedSupplier.phone,
        email: selectedSupplier.email,
        contactPerson: selectedSupplier.contactName,
      },
      metadata: [
        { label: 'Expected Delivery', value: po.expectedDate || '-' },
        { label: 'PO Status', value: po.status || '-' },
      ],
      items: po.items.map((it, idx) => ({
        srNo: idx + 1,
        description: it.description,
        hsn: it.hsn,
        qty: it.qty,
        unit: it.unit,
        rate: it.rate,
        taxRate: it.taxRate,
        amount: it.amount,
      })),
      subtotal: po.amount,
      grandTotal: po.amount,
      amountInWords: `Rupees ${po.amount} Only`,
    });
    setIsPdfModalOpen(true);
  };

  const openShipmentPdf = (po: SupplierPORecord, shipment: SupplierShipmentRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!selectedSupplier) return;

    const ind = getEffectiveIndustry(shipment || po);
    const printUrl = ind === 'store'
      ? `/store/shipment/print/${shipment.id}`
      : `/trading/shipment-details/print-debit-note/${shipment.id}`;

    setPdfPreviewData({
      type: 'shipment',
      title: 'Inward Delivery & Goods Receipt (GRN)',
      docNo: shipment.no,
      printUrl,
      date: shipment.date,
      referenceNo: po.no,
      status: shipment.status,
      party: {
        name: selectedSupplier.name,
        code: selectedSupplier.code,
        address: selectedSupplier.address || '-',
        city: selectedSupplier.city,
        state: selectedSupplier.state,
        country: selectedSupplier.country,
        gst: selectedSupplier.gst,
        pan: selectedSupplier.pan,
        phone: selectedSupplier.phone,
        email: selectedSupplier.email,
        contactPerson: selectedSupplier.contactName,
      },
      metadata: [
        { label: 'PO Ref', value: po.no },
        { label: 'Carrier', value: shipment.carrier },
        { label: 'AWB / Tracking', value: shipment.trackingNo },
        { label: 'Vehicle No', value: shipment.vehicleNo },
        { label: 'Packages', value: shipment.packages },
      ],
      items: po.items.slice(0, 1).map((it, idx) => ({
        srNo: idx + 1,
        description: it.description,
        hsn: it.hsn,
        qty: it.qty,
        unit: it.unit,
        rate: it.rate,
        taxRate: it.taxRate,
        amount: shipment.amount,
      })),
      subtotal: shipment.amount,
      grandTotal: shipment.amount,
      amountInWords: `Rupees ${shipment.amount} Only`,
    });
    setIsPdfModalOpen(true);
  };

  const openInvoicePdf = (po: SupplierPORecord, shipment: SupplierShipmentRecord, invoice: SupplierInvoiceRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!selectedSupplier) return;

    const ind = getEffectiveIndustry(invoice || shipment || po);
    const printUrl = ind === 'store'
      ? `/store/invoice-one-many/print/${invoice.id}`
      : `/trading/invoice-one-one/print/${invoice.id}`;

    setPdfPreviewData({
      type: 'invoice',
      title: 'Supplier Tax Invoice',
      docNo: invoice.no,
      printUrl,
      date: invoice.date,
      dueDate: invoice.dueDate,
      referenceNo: `${po.no} / ${shipment.no}`,
      status: invoice.status,
      party: {
        name: selectedSupplier.name,
        code: selectedSupplier.code,
        address: selectedSupplier.address || '-',
        city: selectedSupplier.city,
        state: selectedSupplier.state,
        country: selectedSupplier.country,
        gst: selectedSupplier.gst,
        pan: selectedSupplier.pan,
        phone: selectedSupplier.phone,
        email: selectedSupplier.email,
        contactPerson: selectedSupplier.contactName,
      },
      metadata: [
        { label: 'PO No', value: po.no },
        { label: 'GRN No', value: shipment.no },
        { label: 'Due Date', value: invoice.dueDate || '-' },
        { label: 'Status', value: invoice.status || '-' },
      ],
      items: invoice.items.map((it, idx) => ({
        srNo: idx + 1,
        description: it.description,
        hsn: it.hsn,
        qty: it.qty,
        unit: it.unit,
        rate: it.rate,
        taxRate: it.taxRate,
        amount: it.amount,
      })),
      subtotal: invoice.taxableAmount,
      taxBreakdown: [
        { label: 'CGST (2.5%)', amount: (parseFloat(invoice.gstAmount.replace(/,/g, '')) / 2 || 0).toLocaleString() },
        { label: 'SGST (2.5%)', amount: (parseFloat(invoice.gstAmount.replace(/,/g, '')) / 2 || 0).toLocaleString() },
      ],
      grandTotal: invoice.amount,
      amountInWords: `Rupees ${invoice.amount} Only`,
    });
    setIsPdfModalOpen(true);
  };

  const openPaymentPdf = (po: SupplierPORecord, invoice: SupplierInvoiceRecord, payment: SupplierPaymentRecord, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!selectedSupplier) return;

    const payAmtNum = parseFloat(String(payment.amount).replace(/,/g, '')) || 0;
    const formattedAmount = payAmtNum.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    setPdfPreviewData({
      type: 'payment',
      title: 'RECEIPT',
      docNo: payment.payNo,
      currencySymbol: (payment as any).currencySymbol || (invoice as any).currencySymbol || (po as any).currencySymbol,
      date: payment.date,
      referenceNo: invoice.no,
      status: payment.status,
      party: {
        name: selectedSupplier.name,
        code: selectedSupplier.code,
        address: selectedSupplier.address || 'No. 45, Green Park Road, Chennai - 600 028, Tamil Nadu, India',
        city: selectedSupplier.city,
        state: selectedSupplier.state,
        country: selectedSupplier.country,
        gst: selectedSupplier.gst && selectedSupplier.gst !== '-' ? selectedSupplier.gst : '33AABCA9876D1Z2',
        pan: selectedSupplier.pan,
        phone: selectedSupplier.phone,
        email: selectedSupplier.email,
        contactPerson: selectedSupplier.contactName,
      },
      metadata: [
        { label: 'Invoice No', value: invoice.no },
        { label: 'Invoice Date', value: invoice.date },
        { label: 'Reference', value: po.no },
        { label: 'Due Date', value: invoice.dueDate && invoice.dueDate !== '-' ? invoice.dueDate : invoice.date },
        { label: 'Payment Mode', value: payment.mode },
        { label: 'Bank Name', value: payment.bank },
        { label: 'Reference No', value: payment.reference },
      ],
      paymentDetails: {
        invoiceNo: invoice.no,
        invoiceDate: invoice.date,
        orderNo: po.no,
        dueDate: invoice.dueDate && invoice.dueDate !== '-' ? invoice.dueDate : invoice.date,
        paymentMode: payment.mode,
        referenceNo: payment.reference,
        bankName: payment.bank && payment.bank !== '-' ? payment.bank : 'HDFC Bank',
        accountNo: '50200012345678',
        ifsc: 'HDFC0001234',
      },
      items: [
        {
          srNo: 1,
          description: `Payment towards Invoice No. ${invoice.no}`,
          hsn: '998311',
          qty: '1',
          unit: 'Txn',
          rate: formattedAmount,
          taxRate: '0%',
          amount: formattedAmount,
        }
      ],
      subtotal: formattedAmount,
      grandTotal: formattedAmount,
      amountInWords: numberToIndianWords(payAmtNum),
    });
    setIsPdfModalOpen(true);
  };

  // Filter POs based on search query & status
  const filteredPOs = supplierPOsList.filter(po => {
    const matchesSearch =
      po.no.toLowerCase().includes(searchQuery.toLowerCase()) ||
      po.itemSummary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      po.shipments.some(s =>
        s.no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.invoices.some(i => i.no.toLowerCase().includes(searchQuery.toLowerCase()))
      );

    const matchesStatus =
      statusFilter === 'ALL' ||
      po.status.toUpperCase() === statusFilter.toUpperCase() ||
      po.shipments.some(s => s.status.toUpperCase() === statusFilter.toUpperCase()) ||
      po.shipments.some(s => s.invoices.some(i => i.status.toUpperCase() === statusFilter.toUpperCase()));

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="flex-1 space-y-4 w-full">
      {/* Header & Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList className="dark:text-slate-400">
            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage className="dark:text-slate-300">Supplier Overview</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-4 mt-2">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-sm">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Supplier 360° Overview</h1>
            <p className="text-muted-foreground text-xs md:text-sm">Manage vendor relationships and track complete PO-to-Disbursement lifecycle trees.</p>
          </div>
        </div>

        {/* Dropdowns Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Industry Type Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider hidden sm:inline">Industry:</span>
            <Select value={industryType} onValueChange={handleIndustryChange}>
              <SelectTrigger className="w-full sm:w-32.5 h-9 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-xs font-semibold shadow-sm rounded-lg">
                <SelectValue placeholder="Industry Type" />
              </SelectTrigger>
              <SelectContent>
                {canAll && <SelectItem value="All" className="text-xs font-semibold">All</SelectItem>}
                {canTrading && <SelectItem value="Trading" className="text-xs font-semibold">Trading</SelectItem>}
                {canStore && <SelectItem value="Store" className="text-xs font-semibold">Store</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          {/* Supplier Selector */}
          <div className="w-full sm:w-[320px]">
            <CustomSearchSelect
              options={supplierList.map(s => ({ label: s.name, value: s.id }))}
              value={selectedSupplierId}
              onChange={handleSupplierChange}
              placeholder={isLoadingSuppliers ? "Loading suppliers..." : "Select a supplier..."}
              className="w-full bg-white dark:bg-slate-900 shadow-sm font-medium"
            />
          </div>
        </div>
      </div>

      {selectedSupplier && (
        <div className="animate-in fade-in slide-in-from-bottom-3 duration-500 space-y-4">
          
          {/* Supplier Header Info Card */}
          <div className="bg-white dark:bg-slate-900 border rounded-xl p-5 shadow-sm">
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex items-start gap-4 lg:w-[35%]">
                <CompanyLogoBadge
                  logo={selectedSupplier.logo}
                  name={selectedSupplier.name}
                  variant="indigo"
                  icon={Building2}
                />

                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">{selectedSupplier.name}</h2>
                    <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold rounded">{selectedSupplier.type || industryType}</span>
                    <span className={`px-2 py-0.5 border text-[10px] font-bold rounded ${selectedSupplier.status?.toLowerCase() === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-700 border-slate-200'}`}>{selectedSupplier.status || 'Active Vendor'}</span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">{selectedSupplier.type || industryType} Supplier &bull; Code: {selectedSupplier.code}</p>

                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 font-medium pt-1">
                    <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" /> <span className="line-clamp-2">{selectedSupplier.address || `${selectedSupplier.city}, ${selectedSupplier.state}, ${selectedSupplier.country}`}</span></div>
                    <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedSupplier.phone}</div>
                    <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400"><Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" /> {selectedSupplier.email}</div>
                  </div>
                </div>
              </div>

              <div className="hidden lg:block w-px bg-slate-200 dark:bg-slate-800 my-1"></div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2 bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-[90px_1fr] gap-1"><span className="text-slate-500">UstId</span><span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">: {selectedSupplier.gst}</span></div>
                  <div className="grid grid-cols-[90px_1fr] gap-1"><span className="text-slate-500">Tax No</span><span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">: {selectedSupplier.pan}</span></div>
                  <div className="grid grid-cols-[90px_1fr] gap-1"><span className="text-slate-500">Website</span><span className="font-medium text-blue-600">: {selectedSupplier.web}</span></div>
                </div>
                <div className="space-y-2 bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-[100px_1fr] gap-1"><span className="text-slate-500">Primary Contact</span><span className="font-semibold text-slate-800 dark:text-slate-200">: {selectedSupplier.contactName}</span></div>
                  <div className="grid grid-cols-[100px_1fr] gap-1"><span className="text-slate-500">Designation</span><span className="font-medium text-slate-700 dark:text-slate-300">: {selectedSupplier.contactDesig}</span></div>
                  <div className="grid grid-cols-[100px_1fr] gap-1"><span className="text-slate-500">Contact Phone</span><span className="font-medium text-slate-700 dark:text-slate-300">: {selectedSupplier.phone}</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Metrics Row */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {/* Card 1: Total POs */}
            <div className="bg-white dark:bg-slate-900 border p-3.5 rounded-xl shadow-sm flex flex-col justify-between group hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors">
              <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600 p-0.5 border border-blue-200 bg-blue-50 rounded" />
                  <span className="text-[11px] font-bold uppercase tracking-tight">Total POs</span>
                </div>
                <button
                  type="button"
                  onClick={() => openChartModal('total_orders')}
                  title={`View POs Monthly Bar Chart (CY ${currentYear})`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 transition-all text-[10px] font-bold shadow-xs hover:shadow-md hover:scale-105 active:scale-95"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Chart</span>
                </button>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Select KPI currency"
                  className="h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[9px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none shrink-0"
                >
                  <option value="ALL">ALL</option>
                  {availableCurrencies.map((curr) => (
                    <option key={curr} value={curr}>{curr}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2">
                {(kpiCards?.total_pos?.count ?? 0) > 0 || (kpiCards?.total_pos?.amount ?? 0) > 0 ? (
                  <>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      {kpiCards?.total_pos?.count ?? 0}
                    </h3>
                    <div className="flex justify-between items-center text-[11px] text-slate-500 pt-0.5">
                      <span>{kpiCards?.total_pos?.amount_formatted || formatCurrency(kpiCards?.total_pos?.amount ?? 0)}</span>
                      {kpiCards?.total_pos?.trend !== undefined && kpiCards.total_pos.trend !== 0 && (
                        <span className={cn("font-bold flex items-center", kpiCards.total_pos.trend > 0 ? "text-emerald-600" : "text-rose-600")}>
                          {kpiCards.total_pos.trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                          {Math.abs(kpiCards.total_pos.trend)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-1">
                    <div className="text-sm font-semibold text-slate-400 dark:text-slate-500">No data available</div>
                    <div className="text-[11px] text-slate-400 pt-0.5">No POs recorded</div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Inward Shipments */}
            <div className="bg-white dark:bg-slate-900 border p-3.5 rounded-xl shadow-sm flex flex-col justify-between group hover:border-amber-300 dark:hover:border-amber-800 transition-colors">
              <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-amber-600 p-0.5 border border-amber-200 bg-amber-50 rounded" />
                  <span className="text-[11px] font-bold uppercase tracking-tight">Inward Shipments</span>
                </div>
                <button
                  type="button"
                  onClick={() => openChartModal('shipments')}
                  title={`View Shipments Monthly Bar Chart (CY ${currentYear})`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-600 transition-all text-[10px] font-bold shadow-xs hover:shadow-md hover:scale-105 active:scale-95"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Chart</span>
                </button>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Select KPI currency"
                  className="h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[9px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none shrink-0"
                >
                  <option value="ALL">ALL</option>
                  {availableCurrencies.map((curr) => (
                    <option key={curr} value={curr}>{curr}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2">
                {(kpiCards?.inward_shipments?.count ?? 0) > 0 || (kpiCards?.inward_shipments?.amount ?? 0) > 0 ? (
                  <>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      {kpiCards?.inward_shipments?.count ?? 0}
                    </h3>
                    <div className="flex justify-between items-center text-[11px] text-slate-500 pt-0.5">
                      <span>{kpiCards?.inward_shipments?.amount_formatted || formatCurrency(kpiCards?.inward_shipments?.amount ?? 0)}</span>
                      {kpiCards?.inward_shipments?.trend !== undefined && kpiCards.inward_shipments.trend !== 0 && (
                        <span className={cn("font-bold flex items-center", kpiCards.inward_shipments.trend > 0 ? "text-emerald-600" : "text-rose-600")}>
                          {kpiCards.inward_shipments.trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                          {Math.abs(kpiCards.inward_shipments.trend)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-1">
                    <div className="text-sm font-semibold text-slate-400 dark:text-slate-500">No data available</div>
                    <div className="text-[11px] text-slate-400 pt-0.5">No shipments recorded</div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 3: Vendor Invoices */}
            <div className="bg-white dark:bg-slate-900 border p-3.5 rounded-xl shadow-sm flex flex-col justify-between group hover:border-purple-300 dark:hover:border-purple-800 transition-colors">
              <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-purple-600 p-0.5 border border-purple-200 bg-purple-50 rounded" />
                  <span className="text-[11px] font-bold uppercase tracking-tight">Vendor Invoices</span>
                </div>
                <button
                  type="button"
                  onClick={() => openChartModal('invoices')}
                  title={`View Invoices Monthly Bar Chart (CY ${currentYear})`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-600 hover:text-white dark:hover:bg-purple-600 transition-all text-[10px] font-bold shadow-xs hover:shadow-md hover:scale-105 active:scale-95"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Chart</span>
                </button>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Select KPI currency"
                  className="h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[9px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none shrink-0"
                >
                  <option value="ALL">ALL</option>
                  {availableCurrencies.map((curr) => (
                    <option key={curr} value={curr}>{curr}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2">
                {(kpiCards?.vendor_invoices?.count ?? 0) > 0 || (kpiCards?.vendor_invoices?.amount ?? 0) > 0 ? (
                  <>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      {kpiCards?.vendor_invoices?.count ?? 0}
                    </h3>
                    <div className="flex justify-between items-center text-[11px] text-slate-500 pt-0.5">
                      <span>{kpiCards?.vendor_invoices?.amount_formatted || formatCurrency(kpiCards?.vendor_invoices?.amount ?? 0)}</span>
                      {kpiCards?.vendor_invoices?.trend !== undefined && kpiCards.vendor_invoices.trend !== 0 && (
                        <span className={cn("font-bold flex items-center", kpiCards.vendor_invoices.trend > 0 ? "text-emerald-600" : "text-rose-600")}>
                          {kpiCards.vendor_invoices.trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                          {Math.abs(kpiCards.vendor_invoices.trend)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-1">
                    <div className="text-sm font-semibold text-slate-400 dark:text-slate-500">No data available</div>
                    <div className="text-[11px] text-slate-400 pt-0.5">No invoices recorded</div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 4: Payments Made */}
            <div className="bg-white dark:bg-slate-900 border p-3.5 rounded-xl shadow-sm flex flex-col justify-between group hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors">
              <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-emerald-600 p-0.5 border border-emerald-200 bg-emerald-50 rounded-full" />
                  <span className="text-[11px] font-bold uppercase tracking-tight">Payments Made</span>
                </div>
                <button
                  type="button"
                  onClick={() => openChartModal('payments')}
                  title={`View Payments Monthly Bar Chart (CY ${currentYear})`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 transition-all text-[10px] font-bold shadow-xs hover:shadow-md hover:scale-105 active:scale-95"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Chart</span>
                </button>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Select KPI currency"
                  className="h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[9px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none shrink-0"
                >
                  <option value="ALL">ALL</option>
                  {availableCurrencies.map((curr) => (
                    <option key={curr} value={curr}>{curr}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2">
                {(kpiCards?.payments_made?.amount ?? 0) > 0 || (kpiCards?.payments_made?.count ?? 0) > 0 ? (
                  <>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                      {kpiCards?.payments_made?.amount_formatted || formatCurrency(kpiCards?.payments_made?.amount ?? 0)}
                    </h3>
                    <div className="flex justify-between items-center text-[11px] text-emerald-600 font-bold pt-0.5">
                      <span>{kpiCards?.payments_made?.cleared_percentage !== undefined ? `${kpiCards.payments_made.cleared_percentage}% Cleared` : (kpiCards?.payments_made?.count ? `${kpiCards.payments_made.count} ${kpiCards.payments_made.count === 1 ? 'Payment' : 'Payments'}` : '')}</span>
                      {kpiCards?.payments_made?.trend !== undefined && kpiCards.payments_made.trend !== 0 && (
                        <span className={cn("flex items-center", kpiCards.payments_made.trend > 0 ? "text-emerald-600" : "text-rose-600")}>
                          {kpiCards.payments_made.trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                          {Math.abs(kpiCards.payments_made.trend)}%
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-1">
                    <div className="text-sm font-semibold text-slate-400 dark:text-slate-500">No data available</div>
                    <div className="text-[11px] text-slate-400 pt-0.5">No payments made</div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 5: Payable Outstanding */}
            <div className="bg-white dark:bg-slate-900 border p-3.5 rounded-xl shadow-sm flex flex-col justify-between group hover:border-rose-300 dark:hover:border-rose-800 transition-colors">
              <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-rose-600 p-0.5 border border-rose-200 bg-rose-50 rounded" />
                  <span className="text-[11px] font-bold uppercase tracking-tight">Payable Outstanding</span>
                </div>
                <button
                  type="button"
                  onClick={() => openChartModal('outstanding')}
                  title={`View Outstanding Monthly Bar Chart (CY ${currentYear})`}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-600 transition-all text-[10px] font-bold shadow-xs hover:shadow-md hover:scale-105 active:scale-95"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Chart</span>
                </button>
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  aria-label="Select KPI currency"
                  className="h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[9px] font-bold uppercase tracking-wider cursor-pointer focus:outline-none shrink-0"
                >
                  <option value="ALL">ALL</option>
                  {availableCurrencies.map((curr) => (
                    <option key={curr} value={curr}>{curr}</option>
                  ))}
                </select>
              </div>
              <div className="pt-2">
                {(kpiCards?.payable_outstanding?.amount ?? 0) > 0 || (kpiCards?.payable_outstanding?.overdue_amount ?? 0) > 0 || Boolean(kpiCards?.payable_outstanding?.amount_formatted) ? (
                  <>
                    <h3 className="text-lg font-bold text-rose-600 font-mono">
                      {kpiCards?.payable_outstanding?.amount_formatted || formatCurrency(kpiCards?.payable_outstanding?.amount ?? 0)}
                    </h3>
                    {(kpiCards?.payable_outstanding?.overdue_amount !== undefined || kpiCards?.payable_outstanding?.overdue_amount_formatted) && (
                      <div className="text-[11px] text-rose-500 font-medium pt-0.5">
                        Overdue: {kpiCards.payable_outstanding.overdue_amount_formatted || formatCurrency(kpiCards.payable_outstanding.overdue_amount)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-1">
                    <div className="text-sm font-semibold text-slate-400 dark:text-slate-500">No data available</div>
                    <div className="text-[11px] text-slate-400 pt-0.5">No payables due</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Master Unified Tree Table: Purchase Orders -> Inward Shipments -> Invoices -> Payments */}
          <div className="bg-white dark:bg-slate-900 border rounded-xl shadow-sm overflow-hidden flex flex-col">
            {/* Table Control Bar */}
            <div className="p-4 border-b bg-slate-50/60 dark:bg-slate-900/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Recent Purchase Orders & Procurement Tree</span>
                    <span className="text-xs bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                      {filteredPOs.length} {filteredPOs.length === 1 ? 'Purchase Order' : 'Purchase Orders'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any PO to expand Inward Shipments &bull; Click Shipment to expand Invoices &bull; Click Invoice to expand Outward Payments
                  </p>
                </div>
              </div>

              {/* Filters & Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-55">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Search PO / Shipment / Invoice..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 text-xs pl-8 bg-white dark:bg-slate-800 shadow-none"
                  />
                </div>

                {/* Fetch Type Filter */}
                <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
                  {[
                    { id: 'all', label: 'ALL' },
                    { id: 'orders', label: 'Orders' },
                    { id: 'shipment', label: 'Shipment' },
                    { id: 'invoice', label: 'Invoice' },
                    { id: 'payment', label: 'Payment' },
                  ].map((ft) => (
                    <button
                      key={ft.id}
                      onClick={() => {
                        setFetchType(ft.id);
                        if (ft.id === 'all') setStatusFilter('ALL');
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded font-medium text-[11px] transition-colors",
                        fetchType === ft.id
                          ? "bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-sm font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                      )}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>

                {/* Expand / Collapse All + Horizontal Scroll Controls */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => scrollTableHorizontally('left')}
                      className="h-8 px-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Scroll table left"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <div className="w-px h-4 bg-slate-200 dark:bg-slate-700" />
                    <button
                      type="button"
                      onClick={() => scrollTableHorizontally('right')}
                      className="h-8 px-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Scroll table right"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleExpandAll}
                    className="h-8 px-3 text-xs font-semibold bg-white hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xs hover:border-indigo-300 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    title="Expand all tree branches"
                  >
                    <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                    Expand All
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAll}
                    className="h-8 px-3 text-xs font-semibold bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    title="Collapse all tree branches"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    Collapse All
                  </button>
                </div>
              </div>
            </div>

            {/* Tree View Table Body */}
            <div ref={tableScrollRef} className="overflow-auto max-h-[560px]">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-2xs">
                  <TableRow className="border-b hover:bg-transparent">
                    <TableHead className="min-w-[240px] w-72 text-xs font-bold text-slate-700 dark:text-slate-300">
                      Hierarchy / Document No
                    </TableHead>
                    <TableHead className="min-w-[120px] w-32 text-xs font-bold text-slate-700 dark:text-slate-300">
                      Date
                    </TableHead>
                    <TableHead className="w-[270px] max-w-[280px] text-xs font-bold text-slate-700 dark:text-slate-300">
                      Details / Materials / Carrier / Mode
                    </TableHead>
                    <TableHead className="min-w-[110px] w-32 text-xs font-bold text-slate-700 dark:text-slate-300 text-right">
                      Amount
                    </TableHead>
                    <TableHead className="min-w-[100px] w-28 text-xs font-bold text-slate-700 dark:text-slate-300 text-center">
                      Status
                    </TableHead>
                    <TableHead className="min-w-[100px] w-28 text-xs font-bold text-slate-700 dark:text-slate-300 text-center">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {isLoadingTree ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-slate-500 dark:text-slate-400 text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
                          <span className="font-medium">Loading purchase order lifecycle tree...</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : filteredPOs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-slate-400 text-xs">
                        <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                          <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 stroke-[1.5]" />
                          <span className="font-semibold text-slate-600 dark:text-slate-300 text-sm">No data available</span>
                          <span className="text-slate-400 text-xs">
                            {debouncedSearchQuery.trim() ? "No matching purchase orders or procurement records found." : "No purchase order lifecycle records found for this supplier."}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredPOs.map((po, poIdx) => {
                      const isPOExpanded = !!expandedPOs[po.id];

                      return (
                        <React.Fragment key={`po-${po.id}-${po.industry_type || ''}-${poIdx}`}>
                          {/* ================= LEVEL 1: PURCHASE ORDER ROW ================= */}
                          <TableRow
                            className={cn(
                              "border-b transition-colors cursor-pointer text-xs font-medium",
                              isPOExpanded
                                ? "bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-50/60"
                                : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                            )}
                            onClick={() => togglePO(po.id)}
                          >
                            {/* Document Title & Tree Chevron */}
                            <TableCell className="py-3 pl-3">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePO(po.id);
                                  }}
                                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 transition-transform"
                                >
                                  {isPOExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                                <div className="p-1.5 bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300 rounded-md">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-indigo-700 dark:text-indigo-400 font-mono">
                                      {po.no}
                                    </span>
                                    <span className="px-1.5 py-0.2 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold rounded">
                                      {po.shipments.length} {po.shipments.length === 1 ? 'Shipment' : 'Shipments'}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">Purchase Order</span>
                                </div>
                              </div>
                            </TableCell>

                            {/* Date */}
                            <TableCell className="py-3 text-slate-700 dark:text-slate-300">
                              <div className="flex flex-col">
                                <span>{po.date}</span>
                                <span className="text-[10px] text-slate-400">Exp: {po.expectedDate}</span>
                              </div>
                            </TableCell>

                            {/* Summary */}
                            <TableCell className="py-3 text-slate-700 dark:text-slate-300 max-w-[280px]">
                              {renderSummaryCell({
                                type: 'Purchase Order',
                                docNo: po.no,
                                date: po.date,
                                summary: getCleanItemSummary(po.itemSummary),
                                meta: `${getLineItemsLabel(po)} • Net 30 Terms`,
                                amount: (po as any).amountFormatted || `${(po as any).currencySymbol || '₹'} ${po.amount}`,
                                status: po.status,
                                poId: po.id,
                                industryType: getEffectiveIndustry(po),
                                currencySymbol: (po as any).currencySymbol || (String((po as any).amountFormatted || '').trim().match(/^[^\d\s.,-]+/)?.[0] || '₹'),
                                items: po.items,
                              })}
                            </TableCell>

                            {/* Amount */}
                            <TableCell className="py-3 text-right font-bold text-slate-900 dark:text-white font-mono">
                              {(po as any).amountFormatted || `${(po as any).currencySymbol || '₹'} ${po.amount}`}
                            </TableCell>

                            {/* Status */}
                            <TableCell className="py-3 text-center">
                              <StatusBadge status={po.status} />
                            </TableCell>

                            {/* Action Button: Preview */}
                            <TableCell className="py-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-center gap-1.5">
                                {isNumericId(po.id) ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => handlePrintPO(po, e)}
                                    className="h-7 px-2.5 text-[11px] gap-1.5 font-medium bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200 shadow-sm"
                                    title="Preview Purchase Order"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    Preview
                                  </Button>
                                ) : (
                                  <span className="text-[11px] text-slate-400">-</span>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>

                          {/* ================= LEVEL 2: INWARD SHIPMENTS TREE ================= */}
                          {isPOExpanded && po.shipments.length === 0 && (
                            <TableRow className="border-b bg-slate-50/50 dark:bg-slate-900/40 text-xs">
                              <TableCell colSpan={6} className="py-2.5 pl-14 text-slate-400 dark:text-slate-500 italic">
                                <div className="flex items-center gap-2">
                                  <span className="text-slate-300 dark:text-slate-700 select-none text-sm font-mono">└──</span>
                                  <span>No inward shipments/GRN generated for this purchase order yet</span>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                          {isPOExpanded && po.shipments.map((shipment, sIdx) => {
                            const isShipmentExpanded = !!expandedShipments[shipment.id];

                            return (
                              <React.Fragment key={`shipment-${po.id}-${shipment.id}-${sIdx}`}>
                                <TableRow
                                  className={cn(
                                    "border-b transition-colors cursor-pointer text-xs",
                                    isShipmentExpanded
                                      ? "bg-amber-50/30 dark:bg-amber-950/20 hover:bg-amber-50/50"
                                      : "bg-slate-50/50 dark:bg-slate-900/50 hover:bg-slate-100/60"
                                  )}
                                  onClick={() => toggleShipment(shipment.id)}
                                >
                                  {/* Hierarchy indentation + branch icon */}
                                  <TableCell className="py-2.5 pl-9">
                                    <div className="flex items-center gap-2">
                                      <span className="text-slate-300 select-none text-sm font-mono">├──</span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleShipment(shipment.id);
                                        }}
                                        className="w-5 h-5 flex items-center justify-center rounded hover:bg-amber-100 text-amber-700 transition-transform"
                                      >
                                        {isShipmentExpanded ? (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <div className="p-1 bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300 rounded">
                                        <Truck className="w-3.5 h-3.5" />
                                      </div>
                                      <div className="flex flex-col">
                                        <div className="flex items-center gap-2">
                                          <span className="font-bold text-amber-800 dark:text-amber-400 font-mono">
                                            {shipment.no}
                                          </span>
                                          <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[10px] font-bold rounded">
                                            {shipment.invoices.length} {shipment.invoices.length === 1 ? 'Invoice' : 'Invoices'}
                                          </span>
                                        </div>
                                        <span className="text-[10px] text-slate-400">Inward GRN / Challan</span>
                                      </div>
                                    </div>
                                  </TableCell>

                                  {/* Shipment Date */}
                                  <TableCell className="py-2.5 text-slate-600 dark:text-slate-400">
                                    <span>{shipment.date}</span>
                                  </TableCell>

                                  {/* Carrier & Tracking */}
                                  <TableCell className="py-2.5 text-slate-600 dark:text-slate-400 max-w-[280px]">
                                    {renderSummaryCell({
                                      type: 'Inward Shipment',
                                      docNo: shipment.no,
                                      date: shipment.date,
                                      summary: `${shipment.carrier} • AWB: ${shipment.trackingNo}`,
                                      meta: `Vehicle: ${shipment.vehicleNo} • ${shipment.packages}`,
                                      amount: (shipment as any).amountFormatted || `${(shipment as any).currencySymbol || '₹'} ${shipment.amount}`,
                                      status: shipment.status,
                                      summaryClassName: 'text-slate-700 dark:text-slate-300',
                                    })}
                                  </TableCell>

                                  {/* Amount */}
                                  <TableCell className="py-2.5 text-right font-semibold text-slate-800 dark:text-slate-200 font-mono">
                                    {(shipment as any).amountFormatted || `${(shipment as any).currencySymbol || '₹'} ${shipment.amount}`}
                                  </TableCell>

                                  {/* Status */}
                                  <TableCell className="py-2.5 text-center">
                                    <StatusBadge status={shipment.status} />
                                  </TableCell>

                                  {/* Action: Print */}
                                  <TableCell className="py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                                    <div className="flex items-center justify-center gap-1.5">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={(e) => handlePrintShipment(po, shipment, e)}
                                        className="h-7 px-2.5 text-[11px] gap-1.5 font-medium bg-white hover:bg-amber-50 text-amber-700 border-amber-200 shadow-sm"
                                        title="Preview Shipment / GRN"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        Preview
                                      </Button>
                                    </div>
                                  </TableCell>
                                </TableRow>

                                {/* ================= LEVEL 3: SUPPLIER INVOICES TREE ================= */}
                                {isShipmentExpanded && shipment.invoices.length === 0 && (
                                  <TableRow className="border-b bg-amber-50/20 dark:bg-amber-950/10 text-xs">
                                    <TableCell colSpan={6} className="py-2 pl-20 text-slate-400 dark:text-slate-500 italic">
                                      <div className="flex items-center gap-2">
                                        <span className="text-slate-300 dark:text-slate-700 select-none text-sm font-mono">└──</span>
                                        <span>No supplier invoices generated for this shipment yet</span>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                )}
                                {isShipmentExpanded && shipment.invoices.map((invoice, iIdx) => {
                                  const isInvoiceExpanded = !!expandedInvoices[invoice.id];

                                  return (
                                    <React.Fragment key={`invoice-${po.id}-${shipment.id}-${invoice.id}-${iIdx}`}>
                                      <TableRow
                                        className={cn(
                                          "border-b transition-colors cursor-pointer text-xs",
                                          isInvoiceExpanded
                                            ? "bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/60"
                                            : "bg-slate-50/90 dark:bg-slate-900/80 hover:bg-emerald-50/30"
                                        )}
                                        onClick={() => toggleInvoice(invoice.id)}
                                      >
                                        {/* Hierarchy indentation + branch icon */}
                                        <TableCell className="py-2 pl-16">
                                          <div className="flex items-center gap-2">
                                            <span className="text-slate-300 select-none text-sm font-mono">└──</span>
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                toggleInvoice(invoice.id);
                                              }}
                                              className="w-5 h-5 flex items-center justify-center rounded hover:bg-emerald-100 text-emerald-700 transition-transform"
                                            >
                                              {isInvoiceExpanded ? (
                                                <ChevronDown className="w-3.5 h-3.5" />
                                              ) : (
                                                <ChevronRight className="w-3.5 h-3.5" />
                                              )}
                                            </button>
                                            <div className="p-1 bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 rounded">
                                              <ReceiptText className="w-3.5 h-3.5" />
                                            </div>
                                            <div className="flex flex-col">
                                              <div className="flex items-center gap-2">
                                                <span className="font-bold text-emerald-800 dark:text-emerald-400 font-mono">
                                                  {invoice.no}
                                                </span>
                                                <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded">
                                                  {invoice.payments.length} {invoice.payments.length === 1 ? 'Payment' : 'Payments'}
                                                </span>
                                              </div>
                                              <span className="text-[10px] text-slate-400">Vendor Tax Invoice</span>
                                            </div>
                                          </div>
                                        </TableCell>

                                        {/* Invoice Date */}
                                        <TableCell className="py-2 text-slate-600 dark:text-slate-400">
                                          <div className="flex flex-col">
                                            <span>{invoice.date}</span>
                                            <span className="text-[10px] text-slate-400">Due: {invoice.dueDate}</span>
                                          </div>
                                        </TableCell>

                                        {/* GST & Tax Details */}
                                        <TableCell className="py-2 text-slate-600 dark:text-slate-400 max-w-[280px]">
                                          {renderSummaryCell({
                                            type: 'Vendor Invoice',
                                            docNo: invoice.no,
                                            date: invoice.date,
                                            summary: `Taxable: ₹ ${invoice.taxableAmount} • GST (5%): ₹ ${invoice.gstAmount}`,
                                            meta: 'ITC Claimed • GSTR-2B Verified',
                                            amount: (invoice as any).amountFormatted || `${(invoice as any).currencySymbol || '₹'} ${invoice.amount}`,
                                            status: invoice.status,
                                            summaryClassName: 'text-slate-700 dark:text-slate-300',
                                          })}
                                        </TableCell>

                                        {/* Amount */}
                                        <TableCell className="py-2 text-right font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                                          {(invoice as any).amountFormatted || `${(invoice as any).currencySymbol || '₹'} ${invoice.amount}`}
                                        </TableCell>

                                        {/* Status */}
                                        <TableCell className="py-2 text-center">
                                          <StatusBadge status={invoice.status} />
                                        </TableCell>

                                        {/* Action: Print */}
                                        <TableCell className="py-2 text-center" onClick={(e) => e.stopPropagation()}>
                                          <div className="flex items-center justify-center gap-1.5">
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={(e) => handlePrintInvoice(po, shipment, invoice, e)}
                                              className="h-7 px-2.5 text-[11px] gap-1.5 font-medium bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm"
                                              title="Preview Invoice"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              Preview
                                            </Button>
                                          </div>
                                        </TableCell>
                                      </TableRow>

                                      {/* ================= LEVEL 4: OUTWARD PAYMENTS TREE ================= */}
                                      {isInvoiceExpanded && invoice.payments.length === 0 && (
                                        <TableRow className="border-b bg-purple-50/20 dark:bg-purple-950/10 text-xs">
                                          <TableCell colSpan={6} className="py-2 pl-28 text-slate-400 dark:text-slate-500 italic">
                                            <div className="flex items-center gap-2">
                                              <span className="text-slate-300 dark:text-slate-700 select-none text-sm font-mono">└──</span>
                                              <span>No payments recorded for this invoice yet</span>
                                            </div>
                                          </TableCell>
                                        </TableRow>
                                      )}
                                      {isInvoiceExpanded && invoice.payments.map((payment, pIdx) => (
                                        <TableRow
                                          key={`payment-${po.id}-${shipment.id}-${invoice.id}-${payment.id}-${pIdx}`}
                                          className="border-b bg-purple-50/30 dark:bg-purple-950/20 hover:bg-purple-50/60 text-xs"
                                        >
                                          {/* Indentation for payments */}
                                          <TableCell className="py-2 pl-24">
                                            <div className="flex items-center gap-2">
                                              <span className="text-slate-300 select-none text-sm font-mono">└──</span>
                                              <div className="p-1 bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300 rounded">
                                                <CreditCard className="w-3.5 h-3.5" />
                                              </div>
                                              <div className="flex flex-col">
                                                <span className="font-bold text-purple-800 dark:text-purple-400 font-mono">
                                                  {payment.payNo}
                                                </span>
                                                <span className="text-[10px] text-slate-400">Payment Outward Advice</span>
                                              </div>
                                            </div>
                                          </TableCell>

                                          {/* Payment Date */}
                                          <TableCell className="py-2 text-slate-600 dark:text-slate-400">
                                            <span>{payment.date}</span>
                                          </TableCell>

                                          {/* Payment Mode & Bank Ref */}
                                          <TableCell className="py-2 text-slate-600 dark:text-slate-400 max-w-[280px]">
                                            {renderSummaryCell({
                                              type: 'Payment Advice',
                                              docNo: payment.payNo,
                                              date: payment.date,
                                              summary: `${payment.mode} • ${payment.reference}`,
                                              meta: `Disbursed via: ${payment.bank}`,
                                              amount: (payment as any).amountFormatted || `${(payment as any).currencySymbol || '₹'} ${payment.amount}`,
                                              status: payment.status,
                                              summaryClassName: 'text-purple-700 dark:text-purple-300',
                                            })}
                                          </TableCell>

                                          {/* Amount */}
                                          <TableCell className="py-2 text-right font-bold text-purple-700 dark:text-purple-400 font-mono">
                                            {(payment as any).amountFormatted || `${(payment as any).currencySymbol || '₹'} ${payment.amount}`}
                                          </TableCell>

                                          {/* Status */}
                                          <TableCell className="py-2 text-center">
                                            <StatusBadge status={payment.status} />
                                          </TableCell>

                                          {/* Action: View PDF Advice */}
                                          <TableCell className="py-2 text-center">
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={(e) => openPaymentPdf(po, invoice, payment, e)}
                                              className="h-7 px-2.5 text-[11px] gap-1.5 font-medium bg-white hover:bg-purple-50 text-purple-700 border-purple-200 shadow-sm"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              View PDF
                                            </Button>
                                          </TableCell>
                                        </TableRow>
                                      ))}
                                    </React.Fragment>
                                  );
                                })}
                              </React.Fragment>
                            );
                          })}
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls Footer */}
            <div className="px-4 py-3 border-t bg-slate-50/70 dark:bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-500">
                <span>Showing</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-slate-800 dark:text-slate-200 font-mono bg-white dark:bg-slate-800 border shadow-2xs">
                  {totalRecords > 0 ? (page - 1) * pageSize + 1 : (supplierPOsList.length > 0 ? 1 : 0)} - {Math.min(page * pageSize, Math.max(totalRecords, supplierPOsList.length))}
                </span>
                <span>of</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{Math.max(totalRecords, supplierPOsList.length)}</span>
                <span>{Math.max(totalRecords, supplierPOsList.length) === 1 ? 'record' : 'records'}</span>
              </div>

              <div className="flex items-center gap-3">
                {/* Page Size Selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Rows per page:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(val) => {
                      setPageSize(Number(val));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-7 w-17.5 text-xs bg-white dark:bg-slate-800 shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="200">200</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Previous / Next Buttons */}
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isLoadingTree}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="h-7 px-2.5 text-xs gap-1 bg-white hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border shadow-none disabled:opacity-50"
                  >
                    Previous
                  </Button>

                  <div className="px-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Page <span className="font-bold font-mono">{page}</span> of <span className="font-bold font-mono">{totalPages}</span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || isLoadingTree}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    className="h-7 px-2.5 text-xs gap-1 bg-white hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border shadow-none disabled:opacity-50"
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reusable Printable Document & PDF Preview Modal */}
      <DocumentPdfPreviewModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        data={pdfPreviewData}
      />

      {/* Annual Cards Summary Monthly Bar Chart Modal */}
      <CardsSummaryChartModal
        isOpen={isChartModalOpen}
        onClose={() => setIsChartModalOpen(false)}
        title="Supplier 360° KPI Analytics"
        partyName={selectedSupplier?.name || 'Supplier'}
        partyType="supplier"
        data={monthlyBreakdown}
        isLoading={isLoadingCardsSummary}
        initialMetric={activeChartMetric}
        year={currentYear}
        selectedCurrency={selectedCurrency}
      />

      {/* Full Summary Details Dialog */}
      <Dialog open={!!detailModalData} onOpenChange={(open) => { if (!open) setDetailModalData(null); }}>
        <DialogContent className="sm:max-w-3xl max-h-[82vh] overflow-y-auto">
          {(() => {
            const resolvedStatus = (() => {
              if (fetchedPODetail) {
                if (fetchedPODetail.approvalflow === false) return 'Auto Approved';
                if (fetchedPODetail.approvalstatus && String(fetchedPODetail.approvalstatus).trim()) {
                  return String(fetchedPODetail.approvalstatus).trim();
                }
              }
              return detailModalData?.status || '';
            })();

            const cSym = detailModalData?.currencySymbol || '₹';

            const fetchedRawItems = fetchedPODetail
              ? (fetchedPODetail.PD_PIDinTblPurchaseorderdetailsTrading ||
                  fetchedPODetail.PD_PIDinTblPurchaseorderdetailsStore ||
                  fetchedPODetail.items ||
                  fetchedPODetail.details ||
                  fetchedPODetail.po_details ||
                  [])
              : [];

            const apiItems = (detailModalData?.items || []).filter(
              (it) => it.unit !== 'Unit' && it.hsn !== '520811' && (it.price !== undefined || it.rate !== undefined)
            );

            let tableRows: Array<{
              description: string;
              qty: string;
              uom: string;
              price: string;
              total: string;
            }> = [];

            if (apiItems.length > 0) {
              tableRows = apiItems.map((it) => {
                const q = Number(it.qty || 0);
                const p = Number(it.price ?? it.rate ?? 0);
                const t = it.amount !== undefined ? Number(it.amount) : q * p;
                return {
                  description: it.description || '-',
                  qty: q ? q.toLocaleString('en-IN') : String(it.qty || '-'),
                  uom: it.uom || it.unit || '-',
                  price: `${cSym} ${p.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  total: `${cSym} ${t.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                };
              });
            } else if (Array.isArray(fetchedRawItems) && fetchedRawItems.length > 0) {
              tableRows = fetchedRawItems.map((it: any) => {
                const prodObj = it.pd_product_id || it.product_id;
                const desc =
                  (typeof prodObj === 'object' && prodObj !== null
                    ? prodObj.p_name || prodObj.product_name || prodObj.name
                    : null) ||
                  it.product_name ||
                  it.pd_description ||
                  it.description ||
                  '-';
                const q = Number(it.pd_quantity ?? it.quantity ?? it.qty ?? 0);
                const p = Number(it.pd_unit_price ?? it.price ?? it.rate ?? 0);
                const t = Number(it.amount ?? q * p);
                const rawUom = it.pd_uom ?? it.uom ?? (typeof prodObj === 'object' && prodObj !== null ? prodObj.p_uom : undefined);
                const uomName =
                  rawUom && typeof rawUom === 'object'
                    ? (rawUom.uom_name || rawUom.name || '-')
                    : rawUom !== undefined && rawUom !== null && rawUom !== ''
                      ? (uomMap[String(rawUom)] || String(rawUom))
                      : '-';
                return {
                  description: desc,
                  qty: q ? q.toLocaleString('en-IN') : '-',
                  uom: uomName,
                  price: `${cSym} ${p.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                  total: `${cSym} ${t.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                };
              });
            } else {
              const rawParts = (detailModalData?.summary || '-')
                .split('•')
                .map((p) => p.trim())
                .filter(Boolean);
              tableRows = rawParts.map((part) => {
                const qtyMatch = part.match(/^(.*?)\(\s*(?:Qty:\s*)?([\d,]+(?:\.\d+)?)\s+([^)]+?)\s*\)\s*$/i);
                if (qtyMatch) {
                  return {
                    description: qtyMatch[1].trim(),
                    qty: qtyMatch[2].trim(),
                    uom: qtyMatch[3].trim(),
                    price: '',
                    total: '',
                  };
                }
                return { description: part, qty: '', uom: '', price: '', total: '' };
              });
            }

            const hasQtyColumn = tableRows.some((item) => item.qty !== '');
            const hasPriceColumn = tableRows.some((item) => item.price !== '');

            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center justify-between gap-2 pr-6 text-base">
                    <div className="flex items-center gap-2">
                      <span>{detailModalData?.type}</span>
                      <span className="font-mono text-sm text-indigo-600 dark:text-indigo-400">
                        {detailModalData?.docNo}
                      </span>
                    </div>
                    {resolvedStatus && <StatusBadge status={resolvedStatus} />}
                  </DialogTitle>
                  <DialogDescription className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                    <span>Date: <strong className="text-slate-700 dark:text-slate-200">{detailModalData?.date}</strong></span>
                    <span>&bull;</span>
                    <span>Amount: <strong className="font-mono text-slate-800 dark:text-slate-100">{detailModalData?.amount}</strong></span>
                    {detailModalData?.meta && (
                      <>
                        <span>&bull;</span>
                        <span>{detailModalData.meta}</span>
                      </>
                    )}
                  </DialogDescription>
                </DialogHeader>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden mt-1">
                  {isFetchingPODetail ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Loading line items &amp; prices...</span>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-100/80 dark:bg-slate-800/70 hover:bg-transparent">
                          <TableHead className="w-10 text-center text-[11px] font-bold text-slate-600 dark:text-slate-300">#</TableHead>
                          <TableHead className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            {hasQtyColumn ? 'Product / Description' : 'Details'}
                          </TableHead>
                          {hasQtyColumn && (
                            <>
                              <TableHead className="w-20 text-right text-[11px] font-bold text-slate-600 dark:text-slate-300">Qty</TableHead>
                              <TableHead className="w-20 text-center text-[11px] font-bold text-slate-600 dark:text-slate-300">UOM</TableHead>
                            </>
                          )}
                          {hasPriceColumn && (
                            <>
                              <TableHead className="w-24 text-right text-[11px] font-bold text-slate-600 dark:text-slate-300">Price</TableHead>
                              <TableHead className="w-28 text-right text-[11px] font-bold text-slate-600 dark:text-slate-300">Total</TableHead>
                            </>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tableRows.map((item, idx) => (
                          <TableRow key={idx} className="text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <TableCell className="py-2.5 text-center font-mono text-slate-400">{idx + 1}</TableCell>
                            <TableCell className="py-2.5 font-medium text-slate-800 dark:text-slate-200 whitespace-normal break-words leading-relaxed">
                              {item.description}
                            </TableCell>
                            {hasQtyColumn && (
                              <>
                                <TableCell className="py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                                  {item.qty || '-'}
                                </TableCell>
                                <TableCell className="py-2.5 text-center">
                                  {item.uom ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold border border-indigo-200/70 dark:border-indigo-800">
                                      {item.uom}
                                    </span>
                                  ) : '-'}
                                </TableCell>
                              </>
                            )}
                            {hasPriceColumn && (
                              <>
                                <TableCell className="py-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                                  {item.price || '-'}
                                </TableCell>
                                <TableCell className="py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                                  {item.total || '-'}
                                </TableCell>
                              </>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
