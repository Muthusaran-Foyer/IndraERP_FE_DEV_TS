import { useState, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import {
  Printer,
  Box,
  Search,
  Filter,
  ScanLine,
  Download,
  Edit2,
  MessageSquare,
  Save,
  ChevronDown,
  X,
  Plus,
  Trash2,
  FileSpreadsheet,
  Check,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ArrowDown,
  IndianRupee,
  Calendar,
  RotateCcw,
  Zap,
  Package,
  Info,
  SlidersHorizontal,
  Loader2,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { dropdownService } from '@/services/dropdownService';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine
} from 'recharts';

import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { GenerateStockModal } from '@/components/store/GenerateStockModal';

export interface ReconciliationItem {
  id: number;
  code: string;
  name: string;
  uom: string;
  systemStock: number;
  physicalCount: number;
  unitCost: number;
  reasonCode: string;
}

interface StoreReconciliationCreatePageProps {
  onBack?: () => void;
}

export default function StoreReconciliationCreatePage({ onBack }: StoreReconciliationCreatePageProps = {}) {
  const { primaryColor } = useStore();
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/store/reconciliation');
    }
  };

  const [activeTab, setActiveTab] = useState<'items' | 'summary' | 'variance' | 'attachments'>('items');
  const [searchTerm, setSearchTerm] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isGenerateStockOpen, setIsGenerateStockOpen] = useState(false);
  const [isLoadingStock, setIsLoadingStock] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasFetchedStock, setHasFetchedStock] = useState(false);

  // Dynamic dropdown options from withoutpagination APIs
  const [storeOptions, setStoreOptions] = useState<{ id: number; value: string; label: string; code: string; name: string }[]>([]);
  const [productOptions, setProductOptions] = useState<{ id: number; value: string; label: string; code: string; name: string }[]>([]);

  // Selected Store ID and Product ID states (storing string representation of integer IDs for select options)
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [systemStockStoreId, setSystemStockStoreId] = useState<number | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string>('0');
  const [reconciliationDate, setReconciliationDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    async function fetchMasterOptions() {
      // 1. Fetch Store Master Dropdown (/api/configapp/tblstoremaster/dropdown/)
      try {
        const storeRes: any = await dropdownService.getStoreMasterDropdown();
        const rawStores = Array.isArray(storeRes) ? storeRes : Array.isArray(storeRes?.data) ? storeRes.data : Array.isArray(storeRes?.results) ? storeRes.results : [];
        if (rawStores.length > 0) {
          const mapped = rawStores.map((s: any) => {
            const numId = Number(s.id || s.sm_id || s.store_id || 0);
            const nameVal = s.sm_name || s.name || s.store_name || s.sm_storename || (numId ? `Store #${numId}` : 'Store');
            const codeVal = s.sm_code || s.code || s.store_code || s.sm_storecode || (numId ? `STORE-${numId}` : 'STORE');
            const labelStr = nameVal && codeVal && nameVal !== codeVal ? `${nameVal} (${codeVal})` : (nameVal || codeVal);
            return {
              id: numId,
              value: String(numId),
              label: labelStr,
              code: codeVal,
              name: nameVal
            };
          });
          setStoreOptions(mapped);
          if (mapped.length > 0) {
            // Default to first store ID if current selectedStoreId not in options
            const exists = mapped.some((m: any) => m.value === selectedStoreId);
            if (!exists) {
              setSelectedStoreId(mapped[0].value);
            }
          }
        }
      } catch (e) {
        console.error("Failed to fetch store master options", e);
      }

      // 2. Fetch Product Dropdown (with fallback to tblproductmaster/withoutpagination/)
      try {
        let rawProds: any[] = [];
        try {
          const prodRes: any = await dropdownService.getProductsWithoutPagination();
          rawProds = Array.isArray(prodRes) ? prodRes : Array.isArray(prodRes?.data) ? prodRes.data : Array.isArray(prodRes?.results) ? prodRes.results : [];
        } catch (err1) {
          // fallback to getProducts
        }

        if (!rawProds || rawProds.length === 0) {
          const prodRes: any = await dropdownService.getProducts();
          rawProds = Array.isArray(prodRes) ? prodRes : Array.isArray(prodRes?.data) ? prodRes.data : Array.isArray(prodRes?.results) ? prodRes.results : [];
        }

        if (rawProds && rawProds.length > 0) {
          const mapped = rawProds.map((p: any) => {
            const numId = Number(p.id || p.product_id || p.pm_id || p.p_id || 0);
            const nameVal = (
              p.p_name ||
              p.product_name ||
              p.p_description ||
              p.pm_itemname ||
              p.pm_name ||
              p.name ||
              p.item_name ||
              p.product_short_name ||
              p.p_shortname ||
              (numId ? `Product #${numId}` : 'Product')
            ).toString().trim();

            const codeVal = (
              p.p_code ||
              p.product_code ||
              p.pm_itemcode ||
              p.pm_code ||
              p.code ||
              p.item_code ||
              (numId ? `PROD-${numId}` : 'PROD')
            ).toString().trim();

            const labelStr = nameVal && codeVal && nameVal !== codeVal ? `${nameVal} (${codeVal})` : (nameVal || codeVal);

            return {
              id: numId,
              value: String(numId),
              code: codeVal,
              name: nameVal,
              label: labelStr
            };
          });

          setProductOptions([
            { id: 0, value: 'ALL-PRODUCTS', label: 'All Products', code: 'ALL-PRODUCTS', name: 'All Products' },
            ...mapped
          ]);
        }
      } catch (e) {
        console.error("Failed to fetch product options", e);
      }
    }
    fetchMasterOptions();
  }, []);

  // Reconciliation Header State & Identifiers (Dynamic unique sequential reconciliation_no like SRR0000001)
  const [reconciliationId, setReconciliationId] = useState<number | null>(null);
  const [reconciliationNo, setReconciliationNo] = useState<string>('SRR0000001');

  useEffect(() => {
    async function fetchNextReconciliationNo() {
      try {
        const res: any = await apiClient.get('/api/storeapp/tblstorereconciliation/');
        const list = Array.isArray(res) ? res : res?.data?.results || res?.data || [];
        let nextSeq = 1;
        if (Array.isArray(list) && list.length > 0) {
          const numbers = list.map((r: any) => {
            const codeStr = String(r.reconciliation_no || '');
            const match = codeStr.match(/SRR0*(\d+)/i) || codeStr.match(/(\d+)/);
            if (match) {
              const numVal = parseInt(match[1], 10);
              if (numVal < 10000000) return numVal;
            }
            return Number(r.id) || 0;
          });
          const maxNum = Math.max(...numbers, 0);
          nextSeq = maxNum + 1;
        }
        setReconciliationNo(`SRR${String(nextSeq).padStart(7, '0')}`);
      } catch (e) {
        setReconciliationNo('SRR0000001');
      }
    }
    fetchNextReconciliationNo();
  }, []);
  const [reconciliationType, setReconciliationType] = useState<string>('TYPE-MONTHLY');
  const [reconciliationRemarks, setReconciliationRemarks] = useState<string>('');
  const currentUsername = localStorage.getItem('username') || localStorage.getItem('user_name') || '';
  const [reconciledBy] = useState(currentUsername);
  const [reviewedBy] = useState(currentUsername);
  const [status, setStatus] = useState<'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'APPROVED'>('DRAFT');

  // Filter Payload State for TblStoreReconciliationFilter: from, to, status, store_id
  const [filterFrom, setFilterFrom] = useState('2026-08-01');
  const [filterTo, setFilterTo] = useState('2026-08-11');
  const [filterStatus, setFilterStatus] = useState('Reviewed');
  const [filterStoreId, setFilterStoreId] = useState('STORE-MAIN');

  // New Item State for Add Item Modal
  const [newItemCode, setNewItemCode] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemUom, setNewItemUom] = useState('Kg');
  const [items, setItems] = useState<ReconciliationItem[]>([
    {
      id: Date.now(),
      code: '',
      name: '',
      uom: 'PCS',
      systemStock: 0,
      physicalCount: 0,
      unitCost: 0,
      reasonCode: 'REASON-NONE'
    }
  ]);

  const totalSystemStock = items.reduce((sum, item) => sum + item.systemStock, 0);
  const totalPhysicalCount = items.reduce((sum, item) => sum + item.physicalCount, 0);
  const totalVarianceQty = totalPhysicalCount - totalSystemStock;
  const totalVariancePct = totalSystemStock ? (totalVarianceQty / totalSystemStock) * 100 : 0;
  const totalVarianceValue = items.reduce((sum, item) => sum + (item.physicalCount - item.systemStock) * item.unitCost, 0);
  const matchedCount = items.filter(item => item.physicalCount === item.systemStock).length;
  const varianceCount = items.length - matchedCount;

  const availableProductOptions = (productOptions || []).filter(p => p.value !== 'ALL-PRODUCTS');

  const rowProductOptionsMap = items.map((_, index) => {
    const currentVal = String(items[index]?.id || '').trim().toLowerCase();
    const otherSelectedIds = new Set<string>();

    items.forEach((it: any, i: number) => {
      if (i !== index) {
        const itVal = String(it?.id || '').trim().toLowerCase();
        if (itVal && itVal !== 'undefined' && itVal !== 'null' && itVal !== '0') {
          otherSelectedIds.add(itVal);
        }
      }
    });

    return availableProductOptions.filter((p: any) => {
      const pVal = String(p.id || p.value).trim().toLowerCase();
      if (pVal === currentVal) return true;
      return !otherSelectedIds.has(pVal);
    });
  });

  const handleAddNewRow = () => {
    if (items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.code && !item.name) {
          toast.error(`Please select or enter an item for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    const newRow: ReconciliationItem = {
      id: Date.now(),
      code: '',
      name: '',
      uom: 'PCS',
      systemStock: 0,
      physicalCount: 0,
      unitCost: 0,
      reasonCode: 'REASON-NONE'
    };
    setItems(prev => [...prev, newRow]);
  };

  const fetchStockForStore = async (storeIdNum: number, dateStr: string) => {
    if (!storeIdNum || isNaN(storeIdNum) || storeIdNum <= 0) return;
    setIsLoadingStock(true);
    setHasFetchedStock(true);
    try {
      const payload = {
        store_id: storeIdNum,
        date: dateStr,
        as_of_date: dateStr,
        reconciliation_date: dateStr,
        period_start_date: dateStr,
        period_end_date: dateStr,
      };

      const response: any = await apiClient.post('/api/storeapp/tblstorereconciliation/fetch-system-stock/', payload);

      const rawList = Array.isArray(response?.data?.items)
        ? response.data.items
        : Array.isArray(response?.items)
          ? response.items
          : Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response)
              ? response
              : [];

      // Extract store_id if returned in the response or item list
      const returnedStoreId = Number(
        response?.data?.store_id ??
        response?.data?.store?.id ??
        response?.data?.store ??
        response?.store_id ??
        rawList[0]?.store_id ??
        rawList[0]?.store?.id ??
        storeIdNum
      );
      if (returnedStoreId > 0) {
        setSystemStockStoreId(returnedStoreId);
        if (String(returnedStoreId) !== selectedStoreId) {
          setSelectedStoreId(String(returnedStoreId));
        }
      }

      if (rawList.length > 0) {
        const fetchedItems: ReconciliationItem[] = rawList.map((it: any, idx: number) => {
          const sysStock = typeof it.system_stock === 'number' ? it.system_stock : parseFloat(it.system_stock || 0);
          const physCount = typeof it.physical_count === 'number' ? it.physical_count : parseFloat(it.physical_count ?? sysStock);
          const cost = typeof it.unit_cost === 'number' ? it.unit_cost : parseFloat(it.unit_cost || 0);

          return {
            id: Number(it.product_id) || idx + 1,
            code: it.product_code || `PROD-${it.product_id || idx + 1}`,
            name: it.product_name || `Product ${it.product_id || idx + 1}`,
            uom: it.uom_name || 'PCS',
            systemStock: isNaN(sysStock) ? 0 : sysStock,
            physicalCount: isNaN(physCount) ? (isNaN(sysStock) ? 0 : sysStock) : physCount,
            unitCost: isNaN(cost) ? 0 : cost,
            reasonCode: it.reason_code && it.reason_code !== '-' ? it.reason_code : 'REASON-NONE',
          };
        });
        setItems(fetchedItems);
        toast.success(`Loaded ${fetchedItems.length} dynamic stock records for Store #${returnedStoreId || storeIdNum}!`);
      } else {
        setItems([]);
        toast.info(`No system stock records found for Store #${returnedStoreId || storeIdNum}.`);
      }
    } catch (err: any) {
      console.error("Failed to fetch system stock", err);
      toast.error(`Failed to fetch system stock for Store #${storeIdNum}.`);
    } finally {
      setIsLoadingStock(false);
    }
  };

  const handleStoreChange = (val: string) => {
    setSelectedStoreId(val);
    const storeNum = Number(val);
    if (!isNaN(storeNum) && storeNum > 0) {
      setSystemStockStoreId(storeNum);
    } else {
      setSystemStockStoreId(null);
      setItems([]);
    }
  };

  const handleProductSelectInRow = async (rowId: number, prodIdVal: string) => {
    const storeIdNum = Number(systemStockStoreId || selectedStoreId);
    if (!storeIdNum || storeIdNum <= 0) {
      toast.error('Please select a Store / Warehouse before choosing products.');
      return;
    }

    const selectedProd = productOptions.find(p => String(p.value) === String(prodIdVal) || String(p.id) === String(prodIdVal));
    const prodIdNum = Number(selectedProd?.id || prodIdVal) || 0;

    if (!prodIdNum) {
      setItems(prev => prev.map(item => item.id === rowId ? { ...item, code: '', name: '', systemStock: 0, physicalCount: 0 } : item));
      return;
    }

    const prodCode = selectedProd?.code || `PROD-${prodIdNum}`;
    const prodName = selectedProd?.name || `Product ${prodIdNum}`;

    setItems(prev => prev.map(item => item.id === rowId ? { ...item, id: prodIdNum, code: prodCode, name: prodName } : item));

    try {
      const payload = {
        store_id: storeIdNum,
        product_id: prodIdNum,
        date: reconciliationDate,
        as_of_date: reconciliationDate,
        reconciliation_date: reconciliationDate,
        period_start_date: reconciliationDate,
        period_end_date: reconciliationDate,
      };

      const response: any = await apiClient.post('/api/storeapp/tblstorereconciliation/fetch-system-stock/', payload);

      const rawList = Array.isArray(response?.data?.items)
        ? response.data.items
        : Array.isArray(response?.items)
          ? response.items
          : Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response)
              ? response
              : [];

      if (rawList.length > 0) {
        const stockItem = rawList.find((it: any) => Number(it.product_id) === prodIdNum) || rawList[0];
        const sysStock = typeof stockItem.system_stock === 'number' ? stockItem.system_stock : parseFloat(stockItem.system_stock || 0);
        const physCount = typeof stockItem.physical_count === 'number' ? stockItem.physical_count : parseFloat(stockItem.physical_count ?? sysStock);
        const cost = typeof stockItem.unit_cost === 'number' ? stockItem.unit_cost : parseFloat(stockItem.unit_cost || 0);

        setItems(prev => prev.map(item => (item.id === prodIdNum || item.id === rowId) ? {
          ...item,
          id: Number(stockItem.product_id) || prodIdNum,
          code: stockItem.product_code || prodCode,
          name: stockItem.product_name || prodName,
          uom: stockItem.uom_name || 'PCS',
          systemStock: isNaN(sysStock) ? 0 : sysStock,
          physicalCount: isNaN(physCount) ? (isNaN(sysStock) ? 0 : sysStock) : physCount,
          unitCost: isNaN(cost) ? 0 : cost,
          reasonCode: stockItem.reason_code && stockItem.reason_code !== '-' ? stockItem.reason_code : 'REASON-NONE',
        } : item));
        toast.success(`Loaded system stock for ${stockItem.product_name || prodName}`);
      } else {
        toast.info(`No system stock record found for ${prodName} in this store.`);
      }
    } catch (err) {
      console.error("Failed to auto fetch stock for row product", err);
    }
  };

  const handleFetchSystemStock = async () => {
    const storeIdNum = Number(systemStockStoreId || selectedStoreId);
    if (!storeIdNum || storeIdNum <= 0) {
      toast.error('Please select a Store / Warehouse before fetching system stock.');
      return;
    }
    await fetchStockForStore(storeIdNum, reconciliationDate);
  };

  const handleSaveReconciliation = async (isDraft = false) => {
    const rawUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
    const currentUserId = rawUserId && !isNaN(parseInt(rawUserId, 10)) && parseInt(rawUserId, 10) > 0 
      ? parseInt(rawUserId, 10) 
      : 30030;

    const storeNum = Number(systemStockStoreId || selectedStoreId);
    if (!storeNum || isNaN(storeNum) || storeNum <= 0) {
      toast.error('Please select a Store / Warehouse before saving reconciliation.');
      return;
    }

    const selectedProdIds = items.map(it => String(it.id)).filter(id => id && id !== '0');
    if (new Set(selectedProdIds).size !== selectedProdIds.length) {
      toast.error('Duplicate products are not allowed. Please select unique products for each row.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      if (items[i].physicalCount < 0 || items[i].systemStock < 0 || items[i].unitCost < 0) {
        toast.error(`Row ${i + 1}: Physical count and stock cannot be negative.`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const payload = {
        reconciliation_details: items.map((item, idx) => ({
          system_stock: String(item.systemStock),
          physical_count: String(item.physicalCount),
          variance_qty: String(item.physicalCount - item.systemStock),
          variance_percent: String(item.systemStock ? (((item.physicalCount - item.systemStock) / item.systemStock) * 100).toFixed(2) : "0"),
          unit_cost: String(item.unitCost),
          variance_value: String((item.physicalCount - item.systemStock) * item.unitCost),
          reason_code: item.reasonCode || "-",
          item_remarks: "Physical count reconciliation",
          ...(reconciliationId ? { reconciliation_header: reconciliationId } : {}),
          product_id: item.id || idx + 1,
          uom_id: 1,
          store_id: storeNum,
          store: storeNum,
          created_by: currentUserId,
          last_updated_by: currentUserId
        })),
        store_id: storeNum,
        store: storeNum,
        reconciliation_no: reconciliationNo,
        reconciliation_date: reconciliationDate || nowIso.split('T')[0],
        reconciliation_type: reconciliationType,
        period_start_date: reconciliationDate,
        period_end_date: reconciliationDate,
        reconciled_on: nowIso,
        review_date: nowIso,
        approval_date: nowIso,
        status: isDraft ? "DRAFT" : "SUBMITTED",
        reference_document: `REF-${reconciliationNo.replace(/^SRR-?/i, '')}`,
        remarks: reconciliationRemarks || "Physical count reconciliation",
        total_items: items.length,
        matched_items: matchedCount,
        variance_items: varianceCount,
        total_variance_qty: String(totalVarianceQty),
        total_variance_value: String(totalVarianceValue),
        variance_percentage: String(totalVariancePct.toFixed(2)),
        is_stock_adjusted: false,
        created_date: nowIso,
        last_updated_date: nowIso,
        deleted_date: null,
        deleted: false,
        com_key: "67425236990",
        created_by: currentUserId,
        last_updated_by: currentUserId,
        reconciled_by: currentUserId,
        created_by_id: currentUserId,
        last_updated_by_id: currentUserId,
        reconciled_by_id: currentUserId
      };

      const response: any = await apiClient.post('/api/storeapp/tblstorereconciliation/', payload);
      if (response) {
        if (response.id) setReconciliationId(response.id);
        if (response.reconciliation_no) setReconciliationNo(response.reconciliation_no);
      }
      setStatus(isDraft ? "DRAFT" : "SUBMITTED");
      toast.success(isDraft ? 'Store reconciliation draft saved!' : `Store Reconciliation #${reconciliationNo} created & submitted!`);
    } catch (err: any) {
      console.error("Failed to save store reconciliation", err);
      const errMsg = err?.response?.data?.Error || err?.response?.data?.message || err?.message || 'Failed to save store reconciliation';
      toast.error(`Submission failed: ${errMsg}`);
    } finally {
      setIsSubmitting(false);
    }
  };


  const handlePhysicalCountChange = (id: number, val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed < 0) {
      toast.error('Physical stock count cannot be less than 0');
    }
    const numVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
    setItems(prev => prev.map(item => item.id === id ? { ...item, physicalCount: numVal } : item));
  };

  const handleReasonCodeChange = (id: number, code: string) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, reasonCode: code } : item));
  };

  const handleRemoveItem = (id: number) => {
    setItems(prev => prev.filter(item => item.id !== id));
    toast.info('Item removed');
  };

  const filteredItems = items.filter(item =>
    item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-16 text-left"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase tracking-wider text-slate-500">
              <BreadcrumbItem>
                <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} />
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {onBack ? (
                  <span
                    onClick={handleBack}
                    className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Store Reconciliation
                  </span>
                ) : (
                  <BreadcrumbLink render={<NavLink to="/store/reconciliation">Store Reconciliation</NavLink>} />
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Stores Reconciliation</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase flex items-center gap-2 mt-2 tracking-tight">
            <Box className="h-6 w-6" style={{ color: primaryColor }} /> Stores Reconciliation
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSaveReconciliation(true)}
            disabled={isSubmitting}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider cursor-pointer"
          >
            <Save className="h-4 w-4" /> Save Draft
          </Button>
          <Button
            type="button"
            onClick={() => handleSaveReconciliation(false)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider cursor-pointer"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Reconciliation
          </Button>
        </div>
      </div>

      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-slate-900">
        <CardHeader className="py-3.5 border-b border-slate-100 dark:border-slate-800 px-6">
          <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-white">
            <SlidersHorizontal className="h-5 w-5" style={{ color: primaryColor }} /> Reconciliation Parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5 items-end">
            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Warehouse / Store Code <span className="text-rose-500">*</span>
              </Label>
              <CustomSearchSelect
                options={storeOptions.map(opt => ({
                  label: opt.label,
                  value: opt.value
                }))}
                value={selectedStoreId}
                onChange={handleStoreChange}
                placeholder="Select Store..."
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Reconciliation Date <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="date"
                value={reconciliationDate}
                onChange={(e) => setReconciliationDate(e.target.value)}
                className="h-9 text-xs font-semibold bg-white dark:bg-slate-950 border-slate-200"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Reconciliation Remarks
              </Label>
              <Input
                placeholder="Enter remarks (optional)..."
                value={reconciliationRemarks}
                onChange={(e) => setReconciliationRemarks(e.target.value)}
                className="h-9 text-xs bg-white dark:bg-slate-950 border-slate-200"
              />
            </div>

            <div>
              <Button
                type="button"
                variant="outline"
                onClick={handleFetchSystemStock}
                disabled={isLoadingStock}
                className="w-full h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs shadow-sm uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                {isLoadingStock ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Fetching Stock...
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-emerald-600" /> Fetch All System Stock
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-slate-900 overflow-hidden w-full max-w-full">
        <CardHeader className="py-3.5 border-b border-slate-100 dark:border-slate-800 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-white">
            <Package className="h-5 w-5" style={{ color: primaryColor }} /> Reconciliation Items
          </CardTitle>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search Item..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200"
              />
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleAddNewRow}
              style={{ backgroundColor: primaryColor }}
              className="h-8 text-xs font-bold text-white px-3 uppercase tracking-wider gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Add Item
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto w-full">
            <Table className="min-w-[1100px]">
            <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
              <TableRow>
                <TableHead className="w-10 text-[11px] font-bold uppercase tracking-wider text-slate-500">#</TableHead>
                <TableHead className="w-[260px] max-w-[260px] text-[11px] font-bold uppercase tracking-wider text-slate-500">Product / Article</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Item Code</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">UOM</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">System Stock (A)</TableHead>
                <TableHead className="w-28 text-[11px] font-bold uppercase tracking-wider text-slate-500">Physical Count (B)</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Variance (B-A)</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Variance %</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Unit Cost (₹)</TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Variance Value (₹)</TableHead>
                <TableHead className="w-32 text-[11px] font-bold uppercase tracking-wider text-slate-500">Reason Code</TableHead>
                <TableHead className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={12} className="text-center py-8 text-slate-500 text-xs">
                    No items in table. Click <span className="font-bold text-slate-700">+ Add Item</span> to insert a row.
                  </TableCell>
                </TableRow>
              ) : (
                filteredItems.map((item, idx) => {
                  const variance = item.physicalCount - item.systemStock;
                  const variancePct = item.systemStock ? (variance / item.systemStock) * 100 : 0;
                  const varianceVal = variance * item.unitCost;

                  return (
                    <TableRow key={item.id || idx} className="hover:bg-slate-50/80 dark:bg-slate-800/60 dark:hover:bg-slate-800/40 text-xs">
                      <TableCell className="font-medium text-slate-500">{idx + 1}</TableCell>
                      <TableCell className="w-[260px] max-w-[260px]">
                        <div className="w-[260px] max-w-[260px]">
                          <CustomSearchSelect
                            options={rowProductOptionsMap[idx] ?? availableProductOptions}
                            value={String(item.id || '')}
                            onChange={(val) => handleProductSelectInRow(item.id, val)}
                            placeholder="Select Product / Article..."
                            className="w-full"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {item.code || '-'}
                      </TableCell>
                      <TableCell className="text-slate-600">{item.uom || 'PCS'}</TableCell>
                      <TableCell className="font-semibold text-slate-900 font-mono">
                        {item.systemStock.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="w-28">
                        <Input
                          type="number"
                          min="0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          value={item.physicalCount}
                          onChange={(e) => handlePhysicalCountChange(item.id, e.target.value)}
                          className="h-8 text-xs font-semibold font-mono text-slate-900 bg-white border-slate-200"
                        />
                      </TableCell>
                      <TableCell className={`font-bold font-mono ${variance < 0 ? 'text-rose-600' : variance > 0 ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {variance > 0 ? `+${variance.toFixed(2)}` : variance.toFixed(2)}
                      </TableCell>
                      <TableCell className={`font-bold font-mono ${variancePct < 0 ? 'text-rose-600' : variancePct > 0 ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {variancePct > 0 ? `+${variancePct.toFixed(2)}%` : `${variancePct.toFixed(2)}%`}
                      </TableCell>
                      <TableCell className="text-slate-700 font-mono">
                        {item.unitCost.toFixed(2)}
                      </TableCell>
                      <TableCell className={`font-bold font-mono ${varianceVal < 0 ? 'text-rose-600' : varianceVal > 0 ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {varianceVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="w-32">
                        <Select
                          value={item.reasonCode}
                          onValueChange={(val) => handleReasonCodeChange(item.id, val || '')}
                        >
                          <SelectTrigger className="h-8 text-xs bg-white border-slate-200">
                            <SelectValue placeholder="Select Code" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="REASON-SHORT">SHORT</SelectItem>
                            <SelectItem value="REASON-COUNT">COUNT</SelectItem>
                            <SelectItem value="REASON-SPILL">SPILL</SelectItem>
                            <SelectItem value="REASON-DAMAGE">DAMAGE</SelectItem>
                            <SelectItem value="REASON-NONE">-</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-center">
                        <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(item.id)} className="h-7 w-7 text-slate-400 hover:text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          </div>

          {/* Table Footer Summary */}
          <div className="bg-slate-50/80 dark:bg-slate-800/40 py-3.5 px-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center text-slate-500 text-xs font-semibold">
              <Info className="h-4 w-4 mr-2 shrink-0" style={{ color: primaryColor }} />
              Physical count changes automatically update system variances and variance values.
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Total Items: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{items.length}</span>
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                System Stock: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{totalSystemStock.toLocaleString()}</span>
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Physical Count: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{totalPhysicalCount.toLocaleString()}</span>
              </div>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Net Variance Value: <span className={`font-mono font-black text-sm ml-1 ${totalVarianceValue < 0 ? "text-rose-600" : totalVarianceValue > 0 ? "text-emerald-600" : "text-slate-700"}`}>
                  ₹ {totalVarianceValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <GenerateStockModal
        open={isGenerateStockOpen}
        onClose={() => setIsGenerateStockOpen(false)}
        initialStoreId={selectedStoreId}
        initialItems={items.map(it => ({
          product_id: it.id,
          product_name: it.name,
          product_code: it.code,
          current_stock: it.systemStock,
          updated_stock: it.physicalCount,
          quantity: Math.abs(it.physicalCount - it.systemStock),
          sign: (it.physicalCount - it.systemStock) >= 0 ? '+' : '-'
        }))}
      />
    </motion.div>
  );
}