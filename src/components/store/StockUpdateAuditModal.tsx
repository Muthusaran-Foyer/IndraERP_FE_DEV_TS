import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowUpRight, 
  ArrowDownRight, 
  ShieldCheck, 
  Zap, 
  Loader2, 
  Building2, 
  Calendar, 
  Info,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { dropdownService } from '@/services/dropdownService';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';

interface StockUpdateAuditModalProps {
  open: boolean;
  onClose: () => void;
  adjustmentData: {
    id: number | string;
    adjustmentNo: string;
    adjustmentDate: string;
    reasonForAdjustment: string;
    referenceDocument: string;
    storeCode?: string;
    items: Array<{
      id: number;
      code: string;
      name: string;
      batch: string;
      color?: string;
      size?: string;
      currentStock: number;
      physicalStock: number;
      uom: string;
      unitCost: number;
      remarks?: string;
    }>;
  };
  onConfirm: (payload: { supplierId: number | null; scnDate: string; remarks: string }) => Promise<void>;
  isSubmitting: boolean;
}

export function StockUpdateAuditModal({
  open,
  onClose,
  adjustmentData,
  onConfirm,
  isSubmitting
}: StockUpdateAuditModalProps) {
  const { primaryColor } = useStore();
  const [suppliers, setSuppliers] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [scnDate, setScnDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [auditRemarks, setAuditRemarks] = useState<string>('');

  useEffect(() => {
    if (open) {
      // Pre-populate remarks
      setAuditRemarks(`Store Debit Note generated from Stock Adjustment ${adjustmentData?.adjustmentNo || 'SAJ-001'}`);
      
      // Load suppliers list
      dropdownService.getSuppliers()
        .then((res: any) => {
          const list = Array.isArray(res) ? res : res?.data || [];
          setSuppliers(list.map((s: any) => ({
            id: Number(s.id || s.supplier_id),
            name: String(s.supplier_name || s.com_name || s.name || `Supplier #${s.id}`)
          })));
        })
        .catch(err => {
          console.warn('Failed to load suppliers for Stock Audit modal', err);
        });
    }
  }, [open, adjustmentData]);

  // Compute metrics
  const items = adjustmentData?.items || [];
  let totalIncreaseQty = 0;
  let totalDecreaseQty = 0;
  let totalAdjustmentValue = 0;

  items.forEach(item => {
    const diff = item.physicalStock - item.currentStock;
    if (diff > 0) totalIncreaseQty += diff;
    if (diff < 0) totalDecreaseQty += Math.abs(diff);
    totalAdjustmentValue += diff * item.unitCost;
  });

  const handleConfirmAction = async () => {
    try {
      const suppId = selectedSupplierId ? Number(selectedSupplierId) : null;
      await onConfirm({
        supplierId: suppId,
        scnDate: scnDate || new Date().toISOString().split('T')[0],
        remarks: auditRemarks
      });
      onClose();
    } catch (err: any) {
      console.error('Failed stock update audit confirmation', err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && !isSubmitting && onClose()}>
      <DialogContent className="max-w-4xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden shadow-2xl rounded-2xl">
        {/* Header */}
        <DialogHeader className="bg-slate-50/80 dark:bg-slate-800/60 py-4 px-6 border-b border-slate-200 dark:border-slate-700/60 flex flex-row items-center justify-between">
          <DialogTitle className="text-lg font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2.5">
            <Zap className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Stock Update Audit & Store Debit Note Generation
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-5 text-left max-h-[80vh] overflow-y-auto">
          {/* Header Summary Card */}
          <div className="bg-slate-50/70 dark:bg-slate-800/30 rounded-xl p-4 border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Adjustment No</span>
              <span className="font-extrabold text-slate-900 dark:text-white font-mono">{adjustmentData?.adjustmentNo}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Adjustment Date</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{adjustmentData?.adjustmentDate}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Reference Doc</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{adjustmentData?.referenceDocument || '-'}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Reason</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">{adjustmentData?.reasonForAdjustment || '-'}</span>
            </div>
          </div>

          {/* Audit Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">Total Items</span>
                <span className="text-xl font-black text-blue-900 dark:text-blue-200 font-mono">{items.length}</span>
              </div>
              <Package className="h-8 w-8 text-blue-400/40" />
            </div>

            <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Total Increase (+)</span>
                <span className="text-xl font-black text-emerald-700 dark:text-emerald-300 font-mono">
                  +{totalIncreaseQty.toFixed(3)}
                </span>
              </div>
              <ArrowUpRight className="h-8 w-8 text-emerald-400/40" />
            </div>

            <div className="bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">Total Shortage (-)</span>
                <span className="text-xl font-black text-rose-700 dark:text-rose-300 font-mono">
                  -{totalDecreaseQty.toFixed(3)}
                </span>
              </div>
              <ArrowDownRight className="h-8 w-8 text-rose-400/40" />
            </div>
          </div>

          {/* Debit Note Parameters Section */}
          <div className="bg-slate-50/50 dark:bg-slate-800/20 rounded-xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-500" />
              Store Debit Note (SCN) Parameters
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase text-slate-500">Debit Note Date</Label>
                <Input 
                  type="date"
                  value={scnDate}
                  onChange={(e) => setScnDate(e.target.value)}
                  className="h-9 text-xs font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[10px] font-bold uppercase text-slate-500">Supplier Account (Optional for Debit Note)</Label>
                <CustomSearchSelect
                  options={suppliers.map(s => ({ value: String(s.id), label: s.name }))}
                  value={selectedSupplierId}
                  onChange={(val) => setSelectedSupplierId(val)}
                  placeholder="Select Supplier for Debit Note..."
                  className="h-9 text-xs font-semibold"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase text-slate-500">Audit Remarks</Label>
              <Textarea 
                rows={2}
                value={auditRemarks}
                onChange={(e) => setAuditRemarks(e.target.value)}
                placeholder="Enter audit notes for Store Debit Note..."
                className="text-xs font-semibold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          {/* Pre-fetched Line Items Audit Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Pre-fetched Stock Audit Items ({items.length})
              </h4>
              <span className="text-[11px] font-extrabold font-mono text-slate-600 dark:text-slate-400">
                Net Adjustment Value: ₹{totalAdjustmentValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-60 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-100/70 dark:bg-slate-800/60 sticky top-0">
                    <TableHead className="w-10 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">#</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">Item Code</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400">Item Name</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Current Stock</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Updated Stock</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Difference</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Unit Cost (₹)</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-slate-600 dark:text-slate-400 text-right">Debit / Value (₹)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, idx) => {
                    const diff = item.physicalStock - item.currentStock;
                    const val = diff * item.unitCost;

                    return (
                      <TableRow key={item.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 text-xs">
                        <TableCell className="font-medium text-slate-400">{idx + 1}</TableCell>
                        <TableCell className="font-bold text-blue-600 dark:text-blue-400 font-mono">{item.code}</TableCell>
                        <TableCell className="font-semibold text-slate-800 dark:text-slate-200">{item.name}</TableCell>
                        <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">
                          {item.currentStock.toFixed(3)} {item.uom}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-white">
                          {item.physicalStock.toFixed(3)} {item.uom}
                        </TableCell>
                        <TableCell className={`text-right font-bold font-mono ${diff < 0 ? 'text-rose-600 dark:text-rose-400' : diff > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                          {diff > 0 ? `+${diff.toFixed(3)}` : diff.toFixed(3)} {item.uom}
                        </TableCell>
                        <TableCell className="text-right font-mono text-slate-600 dark:text-slate-400">
                          {item.unitCost.toFixed(2)}
                        </TableCell>
                        <TableCell className={`text-right font-bold font-mono ${val < 0 ? 'text-rose-600 dark:text-rose-400' : val > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}`}>
                          {val > 0 ? `+${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50/80 dark:bg-slate-800/60 p-4 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
          <Button 
            variant="outline" 
            onClick={onClose}
            disabled={isSubmitting}
            className="text-xs font-semibold"
          >
            Cancel
          </Button>

          <Button 
            onClick={handleConfirmAction}
            disabled={isSubmitting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider shadow-md px-5 py-2 transition-all flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating Stock & Debit Note...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                Confirm & Update Stock (Generate Debit Note)
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
