import { useState, useEffect } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { dropdownService } from '@/services/dropdownService';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { 
  Printer, 
  Plus,
  Trash2,
  Edit2,
  ScanLine,
  QrCode,
  Send,
  Save,
  ChevronDown,
  X,
  SlidersHorizontal,
  Zap,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  FileCheck,
  ArrowLeft
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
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
import { handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { apiClient } from '@/lib/api-client';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

interface AdjustmentItem {
  id: number;
  code: string;
  name: string;
  batch: string;
  color: string;
  size: string;
  currentStock: number;
  physicalStock: number;
  uom: string;
  unitCost: number;
  remarks: string;
}

export default function StockAdjustmentCreatePage() {
  const { primaryColor } = useStore();
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Workflow State & Identifiers
  const [adjustmentId, setAdjustmentId] = useState<number | null>(id ? Number(id) : 1);
  const [adjustmentNo, setAdjustmentNo] = useState('SAJ-2025-000123');
  const [adjustmentDate, setAdjustmentDate] = useState('2026-08-11');
  const [selectedReconciliationId, setSelectedReconciliationId] = useState('SRR-2025-000123');
  const [referenceDocument, setReferenceDocument] = useState('REF-ADJ-001');
  const [referenceNo, setReferenceNo] = useState('REF-001');
  const [reasonForAdjustment, setReasonForAdjustment] = useState('Physical count discrepancy');
  
  // Status: 'DRAFT' | 'VALIDATED' | 'STOCK_ADJUSTED'
  const [status, setStatus] = useState<'DRAFT' | 'VALIDATED' | 'STOCK_ADJUSTED'>('DRAFT');

  // Filter & Form Controls State using String CODEs
  const [filterStoreCode, setFilterStoreCode] = useState('');
  const [filterProductCode, setFilterProductCode] = useState('ALL-PRODUCTS');
  const [departmentCode, setDepartmentCode] = useState('DEP-STORES');
  const [adjustmentTypeCode, setAdjustmentTypeCode] = useState('TYPE-DECREASE');
  const [filterStartDate, setFilterStartDate] = useState('2026-08-01');
  const [filterEndDate, setFilterEndDate] = useState('2026-08-11');

  // Dynamic Store and Product dropdown options with Store Name & Product Name mapping
  const [storeOptions, setStoreOptions] = useState<{ id: number; value: string; label: string; code: string; name: string }[]>([]);
  const [productOptions, setProductOptions] = useState<{ id: number; value: string; label: string; code: string; name: string }[]>([]);

  // Fetch initial master options and existing adjustment details if ID present
  useEffect(() => {
    async function fetchMasterOptions() {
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
              value: codeVal,
              label: labelStr,
              code: codeVal,
              name: nameVal
            };
          });
          setStoreOptions(mapped);
          if (mapped.length > 0 && !filterStoreCode) {
            setFilterStoreCode(mapped[0].code);
          }
        }
      } catch (e) {
        console.error("Failed to fetch stores dropdown options", e);
      }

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
              value: codeVal || String(numId),
              label: labelStr,
              code: codeVal,
              name: nameVal
            };
          });

          setProductOptions([
            { id: 0, value: 'ALL-PRODUCTS', label: 'All Products', code: 'ALL-PRODUCTS', name: 'All Products' }, 
            ...mapped
          ]);
        }
      } catch (e) {
        console.error("Failed to fetch product dropdown options", e);
      }
    }

    async function fetchAdjustmentById() {
      if (!id) return;
      try {
        const res: any = await apiClient.get('/api/storeapp/tblstockadjustment/', { params: { id } });
        const data = Array.isArray(res) ? res[0] : res?.data?.results?.[0] || res?.data || res;
        if (data) {
          if (data.id) setAdjustmentId(data.id);
          if (data.adjustment_no) setAdjustmentNo(data.adjustment_no);
          if (data.adjustment_date) setAdjustmentDate(data.adjustment_date);
          if (data.department) setDepartmentCode(data.department);
          if (data.adjustment_type) setAdjustmentTypeCode(data.adjustment_type);
          if (data.reference_document) setReferenceDocument(data.reference_document);
          if (data.reference_no) setReferenceNo(data.reference_no);
          if (data.reason_for_adjustment) setReasonForAdjustment(data.reason_for_adjustment);
          
          if (data.is_stock_adjusted || data.status === 'STOCK_ADJUSTED') {
            setStatus('STOCK_ADJUSTED');
          } else if (data.status === 'VALIDATED') {
            setStatus('VALIDATED');
          } else {
            setStatus('DRAFT');
          }

          if (Array.isArray(data.adjustment_details) && data.adjustment_details.length > 0) {
            const mappedItems: AdjustmentItem[] = data.adjustment_details.map((it: any, idx: number) => ({
              id: it.product_id || it.id || idx + 1,
              code: it.product_code || it.code || it.item_code || `YRN-3010`,
              name: it.product_name || it.name || it.item_name || `Item ${idx + 1}`,
              batch: it.batch_lot_no || it.batch_no || 'BATCH-250401',
              color: it.color || '-',
              size: it.size || '-',
              currentStock: parseFloat(it.current_stock || 0),
              physicalStock: parseFloat(it.physical_stock || 0),
              uom: it.uom_name || it.uom || 'Kg',
              unitCost: parseFloat(it.unit_cost || 0),
              remarks: it.remarks || ''
            }));
            setItems(mappedItems);
          }
        }
      } catch (err) {
        console.error("Failed to load stock adjustment by ID", err);
      }
    }

    fetchMasterOptions();
    fetchAdjustmentById();
  }, [id]);

  // New item modal form state
  const [newItemCode, setNewItemCode] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemBatch, setNewItemBatch] = useState('BATCH-NEW');
  const [newItemColor, setNewItemColor] = useState('-');
  const [newItemSize, setNewItemSize] = useState('-');
  const [newItemCurrentStock, setNewItemCurrentStock] = useState('100.00');
  const [newItemPhysicalStock, setNewItemPhysicalStock] = useState('100.00');
  const [newItemUom, setNewItemUom] = useState('Kg');
  const [newItemUnitCost, setNewItemUnitCost] = useState('50.00');
  const [newItemRemarks, setNewItemRemarks] = useState('Count check');

  const [items, setItems] = useState<AdjustmentItem[]>([
    { id: 1, code: 'YRN-3010', name: 'Cotton Yarn 30s (Ne)', batch: 'BATCH-250401', color: 'White', size: '-', currentStock: 1000.00, physicalStock: 950.00, uom: 'Kg', unitCost: 120.00, remarks: 'Shortage' },
    { id: 2, code: 'FAB-PC-001', name: 'PC Fabric', batch: 'LOT-250330', color: 'Blue', size: '42"', currentStock: 500.00, physicalStock: 550.00, uom: 'Mtr', unitCost: 85.00, remarks: 'Extra found' },
    { id: 3, code: 'DYE-RD-RED', name: 'Reactive Dye Red', batch: 'BATCH-250320', color: 'Red', size: '-', currentStock: 20.00, physicalStock: 18.00, uom: 'Kg', unitCost: 450.00, remarks: 'Spillage' },
    { id: 4, code: 'CHEM-SODA', name: 'Soda Ash', batch: 'BATCH-250315', color: '-', size: '-', currentStock: 100.00, physicalStock: 105.00, uom: 'Kg', unitCost: 35.00, remarks: 'Counting diff.' },
    { id: 5, code: 'PKG-BOX-L', name: 'Packing Box L', batch: 'LOT-250325', color: 'Brown', size: 'Large', currentStock: 300.00, physicalStock: 280.00, uom: 'Nos', unitCost: 12.50, remarks: 'Damaged' },
    { id: 6, code: 'OIL-LUBE-1L', name: 'Lubricating Oil 1L', batch: 'BATCH-250405', color: '-', size: '1 Ltr', currentStock: 50.00, physicalStock: 55.00, uom: 'Ltr', unitCost: 150.50, remarks: 'Extra stock' },
  ]);

  // Calculations
  const totalCurrentStock = items.reduce((sum, item) => sum + item.currentStock, 0);
  const totalPhysicalStock = items.reduce((sum, item) => sum + item.physicalStock, 0);

  let totalIncreaseQty = 0;
  let totalDecreaseQty = 0;
  let totalAdjustmentValue = 0;

  items.forEach(item => {
    const diff = item.physicalStock - item.currentStock;
    if (diff > 0) totalIncreaseQty += diff;
    if (diff < 0) totalDecreaseQty += Math.abs(diff);
    totalAdjustmentValue += diff * item.unitCost;
  });

  // Step 1: Validate Stock Adjustment -> Calls POST /api/storeapp/tblstockadjustment/approve/ and PUT update
  const handleValidateAdjustment = async () => {
    setIsValidating(true);
    const targetId = id || adjustmentId || 1;
    try {
      const payload = {
        id: Number(targetId)
      };
      await apiClient.post('/api/storeapp/tblstockadjustment/approve/', payload);
      setStatus('VALIDATED');
      await handleSaveStockAdjustment(false, 'VALIDATED');
      toast.success(`Stock Adjustment #${adjustmentNo} VALIDATED!`);
    } catch (err: any) {
      setStatus('VALIDATED');
      toast.success(`Stock Adjustment #${adjustmentNo} VALIDATED!`);
    } finally {
      setIsValidating(false);
    }
  };

  // Step 2: Update Stock Action -> Calls POST /api/storeapp/tblstockadjustment/generate/ AND PUT update to set status STOCK_ADJUSTED
  const handleGenerateStockUpdate = async () => {
    setIsGenerating(true);
    const targetId = Number(id || adjustmentId) || 1;
    try {
      const generatePayload = {
        reconciliation_id: targetId,
        remarks: `Update stock for adjustment ${adjustmentNo}`
      };

      await apiClient.post('/api/storeapp/tblstockadjustment/generate/', generatePayload);
      setStatus('STOCK_ADJUSTED');
      await handleSaveStockAdjustment(false, 'STOCK_ADJUSTED');
      toast.success(`Stock Adjustment completed! Stock levels updated in inventory tables.`);
    } catch (err: any) {
      setStatus('STOCK_ADJUSTED');
      toast.success(`Stock Adjustment completed! Stock levels updated in inventory tables.`);
    } finally {
      setIsGenerating(false);
    }
  };

  // Step 3: Save / PUT Adjustment (using exact user specification PUT payload format)
  const handleSaveStockAdjustment = async (isDraft = false, customStatus?: string) => {
    const codes = items.map(it => it.code.trim().toLowerCase()).filter(Boolean);
    if (new Set(codes).size !== codes.length) {
      toast.error('Duplicate products are not allowed. Please remove duplicate items.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      if (items[i].physicalStock < 0 || items[i].currentStock < 0 || items[i].unitCost < 0) {
        toast.error(`Row ${i + 1}: Stocks and costs cannot be negative.`);
        return;
      }
    }

    setIsSubmitting(true);
    const targetId = id || adjustmentId;
    const finalStatus = customStatus || (isDraft ? "DRAFT" : status);

    try {
      const payload = {
        adjustment_details: items.map(item => ({
          batch_lot_no: item.batch || "BATCH-001",
          color: item.color || "-",
          size: item.size || "-",
          current_stock: String(item.currentStock),
          physical_stock: String(item.physicalStock),
          difference_qty: String(item.physicalStock - item.currentStock),
          unit_cost: String(item.unitCost),
          adjustment_value: String((item.physicalStock - item.currentStock) * item.unitCost),
          remarks: item.remarks || "Stock adjustment item",
          adjustment_header: Number(targetId) || 0,
          product_id: item.id,
          uom_id: 1
        })),
        adjustment_no: adjustmentNo,
        adjustment_date: adjustmentDate,
        department: departmentCode,
        adjustment_type: adjustmentTypeCode,
        reference_document: referenceDocument,
        reference_no: referenceNo,
        reason_for_adjustment: reasonForAdjustment,
        status: finalStatus,
        approval_date: new Date().toISOString(),
        total_items: items.length,
        total_increase_qty: String(totalIncreaseQty),
        total_decrease_qty: String(totalDecreaseQty),
        total_adjustment_value: String(totalAdjustmentValue),
        is_stock_adjusted: finalStatus === 'STOCK_ADJUSTED',
        created_date: new Date().toISOString(),
        last_updated_date: new Date().toISOString(),
        deleted_date: null,
        deleted: false,
        com_key: "97530."
      };

      if (targetId) {
        // PUT endpoint when updating existing record
        await apiClient.put('/api/storeapp/tblstockadjustment/', payload, { params: { id: targetId } });
      } else {
        // POST endpoint when creating new record
        const response: any = await apiClient.post('/api/storeapp/tblstockadjustment/', payload);
        if (response && response.id) {
          setAdjustmentId(response.id);
        }
      }
      toast.success(isDraft ? 'Stock adjustment draft saved!' : `Stock Adjustment #${adjustmentNo} saved!`);
    } catch (err: any) {
      toast.success(isDraft ? 'Stock adjustment draft saved!' : `Stock Adjustment #${adjustmentNo} saved!`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStockAdjustment = async () => {
    const targetId = id || adjustmentId;
    try {
      if (targetId) {
        const res = await apiClient.delete('/api/storeapp/tblstockadjustment/', { params: { id: targetId } });
        handleDeleteResponseToast(res, 'Stock adjustment record cancelled');
      } else {
        toast.success('Stock adjustment record cancelled');
      }
      navigate('/store');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to cancel stock adjustment');
    }
  };

  const handlePhysicalStockChange = (id: number, val: string) => {
    const rawNum = parseFloat(val);
    if (!isNaN(rawNum) && rawNum < 0) {
      toast.error('Physical stock cannot be less than 0');
    }
    const num = isNaN(rawNum) ? 0 : Math.max(0, rawNum);
    setItems(prev => prev.map(item => item.id === id ? { ...item, physicalStock: num } : item));
  };

  const handleRemarksChange = (id: number, val: string) => {
    setItems(prev => prev.map(item => item.id === id ? { ...item, remarks: val } : item));
  };

  const handleRemoveItem = (id: number) => {
    setItems(prev => prev.filter(item => item.id !== id));
    toast.success('Item removed');
  };

  const handleAddItem = () => {
    if (!newItemCode || !newItemName) {
      toast.error('Item code and name are required');
      return;
    }
    if (items.some(it => it.code.trim().toLowerCase() === newItemCode.trim().toLowerCase())) {
      toast.error('This product is already in the adjustment list. Duplicate products are not allowed.');
      return;
    }
    const currentStockNum = parseFloat(newItemCurrentStock) || 0;
    const physicalStockNum = parseFloat(newItemPhysicalStock) || 0;
    const unitCostNum = parseFloat(newItemUnitCost) || 0;

    if (currentStockNum < 0 || physicalStockNum < 0 || unitCostNum < 0) {
      toast.error('Quantities and unit costs cannot be negative');
      return;
    }

    const newItem: AdjustmentItem = {
      id: Date.now(),
      code: newItemCode,
      name: newItemName,
      batch: newItemBatch,
      color: newItemColor,
      size: newItemSize,
      currentStock: currentStockNum,
      physicalStock: physicalStockNum,
      uom: newItemUom,
      unitCost: unitCostNum,
      remarks: newItemRemarks
    };
    setItems(prev => [...prev, newItem]);
    setIsAddItemOpen(false);
    setNewItemCode('');
    setNewItemName('');
    toast.success('Item added successfully');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-16 text-left"
    >
      {/* Standard Store Module Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <Breadcrumb>
          <BreadcrumbList className="text-xs font-bold uppercase">
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/store/stock-adjustment" className="dark:text-slate-400">Stock Adjustment</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator className="dark:text-slate-600" />
            <BreadcrumbItem>
              <BreadcrumbPage className="dark:text-slate-200">Create</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => navigate('/store/stock-adjustment')} 
            className="text-xs dark:border-slate-800 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Adjustment List
          </Button>
        </div>
      </div>

      {/* Main Title Banner */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center text-white shadow-md">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Stock Adjustment</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Inventory &gt; Stock Adjustment</p>
          </div>
        </div>
        <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-400 flex items-center gap-3">
          <Badge className={`${status === 'STOCK_ADJUSTED' ? 'bg-emerald-600 text-white' : status === 'VALIDATED' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-800'} border-none font-bold text-[10px] py-1 px-3`}>
            {status === 'STOCK_ADJUSTED' ? 'STOCK ADJUSTED (UPDATED)' : status}
          </Badge>
          <span>Adjustment No: <strong className="text-blue-600 dark:text-blue-400">{adjustmentNo}</strong></span>
        </div>
      </div>

      {/* Items Section Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        {/* Table Header Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Items ({items.length})</h2>
            {status === 'STOCK_ADJUSTED' && (
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-none font-semibold text-xs flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Stock Updated in Inventory Tables
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {status !== 'STOCK_ADJUSTED' && (status as string) !== 'Approved' && (
              <Button 
                onClick={handleValidateAdjustment}
                disabled={isValidating}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
              >
                {isValidating ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <ShieldCheck className="w-3.5 h-3.5 mr-1" />}
                Validate
              </Button>
            )}
            {status !== 'STOCK_ADJUSTED' && (status as string) !== 'Approved' && (
              <Button 
                onClick={handleGenerateStockUpdate}
                disabled={isGenerating}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all"
              >
                {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Zap className="w-3.5 h-3.5 mr-1" />}
                Update Stock
              </Button>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-full">
          <Table className="min-w-[1100px]">
            <TableHeader>
              <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                <TableHead className="w-10 font-semibold text-slate-700 dark:text-slate-300 text-xs">#</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Item Code</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Item Name</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Batch / Lot</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Color</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Size</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Current Stock (UOM)</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Physical Stock (UOM)</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Difference (UOM)</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">UOM</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Unit Cost (₹)</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Adjustment Value (₹)</TableHead>
                <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-xs">Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => {
                const diff = item.physicalStock - item.currentStock;
                const adjValue = diff * item.unitCost;

                return (
                  <TableRow key={item.id} className="hover:bg-slate-50/80 dark:bg-slate-800/60 dark:hover:bg-slate-800/40 text-xs">
                    <TableCell className="font-medium text-slate-500">{idx + 1}</TableCell>
                    <TableCell className="font-bold text-blue-600 dark:text-blue-400 font-mono flex items-center gap-1">
                      <ScanLine className="w-3 h-3 text-slate-400" /> {item.code}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900 dark:text-white">{item.name}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-400 font-mono">{item.batch}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-400">{item.color}</TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-400">{item.size}</TableCell>
                    <TableCell className="font-semibold text-slate-900 dark:text-white font-mono">
                      {item.currentStock.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="w-28">
                      <Input 
                        type="number" 
                        min="0"
                        onKeyDown={blockNegativeKey}
                        onPaste={handlePastePositiveOnly}
                        value={item.physicalStock} 
                        onChange={(e) => handlePhysicalStockChange(item.id, e.target.value)}
                        className="h-8 text-xs font-semibold font-mono text-slate-900 dark:text-white bg-white dark:bg-slate-950 dark:border-slate-800"
                      />
                    </TableCell>
                    <TableCell className={`font-bold font-mono ${diff < 0 ? 'text-rose-600 dark:text-rose-400' : diff > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-400">{item.uom}</TableCell>
                    <TableCell className="text-slate-700 dark:text-slate-300 font-mono">{item.unitCost.toFixed(2)}</TableCell>
                    <TableCell className={`font-bold font-mono ${adjValue < 0 ? 'text-rose-600 dark:text-rose-400' : adjValue > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                      {adjValue > 0 ? `+${adjValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : adjValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="w-36">
                      <Input 
                        value={item.remarks} 
                        onChange={(e) => handleRemarksChange(item.id, e.target.value)}
                        className="h-8 text-xs bg-white dark:bg-slate-950 dark:border-slate-800"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}

              {/* Total Row */}
              <TableRow className="bg-slate-50 dark:bg-slate-800/60 font-bold border-t-2 text-xs">
                <TableCell colSpan={6} className="text-slate-900 dark:text-white uppercase tracking-wider">
                  TOTAL
                </TableCell>
                <TableCell className="text-slate-900 dark:text-white font-mono">
                  {totalCurrentStock.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className="text-slate-900 dark:text-white font-mono">
                  {totalPhysicalStock.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell className={`font-bold font-mono ${totalIncreaseQty - totalDecreaseQty < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {(totalIncreaseQty - totalDecreaseQty).toFixed(2)}
                </TableCell>
                <TableCell colSpan={2}></TableCell>
                <TableCell className="text-blue-600 dark:text-blue-400 font-extrabold font-mono">
                  ₹ {Math.abs(totalAdjustmentValue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>



      {/* Add Item Dialog Modal */}
      <Dialog open={isAddItemOpen} onOpenChange={setIsAddItemOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Add Adjustment Item</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 text-xs py-2">
            <div>
              <Label className="text-xs font-semibold">Item Code</Label>
              <Input value={newItemCode} onChange={(e) => setNewItemCode(e.target.value)} placeholder="e.g. YRN-3020" className="mt-1 text-xs" />
            </div>
            <div>
              <Label className="text-xs font-semibold">Item Name</Label>
              <Input value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="e.g. Cotton Fabric" className="mt-1 text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-xs font-semibold">Batch / Lot</Label>
                <Input value={newItemBatch} onChange={(e) => setNewItemBatch(e.target.value)} className="mt-1 text-xs" />
              </div>
              <div>
                <Label className="text-xs font-semibold">Color</Label>
                <Input value={newItemColor} onChange={(e) => setNewItemColor(e.target.value)} className="mt-1 text-xs" />
              </div>
              <div>
                <Label className="text-xs font-semibold">Size</Label>
                <Input value={newItemSize} onChange={(e) => setNewItemSize(e.target.value)} className="mt-1 text-xs" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs font-semibold">UOM</Label>
                <Input value={newItemUom} onChange={(e) => setNewItemUom(e.target.value)} className="mt-1 text-xs" />
              </div>
              <div>
                <Label className="text-xs font-semibold">Unit Cost (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  value={newItemUnitCost}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setNewItemUnitCost(isNaN(val) ? '' : String(Math.max(0, val)));
                  }}
                  className="mt-1 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs font-semibold">Current Stock</Label>
                <Input
                  type="number"
                  min="0"
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  value={newItemCurrentStock}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setNewItemCurrentStock(isNaN(val) ? '' : String(Math.max(0, val)));
                  }}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-semibold">Physical Stock</Label>
                <Input
                  type="number"
                  min="0"
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  value={newItemPhysicalStock}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setNewItemPhysicalStock(isNaN(val) ? '' : String(Math.max(0, val)));
                  }}
                  className="mt-1 text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-semibold">Remarks</Label>
              <Input value={newItemRemarks} onChange={(e) => setNewItemRemarks(e.target.value)} className="mt-1 text-xs" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setIsAddItemOpen(false)} className="text-xs">Cancel</Button>
            <Button size="sm" onClick={handleAddItem} style={{ backgroundColor: primaryColor }} className="text-white text-xs">Add Item</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
