import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import {
  Download,
  Printer,
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileText,
  User,
  Scale,
  DollarSign,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { downloadElementAsImage } from '@/utils/exportAsImage';
import { useQuery } from '@tanstack/react-query';
import { yepService } from '@/services/store/yepService';
import { storeMasterService } from '@/services/config/storeMasterService';
import { cn } from '@/lib/utils';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

export interface YepDetailRow {
  id?: number;
  product_code?: string;
  article_no?: string;
  product_name: string;
  uom_name: string;
  opening_stock_qty: number;
  unit_cost: number;
  opening_stock_value: number;
  goods_inward_qty: number;
  dispatch_qty: number;
  adjustment_increase_qty: number;
  adjustment_decrease_qty: number;
  net_adjustment_qty: number;
  debit_note_qty: number;
  debit_note_value: number;
  calculated_closing_stock: number;
  physical_closing_stock: number;
  variance_qty: number;
  variance_value: number;
  new_year_opening_stock: number;
  is_reconciled: boolean;
  is_variance_adjusted: boolean;
  remarks: string;
  yep_header?: number;
  product_id?: number | null;
  uom_id?: number | null;
  store_id?: number | null;
}

export default function YepCreatePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const isEdit = Boolean(id);

  // Stores dropdown
  const [storeOptions, setStoreOptions] = useState<{ label: string; value: string }[]>([]);
  useEffect(() => {
    storeMasterService.getStores(1, '').then((res: any) => {
      const list = Array.isArray(res?.results) ? res.results : (Array.isArray(res) ? res : []);
      setStoreOptions(list.map((s: any) => ({
        label: s.sm_name || s.store_name || s.name || `Store #${s.id}`,
        value: String(s.id)
      })));
    }).catch(console.error);
  }, []);

  // Form Header State
  const [storeId, setStoreId] = useState<number>(10);
  const [storeName, setStoreName] = useState<string>('TN store');
  const [yepCode, setYepCode] = useState<string>('YEP-2026-2027-10-001');
  const [fiscalYear, setFiscalYear] = useState<string>('2026-2027');
  const [auditClosingDate, setAuditClosingDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [preparedByAuditor, setPreparedByAuditor] = useState<string>('Kavitha');
  const [auditStatus, setAuditStatus] = useState<string>('Closed');
  const [closingRemarks, setClosingRemarks] = useState<string>('');

  // Audit metadata & flags
  const [auditorUsername, setAuditorUsername] = useState<string>('Kavitha');
  const [approvedByUsername, setApprovedByUsername] = useState<string>('Kavitha');
  const [createdByUsername, setCreatedByUsername] = useState<string>('Kavitha');
  const [auditorUser, setAuditorUser] = useState<number | null>(30030);
  const [approvedBy, setApprovedBy] = useState<number | null>(30030);
  const [createdBy, setCreatedBy] = useState<number | null>(30030);
  const [approvalDate, setApprovalDate] = useState<string | null>(null);
  const [createdDate, setCreatedDate] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<string>('PENDING');
  const [comKey, setComKey] = useState<any>(null);

  // Status flags
  const [isStockReconciled, setIsStockReconciled] = useState<boolean>(true);
  const [isDebitNoteProcessed, setIsDebitNoteProcessed] = useState<boolean>(true);
  const [isOpeningStockUpdated, setIsOpeningStockUpdated] = useState<boolean>(true);
  const [isYearClosed, setIsYearClosed] = useState<boolean>(true);
  const [isAuditVerified, setIsAuditVerified] = useState<boolean>(true);
  const [isApproved, setIsApproved] = useState<boolean>(true);

  // Line items (yep_details)
  const [items, setItems] = useState<YepDetailRow[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Load existing YEP record if in edit mode
  const { data: existingData, isLoading: isLoadingExisting } = useQuery({
    queryKey: ['yepDetailEdit', id],
    queryFn: async () => {
      if (!id) return null;
      return await yepService.getById(id);
    },
    enabled: isEdit,
  });

  const parseNum = (val: any): number => {
    if (val === null || val === undefined) return 0;
    const n = typeof val === 'number' ? val : parseFloat(val);
    return isNaN(n) ? 0 : n;
  };

  useEffect(() => {
    if (isEdit && existingData) {
      const raw = Array.isArray(existingData)
        ? existingData[0]
        : (existingData?.data ? (Array.isArray(existingData.data) ? existingData.data[0] : existingData.data) : existingData);

      if (raw) {
        if (raw.store_id) setStoreId(Number(raw.store_id));
        if (raw.store_name) setStoreName(raw.store_name);
        if (raw.yep_code) setYepCode(raw.yep_code);
        if (raw.fiscal_year) setFiscalYear(raw.fiscal_year);
        if (raw.audit_closing_date) setAuditClosingDate(raw.audit_closing_date);
        if (raw.prepared_by_auditor) setPreparedByAuditor(raw.prepared_by_auditor);
        if (raw.audit_status) setAuditStatus(raw.audit_status);
        if (raw.closing_remarks !== undefined) setClosingRemarks(raw.closing_remarks || '');

        setAuditorUsername(raw.auditor_username || raw.prepared_by_auditor || 'Kavitha');
        setApprovedByUsername(raw.approved_by_username || 'Kavitha');
        setCreatedByUsername(raw.created_by_username || 'Kavitha');
        setAuditorUser(raw.auditor_user || 30030);
        setApprovedBy(raw.approved_by || 30030);
        setCreatedBy(raw.created_by || 30030);
        setApprovalDate(raw.approval_date || null);
        setCreatedDate(raw.created_date || null);
        setApprovalStatus(raw.approvalstatus || 'PENDING');
        setComKey(raw.com_key || null);

        setIsStockReconciled(raw.is_stock_reconciled !== undefined ? Boolean(raw.is_stock_reconciled) : true);
        setIsDebitNoteProcessed(raw.is_debit_note_processed !== undefined ? Boolean(raw.is_debit_note_processed) : true);
        setIsOpeningStockUpdated(raw.is_opening_stock_updated !== undefined ? Boolean(raw.is_opening_stock_updated) : true);
        setIsYearClosed(raw.is_year_closed !== undefined ? Boolean(raw.is_year_closed) : true);
        setIsAuditVerified(raw.is_audit_verified !== undefined ? Boolean(raw.is_audit_verified) : true);
        setIsApproved(raw.is_approved !== undefined ? Boolean(raw.is_approved) : true);

        const details = raw.yep_details || raw.items || raw.details || [];
        if (Array.isArray(details) && details.length > 0) {
          const mapped: YepDetailRow[] = details.map((d: any) => {
            const openQty = parseNum(d.opening_stock_qty);
            const cost = parseNum(d.unit_cost);
            const openVal = parseNum(d.opening_stock_value) || (openQty * cost);
            const inward = parseNum(d.goods_inward_qty);
            const dispatch = parseNum(d.dispatch_qty);
            const inc = parseNum(d.adjustment_increase_qty);
            const dec = parseNum(d.adjustment_decrease_qty);
            const netAdj = parseNum(d.net_adjustment_qty) || (inc - dec);
            const dnQty = parseNum(d.debit_note_qty);
            const dnVal = parseNum(d.debit_note_value);
            const calcClosing = parseNum(d.calculated_closing_stock) || (openQty + inward - dispatch + netAdj);
            const physClosing = parseNum(d.physical_closing_stock ?? calcClosing);
            const varQty = parseNum(d.variance_qty) || (physClosing - calcClosing);
            const varVal = parseNum(d.variance_value) || (varQty * cost);
            const newYearOpen = parseNum(d.new_year_opening_stock ?? physClosing);

            return {
              id: d.id,
              product_code: d.product_code || '',
              article_no: d.article_no || '',
              product_name: d.product_name || 'Item',
              uom_name: d.uom_name || 'Pcs',
              opening_stock_qty: openQty,
              unit_cost: cost,
              opening_stock_value: openVal,
              goods_inward_qty: inward,
              dispatch_qty: dispatch,
              adjustment_increase_qty: inc,
              adjustment_decrease_qty: dec,
              net_adjustment_qty: netAdj,
              debit_note_qty: dnQty,
              debit_note_value: dnVal,
              calculated_closing_stock: calcClosing,
              physical_closing_stock: physClosing,
              variance_qty: varQty,
              variance_value: varVal,
              new_year_opening_stock: newYearOpen,
              is_reconciled: Boolean(d.is_reconciled ?? true),
              is_variance_adjusted: Boolean(d.is_variance_adjusted ?? false),
              remarks: d.remarks || 'Reconciled from Approved Stock Adjustment & Debit Notes',
              yep_header: d.yep_header || Number(id),
              product_id: d.product_id,
              uom_id: d.uom_id,
              store_id: d.store_id || raw.store_id || 10,
            };
          });
          setItems(mapped);
        }
      }
    }
  }, [isEdit, existingData, id]);

  // Handle line item field change with real-time recalculations
  const handleItemChange = (index: number, field: keyof YepDetailRow, value: any) => {
    let sanitizedVal = value;
    if (['opening_stock_qty', 'unit_cost', 'physical_closing_stock'].includes(field as string)) {
      const num = parseNum(value);
      if (num < 0) {
        sanitizedVal = 0;
      }
    }

    setItems((prev) => {
      const updated = [...prev];
      const cur = { ...updated[index], [field]: sanitizedVal };

      if (field === 'physical_closing_stock' || field === 'unit_cost') {
        const phys = parseNum(cur.physical_closing_stock);
        const cost = parseNum(cur.unit_cost);
        const calc = parseNum(cur.calculated_closing_stock);
        const varQty = phys - calc;
        cur.variance_qty = varQty;
        cur.variance_value = varQty * cost;
        cur.new_year_opening_stock = phys;
      }

      updated[index] = cur;
      return updated;
    });
  };

  const handleAddItem = () => {
    if (items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item?.product_code && !item?.article_no) {
          toast.error(`Please select a product for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    const newItem: YepDetailRow = {
      product_code: `PMR0000${items.length + 10}`,
      article_no: '',
      product_name: `Store Item ${items.length + 1}`,
      uom_name: 'Pcs',
      opening_stock_qty: 100,
      unit_cost: 100,
      opening_stock_value: 10000,
      goods_inward_qty: 0,
      dispatch_qty: 0,
      adjustment_increase_qty: 0,
      adjustment_decrease_qty: 0,
      net_adjustment_qty: 0,
      debit_note_qty: 0,
      debit_note_value: 0,
      calculated_closing_stock: 100,
      physical_closing_stock: 100,
      variance_qty: 0,
      variance_value: 0,
      new_year_opening_stock: 100,
      is_reconciled: true,
      is_variance_adjusted: false,
      remarks: 'Reconciled from Audit',
      store_id: storeId,
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Real-time totals computation matching the exact payload fields
  const totals = useMemo(() => {
    let openQty = 0;
    let openVal = 0;
    let adjQty = 0;
    let dnQty = 0;
    let dnVal = 0;
    let closingQty = 0;
    let closingVal = 0;
    let varQty = 0;
    let varVal = 0;

    items.forEach((it) => {
      const oQ = parseNum(it.opening_stock_qty);
      const cost = parseNum(it.unit_cost);
      const pQ = parseNum(it.physical_closing_stock);
      const vQ = parseNum(it.variance_qty);
      const vV = parseNum(it.variance_value);
      const nA = parseNum(it.net_adjustment_qty);
      const dQ = parseNum(it.debit_note_qty);
      const dV = parseNum(it.debit_note_value);

      openQty += oQ;
      openVal += parseNum(it.opening_stock_value) || (oQ * cost);
      adjQty += nA;
      dnQty += dQ;
      dnVal += dV;
      closingQty += pQ;
      closingVal += (pQ * cost);
      varQty += vQ;
      varVal += vV;
    });

    return {
      openQty,
      openVal,
      adjQty,
      dnQty,
      dnVal,
      closingQty,
      closingVal,
      varQty,
      varVal,
    };
  }, [items]);

  // Form Submit Handler matching the exact PUT payload requested
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const prodCodes = items.map(it => (it.product_code || it.article_no || '').trim().toLowerCase()).filter(Boolean);
    if (new Set(prodCodes).size !== prodCodes.length) {
      toast.error('Duplicate products are not allowed. Please enter unique products for each row.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (
        parseNum(it.opening_stock_qty) < 0 ||
        parseNum(it.unit_cost) < 0 ||
        parseNum(it.physical_closing_stock) < 0
      ) {
        toast.error(`Row ${i + 1}: Stocks and costs cannot be negative.`);
        return;
      }
    }

    setIsSaving(true);

    try {
      if (isEdit) {
        // Construct exact PUT payload as specified by user
        const putPayload: Record<string, any> = {
          id: Number(id),
          yep_details: items.map((it) => ({
            ...(it.id ? { id: it.id } : {}),
            product_code: it.product_code || '',
            article_no: it.article_no || '',
            product_name: it.product_name,
            uom_name: it.uom_name || 'Pcs',
            opening_stock_qty: String(parseNum(it.opening_stock_qty).toFixed(3)),
            unit_cost: String(parseNum(it.unit_cost).toFixed(2)),
            opening_stock_value: String(parseNum(it.opening_stock_value).toFixed(2)),
            goods_inward_qty: String(parseNum(it.goods_inward_qty).toFixed(3)),
            dispatch_qty: String(parseNum(it.dispatch_qty).toFixed(3)),
            adjustment_increase_qty: String(parseNum(it.adjustment_increase_qty).toFixed(3)),
            adjustment_decrease_qty: String(parseNum(it.adjustment_decrease_qty).toFixed(3)),
            net_adjustment_qty: String(parseNum(it.net_adjustment_qty).toFixed(3)),
            debit_note_qty: String(parseNum(it.debit_note_qty).toFixed(3)),
            debit_note_value: String(parseNum(it.debit_note_value).toFixed(2)),
            calculated_closing_stock: String(parseNum(it.calculated_closing_stock).toFixed(3)),
            physical_closing_stock: String(parseNum(it.physical_closing_stock).toFixed(3)),
            variance_qty: String(parseNum(it.variance_qty).toFixed(3)),
            variance_value: String(parseNum(it.variance_value).toFixed(2)),
            new_year_opening_stock: String(parseNum(it.new_year_opening_stock).toFixed(3)),
            is_reconciled: Boolean(it.is_reconciled),
            is_variance_adjusted: Boolean(it.is_variance_adjusted),
            remarks: it.remarks || 'Reconciled from Approved Stock Adjustment & Debit Notes',
            yep_header: Number(id),
            product_id: it.product_id || 30595,
            uom_id: it.uom_id || 3,
            store_id: it.store_id || storeId,
          })),
          store_name: storeName,
          auditor_username: auditorUsername,
          approved_by_username: approvedByUsername,
          created_by_username: createdByUsername,
          yep_code: yepCode,
          fiscal_year: fiscalYear,
          audit_closing_date: auditClosingDate,
          prepared_by_auditor: preparedByAuditor,
          audit_status: auditStatus,
          closing_remarks: closingRemarks || '',
          total_items: items.length,
          total_opening_stock_qty: String(totals.openQty.toFixed(3)),
          total_opening_stock_value: String(totals.openVal.toFixed(2)),
          total_adjustment_qty: String(totals.adjQty.toFixed(3)),
          total_debit_note_qty: String(totals.dnQty.toFixed(3)),
          total_debit_note_value: String(totals.dnVal.toFixed(2)),
          total_closing_stock_qty: String(totals.closingQty.toFixed(3)),
          total_closing_stock_value: String(totals.closingVal.toFixed(2)),
          total_variance_qty: String(totals.varQty.toFixed(3)),
          total_variance_value: String(totals.varVal.toFixed(2)),
          is_stock_reconciled: isStockReconciled,
          is_debit_note_processed: isDebitNoteProcessed,
          is_opening_stock_updated: isOpeningStockUpdated,
          is_year_closed: isYearClosed,
          is_audit_verified: isAuditVerified,
          is_approved: isApproved,
          approval_date: approvalDate,
          created_date: createdDate,
          last_updated_date: new Date().toISOString(),
          deleted_date: null,
          deleted: false,
          com_key: comKey,
          approvalflow: true,
          approvalstatus: approvalStatus,
          store_id: storeId,
          auditor_user: auditorUser,
          approved_by: approvedBy,
          created_by: createdBy,
          last_updated_by: null,
          deleted_by: null
        };

        await yepService.updateYep(putPayload);
        toast.success('YEP Record updated successfully!');
        navigate(`/store/yep/overview/${id}`);
      } else {
        // Create mode
        const createPayload = {
          store_id: storeId,
          fiscal_year: fiscalYear,
          audit_closing_date: auditClosingDate,
          prepared_by_auditor: preparedByAuditor,
          closing_remarks: closingRemarks,
        };

        await yepService.createYep(createPayload);
        toast.success('New YEP Record created successfully!');
        navigate('/store/yep');
      }
    } catch (err: any) {
      console.error('Failed to save YEP:', err);
      toast.error('Failed to save YEP: ' + (err?.response?.data?.message || err?.message || 'Server error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadPng = async () => {
    toast.loading('Generating YEP PNG image...');
    const success = await downloadElementAsImage('yep-document-container', `${yepCode}_Report`, 'png');
    toast.dismiss();
    if (success) {
      toast.success('YEP PNG Image downloaded successfully!');
    }
  };

  const handleDownloadJpg = async () => {
    toast.loading('Generating YEP JPG image...');
    const success = await downloadElementAsImage('yep-document-container', `${yepCode}_Report`, 'jpeg');
    toast.dismiss();
    if (success) {
      toast.success('YEP JPG Image downloaded successfully!');
    }
  };

  if (isEdit && isLoadingExisting) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading YEP record for edit...</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 text-left"
    >
      {/* Top Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/" className="dark:text-slate-400">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/store" className="dark:text-slate-400">Store</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/store/yep" className="dark:text-slate-400">Year End Processing (YEP)</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator className="dark:text-slate-600" />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-200 font-bold">
              {isEdit ? `Edit YEP (${yepCode})` : 'Create Year End Processing (YEP)'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Main Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Top Header Card */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {isEdit ? 'Edit Year End Processing Form' : 'Create Year End Processing Form'}
              </h1>
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 font-mono">
                {yepCode}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Annual store inventory closing, reconciliation audit, and valuation update.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadPng}
              className="text-xs font-semibold gap-1.5 shadow-sm active:scale-95"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>Download PNG</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="text-xs font-semibold gap-1.5 shadow-sm active:scale-95"
            >
              <Printer className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <span>Print</span>
            </Button>

            <Button
              type="submit"
              disabled={isSaving}
              style={{ backgroundColor: primaryColor }}
              className="text-xs font-bold text-white gap-1.5 shadow-md active:scale-95 px-5 h-9"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isEdit ? 'Save Changes' : 'Create YEP'}</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate(isEdit ? `/store/yep/overview/${id}` : '/store/yep')}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          </div>
        </div>

        {/* General Details Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <CardTitle className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2 uppercase">
              <Building2 className="w-4 h-4 text-blue-600" /> General YEP Details
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">YEP Document Code</Label>
                <Input
                  value={yepCode}
                  onChange={(e) => setYepCode(e.target.value)}
                  className="h-9 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-950"
                  readOnly={isEdit}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Store / Warehouse</Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={String(storeId)}
                  onChange={(val) => {
                    setStoreId(Number(val));
                    const match = storeOptions.find(s => s.value === val);
                    if (match) setStoreName(match.label);
                  }}
                  placeholder="Select Warehouse"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Fiscal Period</Label>
                <Input
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  placeholder="e.g. 2026-2027"
                  className="h-9 text-xs font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Audit Closing Date</Label>
                <Input
                  type="date"
                  value={auditClosingDate}
                  onChange={(e) => setAuditClosingDate(e.target.value)}
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Prepared By Auditor</Label>
                <Input
                  value={preparedByAuditor}
                  onChange={(e) => setPreparedByAuditor(e.target.value)}
                  placeholder="Auditor Name"
                  className="h-9 text-xs font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Audit Status</Label>
                <select
                  value={auditStatus}
                  onChange={(e) => setAuditStatus(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 text-xs font-bold"
                >
                  <option value="Draft">Draft</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Verified">Verified</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Auditor Closing Remarks</Label>
                <Input
                  value={closingRemarks}
                  onChange={(e) => setClosingRemarks(e.target.value)}
                  placeholder="Enter closing remarks or reconciliation audit notes"
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Real-Time Metric Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <span className="text-slate-500 text-[11px] font-bold uppercase tracking-wider block">Total Opening Stock</span>
            <div className="text-xl font-black font-mono mt-1 text-slate-900 dark:text-white">
              {totals.openQty.toFixed(3)}
            </div>
            <span className="text-[11px] text-slate-500 font-semibold block mt-0.5">
              Valuation: €{totals.openVal.toFixed(2)}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <span className="text-slate-500 text-[11px] font-bold uppercase tracking-wider block">Net Adjustments</span>
            <div className={cn("text-xl font-black font-mono mt-1", totals.adjQty < 0 ? "text-rose-600" : "text-emerald-600")}>
              {totals.adjQty > 0 ? `+${totals.adjQty.toFixed(3)}` : totals.adjQty.toFixed(3)}
            </div>
            <span className="text-[11px] text-slate-500 font-semibold block mt-0.5">
              DN: €{totals.dnVal.toFixed(2)}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <span className="text-slate-500 text-[11px] font-bold uppercase tracking-wider block">Physical Closing Stock</span>
            <div className="text-xl font-black font-mono mt-1 text-emerald-700 dark:text-emerald-400">
              {totals.closingQty.toFixed(3)}
            </div>
            <span className="text-[11px] text-slate-500 font-semibold block mt-0.5">
              Valuation: €{totals.closingVal.toFixed(2)}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <span className="text-slate-500 text-[11px] font-bold uppercase tracking-wider block">Net Variance Impact</span>
            <div className={cn("text-xl font-black font-mono mt-1", totals.varVal < 0 ? "text-rose-600" : totals.varVal > 0 ? "text-emerald-600" : "text-slate-700")}>
              {totals.varVal > 0 ? `+€${totals.varVal.toFixed(2)}` : `€${totals.varVal.toFixed(2)}`}
            </div>
            <span className="text-[11px] text-slate-500 font-semibold block mt-0.5">
              Variance Qty: {totals.varQty.toFixed(3)}
            </span>
          </div>
        </div>

        {/* Editable Details Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-slate-900 w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 dark:border-slate-800 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <FileSpreadsheet className="h-5 w-5" style={{ color: primaryColor }} />
                YEP Inventory Details ({items.length} items)
              </CardTitle>
              <CardDescription className="text-xs text-slate-400">
                Update physical closing counts and remarks. Financial variance and new year opening stocks update automatically.
              </CardDescription>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleAddItem}
              className="gap-1.5 h-8 text-white font-semibold text-xs px-3 rounded-lg shadow-sm w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Add Line Item
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[1300px]">
                <TableHeader className="bg-slate-50/70 dark:bg-slate-950">
                  <TableRow className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 dark:border-slate-800">
                    <TableHead className="w-12 text-center">Sl.</TableHead>
                    <TableHead className="w-32">Product Code</TableHead>
                    <TableHead className="min-w-[150px]">Product Name</TableHead>
                    <TableHead className="w-16 text-center">UOM</TableHead>
                    <TableHead className="w-24 text-right">Opening Qty</TableHead>
                    <TableHead className="w-24 text-right">Unit Cost (€)</TableHead>
                    <TableHead className="w-24 text-right">Inward Qty</TableHead>
                    <TableHead className="w-24 text-right">Net Adj</TableHead>
                    <TableHead className="w-24 text-right">Debit Note</TableHead>
                    <TableHead className="w-24 text-right">Calc Closing</TableHead>
                    <TableHead className="w-32 text-right text-emerald-700 dark:text-emerald-400 font-extrabold">
                      Physical Closing <span className="text-rose-500">*</span>
                    </TableHead>
                    <TableHead className="w-24 text-right">Variance Qty</TableHead>
                    <TableHead className="w-28 text-right">Variance Value (€)</TableHead>
                    <TableHead className="min-w-[180px]">Audit Remarks</TableHead>
                    <TableHead className="w-14 text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, index) => {
                    return (
                      <TableRow key={index} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 dark:hover:bg-slate-900/30 text-xs dark:border-slate-800">
                        <TableCell className="text-center font-bold text-slate-400 font-mono">{index + 1}</TableCell>
                        <TableCell className="p-2">
                          <Input
                            value={item.product_code || ''}
                            onChange={(e) => handleItemChange(index, 'product_code', e.target.value)}
                            className="h-8 text-xs font-mono font-bold"
                            placeholder="Code"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            value={item.product_name || ''}
                            onChange={(e) => handleItemChange(index, 'product_name', e.target.value)}
                            className="h-8 text-xs font-medium"
                            placeholder="Product Name"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            value={item.uom_name || ''}
                            onChange={(e) => handleItemChange(index, 'uom_name', e.target.value)}
                            className="h-8 text-xs font-mono font-bold text-center"
                            placeholder="UOM"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            value={item.opening_stock_qty}
                            onChange={(e) => handleItemChange(index, 'opening_stock_qty', e.target.value)}
                            className="h-8 text-xs font-mono text-right"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            value={item.unit_cost}
                            onChange={(e) => handleItemChange(index, 'unit_cost', e.target.value)}
                            className="h-8 text-xs font-mono text-right"
                          />
                        </TableCell>
                        <TableCell className="p-2 text-right font-mono text-slate-600 dark:text-slate-400">
                          {parseNum(item.goods_inward_qty).toFixed(3)}
                        </TableCell>
                        <TableCell className={cn("p-2 text-right font-mono font-bold", parseNum(item.net_adjustment_qty) < 0 ? "text-rose-600" : "text-emerald-600")}>
                          {parseNum(item.net_adjustment_qty).toFixed(3)}
                        </TableCell>
                        <TableCell className="p-2 text-right font-mono font-bold text-rose-600">
                          {parseNum(item.debit_note_qty).toFixed(3)}
                        </TableCell>
                        <TableCell className="p-2 text-right font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-900/30">
                          {parseNum(item.calculated_closing_stock).toFixed(3)}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            value={item.physical_closing_stock}
                            onChange={(e) => handleItemChange(index, 'physical_closing_stock', e.target.value)}
                            className="h-8 text-xs font-mono font-black text-right border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20"
                          />
                        </TableCell>
                        <TableCell className={cn("p-2 text-right font-mono font-bold", item.variance_qty < 0 ? "text-rose-600" : item.variance_qty > 0 ? "text-emerald-600" : "text-slate-500")}>
                          {item.variance_qty > 0 ? `+${item.variance_qty.toFixed(3)}` : item.variance_qty.toFixed(3)}
                        </TableCell>
                        <TableCell className={cn("p-2 text-right font-mono font-bold", item.variance_value < 0 ? "text-rose-600" : item.variance_value > 0 ? "text-emerald-600" : "text-slate-500")}>
                          €{item.variance_value.toFixed(2)}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            value={item.remarks || ''}
                            onChange={(e) => handleItemChange(index, 'remarks', e.target.value)}
                            className="h-8 text-xs"
                            placeholder="Reconciliation remark"
                          />
                        </TableCell>
                        <TableCell className="text-center p-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-400 hover:text-rose-600"
                            onClick={() => handleRemoveItem(index)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={15} className="text-center py-8 text-slate-400 text-xs italic">
                        No items in this YEP record. Click "Add Line Item" above to add products.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Bottom Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEdit ? `/store/yep/overview/${id}` : '/store/yep')}
            className="text-xs font-semibold"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={isSaving}
            style={{ backgroundColor: primaryColor }}
            className="text-xs font-bold text-white px-6 h-9 shadow-md"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
            {isEdit ? 'Save Changes' : 'Create YEP Record'}
          </Button>
        </div>
      </form>
    </motion.div>
  );
}
