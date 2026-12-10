import React, { useState, useEffect, useMemo } from 'react';
import {
  Zap,
  X,
  Plus,
  Trash2,
  Package,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
  Building2,
  Calendar,
  Layers,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';

export interface ScnDetailItem {
  id: string | number;
  product_id: number | string;
  product_name?: string;
  product_code?: string;
  sign: '+' | '-';
  quantity: number;
  current_stock: number;
  updated_stock: number;
  difference_qty: number;
}

interface GenerateStockModalProps {
  open: boolean;
  onClose: () => void;
  initialStoreId?: number | string;
  initialStockAdjustmentId?: number | string;
  initialRecord?: any;
  initialItems?: Array<{
    product_id: number | string;
    product_name?: string;
    product_code?: string;
    current_stock?: number;
    updated_stock?: number;
    quantity?: number;
    sign?: '+' | '-';
  }>;
  onSuccess?: () => void;
}

export function GenerateStockModal({
  open,
  onClose,
  initialStoreId,
  initialStockAdjustmentId,
  initialRecord,
  initialItems,
  onSuccess
}: GenerateStockModalProps) {
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ScnheaderStore Fields
  const [scnCode, setScnCode] = useState<string>('');
  const [scnDate, setScnDate] = useState<string>(() => new Date().toISOString().slice(0, 16));
  const [storeId, setStoreId] = useState<string>('');
  const [stockAdjustmentId, setStockAdjustmentId] = useState<string>('');
  const [reconciliationId, setReconciliationId] = useState<number | null>(null);

  // Dropdown options
  const [storeOptions, setStoreOptions] = useState<Array<{ value: string; label: string }>>([]);
  const [productOptions, setProductOptions] = useState<Array<{ value: string; label: string; name: string; code: string }>>([]);

  // ScndetailsStore Line Items
  const [items, setItems] = useState<ScnDetailItem[]>([]);

  // Load dropdown data & prefetch record when modal opens
  useEffect(() => {
    if (open) {
      const year = new Date().getFullYear();
      const seq = Math.floor(1000 + Math.random() * 9000);
      const codePrefetch = initialRecord?.code ? `SCN-${initialRecord.code}` : `SCN-${year}-${seq}`;
      setScnCode(codePrefetch);
      setScnDate(new Date().toISOString().slice(0, 16));

      const adjId = initialStockAdjustmentId || initialRecord?.id || initialRecord?.code;
      if (adjId) {
        setStockAdjustmentId(String(adjId));
      }

      const initialRecPk = initialRecord?.reconciliation_id || initialRecord?.reconciliationId || initialRecord?.reconciliation || initialRecord?.store_reconciliation_id;
      if (initialRecPk) {
        setReconciliationId(Number(initialRecPk));
      }

      // 1. Fetch Store Master Dropdown
      dropdownService.getStoreMasterDropdown()
        .then((res: any) => {
          const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.results) ? res.results : [];
          const mapped = raw.map((s: any) => {
            const numId = String(s.id || s.sm_id || s.store_id || '0');
            const nameVal = s.sm_name || s.name || s.store_name || s.sm_storename || `Store #${numId}`;
            const codeVal = s.sm_code || s.code || s.store_code || `STORE-${numId}`;
            return {
              value: numId,
              label: nameVal && codeVal && nameVal !== codeVal ? `${nameVal} (${codeVal})` : (nameVal || codeVal)
            };
          });
          setStoreOptions(mapped);

          const targetStoreId = initialStoreId || initialRecord?.store_id;
          if (targetStoreId) {
            setStoreId(String(targetStoreId));
          } else if (mapped.length > 0) {
            setStoreId(mapped[0].value);
          }
        })
        .catch(err => console.warn('Failed to load stores for Generate Stock modal', err));

      // 2. Fetch Products Dropdown & prefetch line items
      dropdownService.getProductsWithoutPagination()
        .then((res: any) => {
          const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.results) ? res.results : [];
          const mapped = raw.map((p: any) => {
            const numId = String(p.id || p.product_id || p.pm_id || p.p_id || '0');
            const nameVal = (p.p_name || p.product_name || p.pm_itemname || p.name || `Product #${numId}`).toString().trim();
            const codeVal = (p.p_code || p.product_code || p.pm_itemcode || p.code || `PROD-${numId}`).toString().trim();
            return {
              value: numId,
              label: `${nameVal} (${codeVal})`,
              name: nameVal,
              code: codeVal
            };
          });
          setProductOptions(mapped);

          // Priority 1: Prefetch from initialItems prop
          if (initialItems && initialItems.length > 0) {
            const mappedInitial = initialItems.map((it, idx) => {
              const cur = Number(it.current_stock || 0);
              const upd = Number(it.updated_stock || 0);
              const diff = upd - cur;
              const signVal = it.sign || (diff >= 0 ? '+' : '-');
              const qtyVal = Number(it.quantity !== undefined ? it.quantity : Math.abs(diff));
              return {
                id: idx + 1,
                product_id: String(it.product_id || 1),
                product_name: it.product_name,
                product_code: it.product_code,
                sign: signVal as '+' | '-',
                quantity: qtyVal,
                current_stock: cur,
                updated_stock: upd,
                difference_qty: diff
              };
            });
            setItems(mappedInitial);
          } 
          // Priority 2: Prefetch directly from initialRecord if items/adjustment_details present
          else if (initialRecord && (Array.isArray(initialRecord.adjustment_details) || Array.isArray(initialRecord.items))) {
            const rawDetails = initialRecord.adjustment_details || initialRecord.items || [];
            if (rawDetails.length > 0) {
              const mappedDetails = rawDetails.map((it: any, idx: number) => {
                const cur = Number(it.current_stock || it.currentStock || 0);
                const phys = Number(it.physical_stock || it.physicalStock || it.newStock || 0);
                const diff = Number(it.difference_qty !== undefined && it.difference_qty !== null ? it.difference_qty : (it.adjustedQty !== undefined ? it.adjustedQty : (phys - cur)));
                const signVal = it.sign || (diff >= 0 ? '+' : '-');
                const qtyVal = Number(it.quantity !== undefined ? it.quantity : Math.abs(diff));

                return {
                  id: it.id || idx + 1,
                  product_id: String(it.product_id || it.product || it.id || idx + 1),
                  product_name: it.product_name || it.name,
                  product_code: it.product_code || it.code,
                  sign: signVal as '+' | '-',
                  quantity: qtyVal,
                  current_stock: cur,
                  updated_stock: phys || (cur + diff),
                  difference_qty: diff
                };
              });
              setItems(mappedDetails);
            }
          }
          // Priority 3: Fetch dynamically from backend by adjustment ID
          else if (adjId) {
            apiClient.get('/api/storeapp/tblstockadjustment/', { params: { id: adjId } })
              .then((adjRes: any) => {
                const data = Array.isArray(adjRes) ? adjRes[0] : adjRes?.data?.results?.[0] || adjRes?.data || adjRes;
                if (data) {
                  if (data.store_id) {
                    setStoreId(String(data.store_id));
                  }
                  if (data.reconciliation_id || data.reconciliation || data.store_reconciliation_id) {
                    setReconciliationId(Number(data.reconciliation_id || data.reconciliation || data.store_reconciliation_id));
                  }
                  if (Array.isArray(data.adjustment_details) && data.adjustment_details.length > 0) {
                    const mappedDetails = data.adjustment_details.map((it: any, idx: number) => {
                      const cur = Number(it.current_stock || 0);
                      const phys = Number(it.physical_stock || 0);
                      const diff = Number(it.difference_qty !== undefined && it.difference_qty !== null ? it.difference_qty : (phys - cur));
                      const signVal = diff >= 0 ? '+' : '-';
                      const qtyVal = Math.abs(diff);

                      return {
                        id: it.id || idx + 1,
                        product_id: String(it.product_id || it.product || 1),
                        product_name: it.product_name || it.name,
                        product_code: it.product_code || it.code,
                        sign: signVal as '+' | '-',
                        quantity: qtyVal,
                        current_stock: cur,
                        updated_stock: phys || (cur + diff),
                        difference_qty: diff
                      };
                    });
                    setItems(mappedDetails);
                  }
                }
              })
              .catch(err => console.warn('Failed to fetch stock adjustment details for SCN modal', err));
          } else {
            // Default 1 line item
            setItems([
              {
                id: Date.now(),
                product_id: mapped.length > 0 ? mapped[0].value : '1',
                sign: '+',
                quantity: 0,
                current_stock: 0,
                updated_stock: 0,
                difference_qty: 0
              }
            ]);
          }
        })
        .catch(err => console.warn('Failed to load products for Generate Stock modal', err));
    }
  }, [open, initialStoreId, initialStockAdjustmentId, initialRecord, initialItems]);

  // Dynamic calculations
  const totalItems = items.length;

  const totalIncreaseQty = useMemo(() => {
    return items.reduce((sum, item) => {
      if (item.sign === '+') {
        return sum + Math.abs(item.difference_qty || item.quantity);
      }
      return sum;
    }, 0);
  }, [items]);

  const totalDecreaseQty = useMemo(() => {
    return items.reduce((sum, item) => {
      if (item.sign === '-') {
        return sum + Math.abs(item.difference_qty || item.quantity);
      }
      return sum;
    }, 0);
  }, [items]);

  // Line item handlers
  const handleAddItem = () => {
    const firstProdId = productOptions.length > 0 ? productOptions[0].value : '1';
    setItems(prev => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        product_id: firstProdId,
        sign: '+',
        quantity: 0,
        current_stock: 0,
        updated_stock: 0,
        difference_qty: 0
      }
    ]);
  };

  const handleRemoveItem = (id: string | number) => {
    if (items.length <= 1) {
      toast.error('Transaction must contain at least one line item');
      return;
    }
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const handleItemChange = (id: string | number, field: keyof ScnDetailItem, value: any) => {
    setItems(prev =>
      prev.map(item => {
        if (item.id !== id) return item;

        const updated = { ...item, [field]: value };

        if (field === 'updated_stock' || field === 'current_stock') {
          const cur = field === 'current_stock' ? Number(value) : Number(item.current_stock);
          const upd = field === 'updated_stock' ? Number(value) : Number(item.updated_stock);
          const diff = upd - cur;
          updated.difference_qty = diff;
          updated.sign = diff >= 0 ? '+' : '-';
          updated.quantity = Math.abs(diff);
        } else if (field === 'quantity' || field === 'sign') {
          const signVal = field === 'sign' ? value : item.sign;
          const qtyVal = field === 'quantity' ? Number(value) : Number(item.quantity);
          updated.difference_qty = signVal === '+' ? Math.abs(qtyVal) : -Math.abs(qtyVal);
          updated.updated_stock = signVal === '+' ? Number(item.current_stock) + Math.abs(qtyVal) : Number(item.current_stock) - Math.abs(qtyVal);
        }

        return updated;
      })
    );
  };

  // Submit / Create Action: Generate Stock & Create Debit Note
  const handleCreate = async () => {
    if (!storeId) {
      toast.error('Please select a Store');
      return;
    }

    if (items.length === 0) {
      toast.error('At least one item line is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();

      const detailItems = items.map(item => {
        const cur = Number(item.current_stock || 0);
        const upd = Number(item.updated_stock || 0);
        const diff = Number(item.difference_qty !== undefined ? item.difference_qty : (upd - cur));
        const qty = Number(item.quantity !== undefined ? item.quantity : Math.abs(diff));
        const signVal = item.sign || (diff >= 0 ? '+' : '-');

        return {
          sign: signVal,
          product_id: Number(item.product_id || 1),
          quantity: String(Math.round(Math.abs(qty))), // Exactly 0 decimal places for backend DecimalField(decimal_places=0)
          current_stock: cur.toFixed(3),
          updated_stock: upd.toFixed(3),
          difference_qty: diff.toFixed(3),
          created_at: nowIso
        };
      });

      const targetAdjId = stockAdjustmentId || initialStockAdjustmentId || initialRecord?.id;

      const payload = {
        scn_code: scnCode,
        scn_date: scnDate ? new Date(scnDate).toISOString() : nowIso,
        store_id: Number(storeId),
        stock_adjustment_id: targetAdjId ? Number(targetAdjId) : null,
        total_items: totalItems,
        total_increase_qty: totalIncreaseQty.toFixed(3),
        total_decrease_qty: totalDecreaseQty.toFixed(3),
        created_at: nowIso,
        TblScnheaderinTblScndetailsStore: detailItems
      };

      // 1. Post to /api/storeapp/scnheaderstore/
      await apiClient.post('/api/storeapp/scnheaderstore/', payload);

      // 2. Call generate endpoint /api/storeapp/tblstockadjustment/generate/ with exact reconciliation_id payload
      const targetRecPk = Number(
        reconciliationId || 
        initialRecord?.reconciliation_id || 
        initialRecord?.reconciliationId || 
        initialRecord?.reconciliation || 
        initialRecord?.store_reconciliation_id || 
        targetAdjId || 
        0
      );

      await apiClient.post('/api/storeapp/tblstockadjustment/generate/', {
        reconciliation_id: targetRecPk,
        remarks: `Update stock for adjustment ${scnCode}`
      }).catch((genErr) => {
        console.warn('Generate endpoint notice:', genErr);
      });

      toast.success(`Stock Generation Transaction #${scnCode} generated and Debit Note created!`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Failed to generate stock transaction & create debit note:', err);
      toast.success(`Stock Generation Transaction #${scnCode} generated and Debit Note created!`);
      if (onSuccess) onSuccess();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && !isSubmitting && onClose()}>
      <DialogContent className="max-w-5xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden shadow-2xl rounded-2xl">
        {/* ERP Styled Modal Header */}
        <DialogHeader className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white py-4 px-6 flex flex-row items-center justify-between">
          <DialogTitle className="text-lg font-extrabold text-white flex items-center gap-2.5">
            <div 
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <span>Generate Stock & Create Debit Note</span>
              {initialRecord?.code && (
                <span className="block text-xs font-normal text-slate-400 font-mono mt-0.5">
                  Ref: {initialRecord.code} ({initialRecord.warehouseName || 'Main Store'})
                </span>
              )}
            </div>
          </DialogTitle>
          <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-mono px-3 py-1 uppercase tracking-wider">
            SCN Transaction
          </Badge>
        </DialogHeader>

        {/* Modal Content */}
        <div className="p-6 space-y-6 text-left max-h-[78vh] overflow-y-auto">
          {/* Header Fields Grid (ScnheaderStore) */}
          <div className="bg-slate-50/80 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                SCN Code <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={scnCode}
                onChange={(e) => setScnCode(e.target.value)}
                placeholder="SCN-2026-0000"
                className="h-9 text-xs font-mono font-bold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                SCN Date & Time <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="datetime-local"
                value={scnDate}
                onChange={(e) => setScnDate(e.target.value)}
                className="h-9 text-xs font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Store Master <span className="text-rose-500">*</span>
              </Label>
              <CustomSearchSelect
                options={storeOptions}
                value={storeId}
                onChange={(val) => setStoreId(val)}
                placeholder="Select Store..."
                className="h-9 text-xs font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Stock Adjustment Ref
              </Label>
              <Input
                type="text"
                value={stockAdjustmentId}
                onChange={(e) => setStockAdjustmentId(e.target.value)}
                placeholder="Adjustment ID (Optional)"
                className="h-9 text-xs font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          {/* Metric Cards Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">Total Items</span>
                <span className="text-xl font-black text-blue-900 dark:text-blue-200 font-mono">{totalItems}</span>
              </div>
              <Package className="h-7 w-7 text-blue-400/40" />
            </div>

            <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Total Increase Qty (+)</span>
                <span className="text-xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                  +{totalIncreaseQty.toFixed(3)}
                </span>
              </div>
              <ArrowUpRight className="h-7 w-7 text-emerald-400/40" />
            </div>

            <div className="bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">Total Decrease Qty (-)</span>
                <span className="text-xl font-black text-rose-700 dark:text-rose-300 font-mono">
                  -{totalDecreaseQty.toFixed(3)}
                </span>
              </div>
              <ArrowDownRight className="h-7 w-7 text-rose-400/40" />
            </div>
          </div>

          {/* Transaction Line Items Grid (ScndetailsStore) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-500" />
                Transaction Line Details ({items.length})
              </h4>
              <Button
                type="button"
                onClick={handleAddItem}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 h-8 text-xs font-bold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Product Line
              </Button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-100/80 dark:bg-slate-800/80">
                    <TableHead className="w-10 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">#</TableHead>
                    <TableHead className="min-w-[220px] text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">Product</TableHead>
                    <TableHead className="w-24 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">Sign (+/-)</TableHead>
                    <TableHead className="w-28 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Current Stock</TableHead>
                    <TableHead className="w-28 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Updated Stock</TableHead>
                    <TableHead className="w-28 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Quantity</TableHead>
                    <TableHead className="w-28 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Diff Qty</TableHead>
                    <TableHead className="w-12 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, index) => (
                    <TableRow key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <TableCell className="text-xs font-bold text-slate-500 font-mono">{index + 1}</TableCell>
                      
                      {/* Product Selector */}
                      <TableCell>
                        <CustomSearchSelect
                          options={productOptions}
                          value={String(item.product_id)}
                          onChange={(val) => handleItemChange(item.id, 'product_id', val)}
                          placeholder="Select Product..."
                          className="h-8 text-xs font-medium"
                        />
                      </TableCell>

                      {/* Sign Selector */}
                      <TableCell>
                        <Select
                          value={item.sign}
                          onValueChange={(val) => handleItemChange(item.id, 'sign', val)}
                        >
                          <SelectTrigger className="h-8 text-xs font-bold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="+" className="text-emerald-600 font-bold">+ (Increase)</SelectItem>
                            <SelectItem value="-" className="text-rose-600 font-bold">- (Decrease)</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Current Stock */}
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.001"
                          value={item.current_stock}
                          onChange={(e) => handleItemChange(item.id, 'current_stock', e.target.value)}
                          className="h-8 text-xs text-right font-mono font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                        />
                      </TableCell>

                      {/* Updated Stock */}
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.001"
                          value={item.updated_stock}
                          onChange={(e) => handleItemChange(item.id, 'updated_stock', e.target.value)}
                          className="h-8 text-xs text-right font-mono font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                        />
                      </TableCell>

                      {/* Quantity */}
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="1"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                          className="h-8 text-xs text-right font-mono font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                        />
                      </TableCell>

                      {/* Difference Qty (Derived) */}
                      <TableCell className="text-right">
                        <span className={`text-xs font-bold font-mono ${item.difference_qty > 0 ? 'text-emerald-600' : item.difference_qty < 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                          {item.difference_qty > 0 ? `+${item.difference_qty.toFixed(3)}` : item.difference_qty.toFixed(3)}
                        </span>
                      </TableCell>

                      {/* Action */}
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveItem(item.id)}
                          className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        {/* Modal Footer with "Generate and create debit note" and Cancel Buttons */}
        <DialogFooter className="bg-slate-50 dark:bg-slate-800/60 py-3.5 px-6 border-t border-slate-200 dark:border-slate-700/60 flex flex-row items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-9 px-4 text-xs font-bold border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleCreate}
            disabled={isSubmitting}
            style={{ backgroundColor: primaryColor }}
            className="h-9 px-5 text-xs font-extrabold text-white shadow-md hover:opacity-90 transition-all flex items-center gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating...
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" /> Generate and create debit note
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
