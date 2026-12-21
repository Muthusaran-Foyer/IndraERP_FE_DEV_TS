import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  User,
  FileText,
  Filter,
  RefreshCw,
  History,
  Calendar as CalendarIcon,
  CheckCircle2,
  PlusCircle,
  Edit3,
  Trash2,
  ArrowUpDown,
  ArrowRight,
  Server,
  Globe,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { auditService } from '@/services/auditService';
import { dropdownService } from '@/services/dropdownService';
import { AuditActionType, AuditLogItem } from '@/types/audit';
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface AuditLogViewerProps {
  moduleName?: string;
  modelName?: string;
  objectId?: string;
  objectRepr?: string;
  title?: string;
  subtitle?: string;
  showControls?: boolean;
  showModuleColumn?: boolean;
  className?: string;
  initialAction?: AuditActionType;
  logs?: AuditLogItem[];
  isLoading?: boolean;
}

interface LookupMaps {
  products?: Record<string | number, string>;
  companies?: Record<string | number, string>;
  users?: Record<string | number, string>;
  contacts?: Record<string | number, string>;
  stores?: Record<string | number, string>;
  uoms?: Record<string | number, string>;
  currencies?: Record<string | number, string>;
}

const IGNORED_AUDIT_KEYS = new Set([
  'id',
  'ed_id',
  'eh_id',
  'ed_pid',
  'qd_pid',
  'sod_pid',
  'shd_pid',
  'pod_pid',
  'pods_pid',
  'pods_pdid',
  'gd_pid',
  'dd_pid',
  'td_pid',
  'pld_pid',
  'sd_pid',
  'sld_id',
  'agen_trad_po_id',
  'offer_id',
  'reconciliation_header',
  'reconciliation_header_id',
  'adjustment_header',
  'adjustment_header_id',
  'yep_header',
  'yep_header_id',
  'history_header',
  'stock_adjustment_id',
  'sd_schedule_id',
  'sd_order_detail_id',
  'sh_order_detail_id',
  'po_order_reference',
  'so_quotation_id',
  'q_enquiry_id',
  'q_catalog_id',
  'otoi_shipment_id',
  'pl_order_no',
  'order_id',
  'shipment_id',
  'store_enquiry_id',
  'store_customer_offer_id',
  'agency_enquiry_id',
  'agency_customer_offer_id',
  'trading_enquiry_id',
  'trading_customer_offer_id',
  'com_key',
  'comkey',
  'deleted',
  'approvalflow',
  'approval_flow',
  'qh_approvalflow',
  'qh_approval_flow',
  'sh_approvalflow',
  'sh_approval_flow',
  'seh_approvalflow',
  'seh_approval_flow',
  'is_active',
  'is_specific',
  'tax_applicable',
  'so_tax_applicable',
  's_debit_note_status',
  's_commission_recieved_status',
  's_commission_received_status',
  'created_date',
  'last_updated_date',
  'created_by',
  'last_updated_by',
  'deleted_by',
  'deleted_date',
  'po_approver',
  'so_approver',
  'po_approval_status',
  'so_approval',
  'approvalstatus',
  'is_amended',
  'amendment_no',
  'amendment_reason',
  'is_po_created',
  'is_shipment_created',
  'is_order',
  'is_schedule',
  'is_despatch',
  'is_invoice',
]);

const KEY_NAME_MAP: Record<string, string> = {
  // Common, Agency, Trading, and Store fields
  ed_product_id: 'Product',
  ed_quantity: 'Quantity',
  ed_description: 'Description',
  ed_uom: 'UOM',
  ed_package: 'Packaging',
  ed_packing: 'Packaging',
  e_code: 'Enquiry Code',
  e_date: 'Enquiry Date',
  e_type: 'Enquiry Type',
  e_customer_id: 'Customer',
  e_supplier_id: 'Supplier',
  e_contact_id: 'Contact Person',
  e_sales_person: 'Sales Person',
  e_status: 'Enquiry Status',
  approvalflow: 'Approval Flow',
  approvalstatus: 'Approval Status',
  is_rfq_generated: 'RFQ Generated',
  // Quotation & Offers
  qd_product_id: 'Product',
  qd_quantity: 'Quantity',
  qd_uom: 'UOM',
  qd_unit_price: 'Unit Price',
  qd_description: 'Description',
  q_code: 'Quotation Code',
  offer_code: 'Offer Code',
  // Purchase Order & Orders
  pd_product_id: 'Product',
  pd_quantity: 'Quantity',
  pd_uom: 'UOM',
  pd_description: 'Description',
  po_code: 'PO Number',
  order_code: 'Order Number',
  // Goods Inward, Despatch, Transfers, Reconciliation
  gd_product_id: 'Product',
  gd_quantity: 'Quantity',
  dd_product_id: 'Product',
  dd_quantity: 'Quantity',
  td_product_id: 'Product',
  td_quantity: 'Quantity',
  sld_product_id: 'Product',
  sld_article_no: 'Article No',
  system_stock: 'System Stock',
  physical_count: 'Physical Count',
  batch_lot_no: 'Batch / Lot No',
  product_id: 'Product',
  uom_id: 'UOM',
  store_id: 'Store Location',
  customer_id: 'Customer',
  supplier_id: 'Supplier',
  sales_person_id: 'Sales Person',
  ip_id: 'Payment ID',
  ip_amount: 'Payment Amount',
  ip_status: 'Payment Status',
  ip_remarks: 'Payment Remarks',
  ip_approval: 'Approval Level',
  ip_invoice_id: 'Invoice ID',
  ip_customer_id: 'Customer ID',
  ip_payment_date: 'Payment Date',
  ip_payment_mode: 'Payment Mode',
  ip_reference_no: 'Reference / UTR No',
  ip_bank_name: 'Bank Name',
  sh_code: 'Schedule Code',
  sh_date: 'Schedule Date',
  sh_type: 'Schedule Type',
  sh_remarks: 'Schedule Remarks',
  sh_order_id: 'Order ID',
  sup_sh_date: 'Supplier Schedule Date',
  sh_product_id: 'Product',
  sh_supplier_id: 'Supplier',
  sh_order_quantity: 'Order Quantity',
  sh_sheduled_quantity: 'Scheduled Quantity',
  pl_code: 'Packing List Code',
  pl_date: 'Packing List Date',
  pl_customer_id: 'Customer',
  pl_customer_name: 'Customer Name',
  pl_order_no: 'Order No',
  pl_shipment_code: 'Shipment Code',
  pl_remarks: 'Packing Remarks',
  pd_article_no: 'Article No',
  pd_design_no: 'Design No',
  pd_no_of_pieces: 'No. of Pieces',
  pd_packing_units: 'Packing Units',
  pd_no_of_cones: 'No. of Cones',
  pd_nwtin_kgs: 'Net Wt. (kg)',
  pd_gwtin_kgs: 'Gross Wt. (kg)',
  pd_remarks: 'Item Remarks',
  otoi_code: 'Invoice Code',
  otoi_invoice_date: 'Invoice Date',
  otoi_shipment_amount: 'Shipment Amount',
  otoi_tax_per: 'Tax %',
  otoi_tax_amount: 'Tax Amount',
  otoi_invoice_amount: 'Invoice Amount',
  otoi_customer_id: 'Customer',
  otoi_delivery_date: 'Delivery Date',
  otoi_status: 'Status',
  otoi_approval: 'Approval Status',
  // Orders & Sales
  so_code: 'Order Number',
  so_order_date: 'Order Date',
  so_cutomer_id: 'Customer',
  so_supplier_id: 'Supplier',
  so_sales_person_id: 'Sales Person',
  so_cus_pono: 'Customer PO No',
  so_cus_po_date: 'Customer PO Date',
  so_sup_scno: 'Supplier SC No',
  so_sup_sc_date: 'Supplier SC Date',
  so_cus_currency: 'Currency',
  so_cus_payment_term_id: 'Payment Terms',
  so_cus_delivery_terms: 'Delivery Terms',
  so_commision: 'Commission %',
  so_discount: 'Discount',
  so_remarks: 'Remarks',
  // Shipments & Debit Notes & Commission
  s_code: 'Shipment No',
  s_etd: 'Shipment Date',
  s_schedule_id: 'Schedule No',
  s_inv_amt: 'Invoice Amount',
  s_cust_sup: 'Customer / Supplier',
  s_order_code: 'Order No',
  sd_product_id: 'Product',
  sd_quantity: 'Quantity',
  sd_scheduled_quantity: 'Scheduled Quantity',
  dn_code: 'Debit Note No',
  dn_shipment_id: 'Shipment No',
  dn_shipment_amount: 'Shipment Amount',
  dn_currency: 'Currency',
  dn_status: 'Status',
  cr_code: 'Commission Code',
  cr_shipment_id: 'Shipment No',
  cr_shipment_amount: 'Shipment Amount',
  cr_commission_amount: 'Commission Amount',
  cr_commission_recieved: 'Commission Received',
  cr_date: 'Commission Date',
};

const formatKeyName = (key: string): string => {
  const lower = key.toLowerCase();
  if (KEY_NAME_MAP[lower]) {
    return KEY_NAME_MAP[lower];
  }
  if (lower.endsWith('_product_id') || lower === 'product_id') return 'Product';
  if (lower.endsWith('_customer_id') || lower === 'customer_id') return 'Customer';
  if (lower.endsWith('_supplier_id') || lower === 'supplier_id') return 'Supplier';
  if (lower.endsWith('_contact_id') || lower === 'contact_id') return 'Contact Person';
  if (lower.endsWith('_sales_person') || lower.endsWith('_sales_person_id')) return 'Sales Person';
  if (lower.endsWith('_quantity')) return 'Quantity';
  if (lower.endsWith('_uom')) return 'UOM';
  const cleanedKey = key.replace(/^(qh_|qd_|e_|dn_|so_|q_|c_|supplier_|pl_|pd_|pld_|sh_|ip_|otoi_|otmi_|sup_)/i, '');
  return cleanedKey
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, char => char.toUpperCase())
    .replace(/\bId\b/g, 'ID')
    .replace(/\bPo\b/g, 'PO')
    .replace(/\bUom\b/g, 'UOM')
    .replace(/\bQty\b/g, 'Quantity')
    .replace(/\bWt\b/g, 'Weight')
    .replace(/\bKgs\b/g, 'kg');
};

const formatFieldValue = (
  val: any,
  key?: string,
  lookupMaps?: LookupMaps
): { display: string; isPill: boolean; pillType?: 'neutral' | 'success' | 'danger' } => {
  if (val === null || val === undefined || val === '' || val === 'None' || val === 'null') {
    return { display: '—', isPill: false };
  }
  if (typeof val === 'boolean') {
    return {
      display: val ? 'True' : 'False',
      isPill: true,
      pillType: val ? 'success' : 'danger'
    };
  }
  if (typeof val === 'object') {
    const readable = val.com_name || val.com_displayname || val.name || val.username || val.display_name || val.code || val.label || val.title;
    if (readable) {
      return { display: String(readable), isPill: false };
    }
    return { display: JSON.stringify(val), isPill: false };
  }

  const str = String(val).trim();
  if (str === 'None' || str === 'null' || str === 'undefined') {
    return { display: '—', isPill: false };
  }
  if (str.toLowerCase() === 'true') {
    return { display: 'True', isPill: true, pillType: 'success' };
  }
  if (str.toLowerCase() === 'false') {
    return { display: 'False', isPill: true, pillType: 'danger' };
  }

  // Check lookup maps for raw numeric IDs
  if (key && lookupMaps) {
    const kLower = key.toLowerCase();
    if (kLower === 'e_type') {
      return { display: str === '1' ? 'Standard' : (str === '2' ? 'Special' : str), isPill: false };
    }
    if ((kLower.includes('product') || kLower === 'article_no') && lookupMaps.products && lookupMaps.products[str]) {
      return { display: lookupMaps.products[str], isPill: false };
    }
    if ((kLower.includes('customer') || kLower.includes('supplier') || kLower.includes('company')) && lookupMaps.companies && lookupMaps.companies[str]) {
      return { display: lookupMaps.companies[str], isPill: false };
    }
    if (kLower.includes('contact') && lookupMaps.contacts && lookupMaps.contacts[str]) {
      return { display: lookupMaps.contacts[str], isPill: false };
    }
    if ((kLower.includes('sales_person') || kLower.includes('user') || kLower.includes('approved_by') || kLower.includes('auditor')) && lookupMaps.users && lookupMaps.users[str]) {
      return { display: lookupMaps.users[str], isPill: false };
    }
    if (kLower.includes('store') && lookupMaps.stores && lookupMaps.stores[str]) {
      return { display: lookupMaps.stores[str], isPill: false };
    }
    if (kLower.includes('uom') && lookupMaps.uoms && lookupMaps.uoms[str]) {
      return { display: lookupMaps.uoms[str], isPill: false };
    }
    if (kLower.includes('currency') && lookupMaps.currencies && lookupMaps.currencies[str]) {
      return { display: lookupMaps.currencies[str], isPill: false };
    }
  }

  // ISO Date / DateTime detection
  if (/^\d{4}-\d{2}-\d{2}(T|\s)\d{2}:\d{2}:\d{2}/.test(str)) {
    try {
      const d = new Date(str);
      if (!isNaN(d.getTime())) {
        const isMidnight = str.includes('T00:00:00') || str.includes(' 00:00:00');
        if (isMidnight) {
          return {
            display: new Intl.DateTimeFormat('en-US', {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            }).format(d),
            isPill: false
          };
        }
        return {
          display: new Intl.DateTimeFormat('en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }).format(d),
          isPill: false
        };
      }
    } catch { }
  }

  // Date only detection (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    try {
      const d = new Date(str + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        return {
          display: new Intl.DateTimeFormat('en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          }).format(d),
          isPill: false
        };
      }
    } catch { }
  }

  // Formatted numeric string e.g. "250400.000" or "100.000"
  if (/^-?\d+(\.\d+)?$/.test(str) && str.length > 2 && !/^0\d+/.test(str)) {
    const num = parseFloat(str);
    if (!isNaN(num) && Number.isFinite(num)) {
      if (str.includes('.')) {
        const decimals = str.split('.')[1];
        if (/^0+$/.test(decimals)) {
          return {
            display: num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
            isPill: false
          };
        }
        return {
          display: num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 }),
          isPill: false
        };
      }
      return {
        display: num.toLocaleString('en-US'),
        isPill: false
      };
    }
  }

  return { display: str, isPill: false };
};

const formatDatePrimary = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(d);
  } catch {
    return dateStr;
  }
};

const formatTimeSecondary = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(d);
  } catch {
    return '';
  }
};

const getRelativeTime = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return '1d ago';
    return `${diffDays}d ago`;
  } catch {
    return '';
  }
};

const isBooleanAuditValue = (val: any): boolean => {
  if (typeof val === 'boolean') return true;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    return lower === 'true' || lower === 'false';
  }
  return false;
};

const isEmptyAuditValue = (val: any): boolean =>
  val === null || val === undefined || val === '' || val === 'None' || val === 'null' || val === 'undefined';

const isHiddenAuditEntry = (key: string, oldVal?: any, newVal?: any): boolean => {
  const lower = key.toLowerCase();
  if (IGNORED_AUDIT_KEYS.has(lower) || IGNORED_AUDIT_KEYS.has(key)) return true;
  if (
    lower === 'id' ||
    lower === 'deleted' ||
    lower.includes('approvalflow') ||
    lower.includes('approval_flow') ||
    lower.endsWith('_pid') ||
    lower.endsWith('_key') ||
    lower.endsWith('_header_id') ||
    lower.endsWith('_header') ||
    lower.startsWith('deleted_') ||
    /^(id|_id|ed_id|eh_id|qd_id|qh_id|sod_id|so_id|shd_id|sh_id|pod_id|po_id|cr_id|dn_id|otoi_id)$/i.test(lower)
  ) {
    return true;
  }

  if (isEmptyAuditValue(oldVal) && isEmptyAuditValue(newVal)) return true;
  if (typeof oldVal === 'boolean' || typeof newVal === 'boolean') return true;
  if (isBooleanAuditValue(oldVal) && (isEmptyAuditValue(newVal) || isBooleanAuditValue(newVal))) return true;
  if (isBooleanAuditValue(newVal) && (isEmptyAuditValue(oldVal) || isBooleanAuditValue(oldVal))) return true;

  return false;
};

const parseChanges = (changes: any): Record<string, { old: any; new: any }> => {
  if (!changes) return {};
  let parsed = changes;
  if (typeof changes === 'string') {
    try {
      parsed = JSON.parse(changes);
    } catch {
      return {};
    }
  }
  if (typeof parsed !== 'object' || parsed === null) return {};

  const result: Record<string, { old: any; new: any }> = {};
  for (const [key, val] of Object.entries(parsed)) {
    let entry: { old: any; new: any };
    if (val && typeof val === 'object' && !Array.isArray(val) && ('old' in val || 'new' in val)) {
      entry = { old: (val as any).old, new: (val as any).new };
    } else if (Array.isArray(val) && val.length === 2) {
      entry = { old: val[0], new: val[1] };
    } else {
      entry = { old: null, new: val };
    }
    if (isHiddenAuditEntry(key, entry.old, entry.new)) {
      continue;
    }
    result[key] = entry;
  }
  return result;
};

// Component for rendering beautifully structured field changes
const ChangesViewer: React.FC<{
  action: string;
  changes: Record<string, { old: any; new: any }>;
  isExpanded: boolean;
  onToggleExpand: () => void;
  lookupMaps?: LookupMaps;
}> = ({ action, changes, isExpanded, onToggleExpand, lookupMaps }) => {
  const keys = Object.keys(changes).filter((k) => !isHiddenAuditEntry(k, changes[k]?.old, changes[k]?.new));
  const total = keys.length;
  if (total === 0) {
    return (
      <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500 py-1 text-xs">
        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>No specific field details recorded</span>
      </div>
    );
  }

  const actUpper = (action || '').toUpperCase();
  const isCreate = actUpper === 'CREATE';
  const isDelete = actUpper === 'DELETE' || actUpper === 'SOFT_DELETE';

  const limit = 4;
  const displayedKeys = isExpanded || total <= limit ? keys : keys.slice(0, limit);
  const remaining = total - limit;

  return (
    <div className="space-y-2.5 w-full">
      {/* Action Subtitle / Count Header */}
      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
          {isCreate && `Initial Record Values (${total} ${total === 1 ? 'field' : 'fields'})`}
          {isDelete && `Deleted Values (${total} ${total === 1 ? 'field' : 'fields'})`}
          {!isCreate && !isDelete && `Field Modifications (${total} ${total === 1 ? 'field' : 'fields'})`}
        </span>
        {total > limit && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="text-xs font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 flex items-center gap-1 transition-colors cursor-pointer select-none"
          >
            {isExpanded ? (
              <>
                <span>Show less</span>
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <span>Show all {total}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {/* Grid of clean, readable field changes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full">
        {displayedKeys.map((key) => {
          const item = changes[key];
          const label = formatKeyName(key);
          const oldFormatted = formatFieldValue(item?.old, key, lookupMaps);
          const newFormatted = formatFieldValue(item?.new, key, lookupMaps);

          if (isCreate) {
            return (
              <div
                key={key}
                className="flex flex-col justify-between p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs gap-1 transition-all hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {label}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-100 text-xs break-words whitespace-normal leading-relaxed">
                  {newFormatted.display}
                </span>
              </div>
            );
          }

          if (isDelete) {
            return (
              <div
                key={key}
                className="flex flex-col justify-between p-2.5 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-xs gap-1 transition-all"
              >
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {label}
                </span>
                <span className="font-medium text-rose-700 dark:text-rose-400 text-xs line-through break-words whitespace-normal leading-relaxed">
                  {oldFormatted.display}
                </span>
              </div>
            );
          }

          // UPDATE: Old -> New comparison card
          return (
            <div
              key={key}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-750 text-xs space-y-1.5 shadow-2xs transition-all hover:border-slate-300 dark:hover:border-slate-700"
            >
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {label}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Old Value */}
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-900/40 text-xs">
                  <span className="text-[10px] font-bold uppercase text-rose-400 select-none">Old:</span>
                  <span className="font-medium break-words whitespace-normal max-w-[200px]">{oldFormatted.display}</span>
                </div>

                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                {/* New Value */}
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/40 text-xs">
                  <span className="text-[10px] font-bold uppercase text-emerald-500 select-none">New:</span>
                  <span className="font-bold break-words whitespace-normal max-w-[200px]">{newFormatted.display}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {total > limit && !isExpanded && (
        <button
          type="button"
          onClick={onToggleExpand}
          className="w-full py-1.5 text-center text-xs font-semibold text-purple-600 dark:text-purple-400 bg-purple-50/50 dark:bg-purple-950/30 hover:bg-purple-100/60 dark:hover:bg-purple-900/40 border border-purple-200/50 dark:border-purple-800/40 rounded-lg transition-colors cursor-pointer select-none"
        >
          + Show {remaining} more {isCreate ? 'initial fields' : isDelete ? 'deleted fields' : 'changed fields'}
        </button>
      )}
    </div>
  );
};

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({
  moduleName,
  modelName,
  objectId,
  objectRepr,
  title = "Audit History",
  subtitle = "Track and review all actions performed on this record.",
  showControls: showControlsProp,
  showModuleColumn: showModuleColumnProp,
  className = "",
  initialAction = "ALL",
  logs: externalLogs,
  isLoading: externalIsLoading,
}) => {
  const pathname = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  const isTradingModule = Boolean(
    (moduleName && (moduleName.toLowerCase().includes('trading') || moduleName.toLowerCase().includes('tradingapp'))) ||
    pathname.includes('/trading')
  );
  const isStoreModule = Boolean(
    (moduleName && (moduleName.toLowerCase().includes('store') || moduleName.toLowerCase().includes('storeapp'))) ||
    pathname.includes('/store')
  );
  const isAgencyModule = Boolean(
    (moduleName && (moduleName.toLowerCase().includes('agency') || moduleName.toLowerCase().includes('agencyapp'))) ||
    pathname.includes('/agency')
  );

  const isEnterpriseModule = isTradingModule || isStoreModule || isAgencyModule;
  const showControls = showControlsProp !== undefined ? showControlsProp : (objectId ? false : !isEnterpriseModule);
  // Strictly hide Module column for agency app or embedded entity history tabs
  const showModuleColumn = showModuleColumnProp !== undefined ? showModuleColumnProp : false;
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionFilter, setActionFilter] = useState<AuditActionType>(initialAction);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lookupMaps, setLookupMaps] = useState<LookupMaps>({});

  useEffect(() => {
    let isMounted = true;
    const loadLookups = async () => {
      try {
        const [prodRes, compRes, userRes, storeRes, uomRes, currRes] = await Promise.allSettled([
          dropdownService.getProducts(),
          dropdownService.getCompanies(),
          dropdownService.getSalesPersons(),
          dropdownService.getStores(),
          dropdownService.getUomDropdown(),
          dropdownService.getCurrencies()
        ]);

        const prodMap: Record<string | number, string> = {};
        if (prodRes.status === 'fulfilled') {
          const prods = (prodRes.value as any)?.data || prodRes.value || [];
          if (Array.isArray(prods)) {
            prods.forEach((p: any) => {
              if (p.id) {
                const code = p.p_article_no || p.p_code || '';
                const name = p.p_name || p.name || '';
                const label = code && name ? `${code} - ${name}` : code || name || String(p.id);
                prodMap[p.id] = label;
                prodMap[String(p.id)] = label;
                if (p.p_code) prodMap[p.p_code] = label;
                if (p.p_article_no) prodMap[p.p_article_no] = label;
              }
            });
          }
        }

        const compMap: Record<string | number, string> = {};
        if (compRes.status === 'fulfilled') {
          const comps = (compRes.value as any)?.data || compRes.value || [];
          if (Array.isArray(comps)) {
            comps.forEach((c: any) => {
              if (c.id) {
                const label = c.com_name || c.com_displayname || c.name || String(c.id);
                compMap[c.id] = label;
                compMap[String(c.id)] = label;
              }
            });
          }
        }

        const userMap: Record<string | number, string> = {};
        if (userRes.status === 'fulfilled') {
          const users = (userRes.value as any)?.data || userRes.value || [];
          if (Array.isArray(users)) {
            users.forEach((u: any) => {
              if (u.id) {
                const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim();
                const label = u.display_name || (fullName && fullName !== '-' ? fullName : u.username) || String(u.id);
                userMap[u.id] = label;
                userMap[String(u.id)] = label;
              }
            });
          }
        }

        const storeMap: Record<string | number, string> = {};
        if (storeRes.status === 'fulfilled') {
          const stores = (storeRes.value as any)?.data || storeRes.value || [];
          if (Array.isArray(stores)) {
            stores.forEach((s: any) => {
              if (s.id) {
                const label = s.sm_name || s.name || s.sm_code || String(s.id);
                storeMap[s.id] = label;
                storeMap[String(s.id)] = label;
              }
            });
          }
        }

        const uomMap: Record<string | number, string> = {};
        if (uomRes.status === 'fulfilled') {
          const uoms = (uomRes.value as any)?.data || uomRes.value || [];
          if (Array.isArray(uoms)) {
            uoms.forEach((u: any) => {
              if (u.id) {
                const label = u.uom_name || u.name || String(u.id);
                uomMap[u.id] = label;
                uomMap[String(u.id)] = label;
              }
            });
          }
        }

        const currMap: Record<string | number, string> = {};
        if (currRes.status === 'fulfilled') {
          const currs = (currRes.value as any)?.data || currRes.value || [];
          if (Array.isArray(currs)) {
            currs.forEach((c: any) => {
              if (c.id) {
                const label = c.currency_code || c.currency_name || c.code || String(c.id);
                currMap[c.id] = label;
                currMap[String(c.id)] = label;
              }
            });
          }
        }

        if (isMounted) {
          setLookupMaps({
            products: prodMap,
            companies: compMap,
            users: userMap,
            stores: storeMap,
            uoms: uomMap,
            currencies: currMap
          });
        }
      } catch (err) {
        console.error('Failed to load lookup maps for audit log viewer:', err);
      }
    };
    loadLookups();
    return () => { isMounted = false; };
  }, []);

  // Date filtering state
  const [dateRangeFilter, setDateRangeFilter] = useState<string>('all'); // 'all', 'today', '7days', '30days', 'custom'
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Sorting and Pagination
  const [sortAscending, setSortAscending] = useState<boolean>(false); // default descending (newest first)
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());

  const toggleRowExpand = (id: number) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      let fromDateParam: string | undefined = undefined;
      let endDateParam: string | undefined = undefined;

      const now = new Date();
      if (dateRangeFilter === 'today') {
        const todayStr = now.toISOString().split('T')[0];
        fromDateParam = `${todayStr}T00:00:00`;
        endDateParam = `${todayStr}T23:59:59`;
      } else if (dateRangeFilter === '7days') {
        const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
        fromDateParam = `${sevenDaysAgo.toISOString().split('T')[0]}T00:00:00`;
        endDateParam = `${now.toISOString().split('T')[0]}T23:59:59`;
      } else if (dateRangeFilter === '30days') {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
        fromDateParam = `${thirtyDaysAgo.toISOString().split('T')[0]}T00:00:00`;
        endDateParam = `${now.toISOString().split('T')[0]}T23:59:59`;
      } else if (dateRangeFilter === 'custom') {
        if (startDate) fromDateParam = `${startDate}T00:00:00`;
        if (endDate) endDateParam = `${endDate}T23:59:59`;
      }
      const searchParam = searchQuery || objectRepr || objectId || undefined;
      const response = await auditService.getAuditLogs({
        search: searchParam,
        object_id: objectId,
        object_repr: objectRepr,
        module_name: moduleName,
        model_name: modelName,
        action: actionFilter,
        from_date: fromDateParam,
        end_date: endDateParam,
      });

      let results: AuditLogItem[] = [];
      const resAny: any = response;
      if (resAny && resAny.data && Array.isArray(resAny.data.results)) {
        results = resAny.data.results;
      } else if (resAny && resAny.data && Array.isArray(resAny.data)) {
        results = resAny.data;
      } else if (resAny && Array.isArray(resAny.results)) {
        results = resAny.results;
      } else if (Array.isArray(resAny)) {
        results = resAny;
      }

      setLogs(results);
    } catch (err) {
      console.error("Failed to load audit logs:", err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [actionFilter, moduleName, modelName, objectId, objectRepr, searchQuery, dateRangeFilter, startDate, endDate]);

  useEffect(() => {
    if (externalLogs !== undefined) {
      setLogs(Array.isArray(externalLogs) ? externalLogs : []);
      setLoading(externalIsLoading !== undefined ? externalIsLoading : false);
    } else {
      fetchLogs();
    }
  }, [externalLogs, externalIsLoading, fetchLogs]);

  // Client-side filtering logic for Search, Action, and Date Range
  const filteredLogs = useMemo(() => {
    let list = [...logs];

    // Action filter
    if (actionFilter !== 'ALL') {
      list = list.filter(item => {
        const act = (item.action || '').toUpperCase();
        if (actionFilter.toUpperCase() === 'DELETE') {
          return act === 'DELETE' || act === 'SOFT_DELETE';
        }
        return act === actionFilter.toUpperCase();
      });
    }

    // Search query filter (user, action, model, field names, field values)
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase().trim();
      list = list.filter(item => {
        const userName = (item.user_detail?.display_name || item.user_detail?.username || '').toLowerCase();
        const userRole = (item.user_detail?.role || '').toLowerCase();
        const actionStr = (item.action || '').toLowerCase();
        const modelStr = (item.model_name || '').toLowerCase();
        const moduleStr = (item.module_name || '').toLowerCase();

        if (
          userName.includes(query) ||
          userRole.includes(query) ||
          actionStr.includes(query) ||
          modelStr.includes(query) ||
          moduleStr.includes(query)
        ) {
          return true;
        }

        // Check inside changes (field name, old value, new value)
        if (item.changes) {
          const parsedChanges = parseChanges(item.changes);
          for (const [key, change] of Object.entries(parsedChanges)) {
            const rawKeyName = key.toLowerCase();
            const formattedKeyName = formatKeyName(key).toLowerCase();
            const oldVal = String(change?.old ?? '').toLowerCase();
            const newVal = String(change?.new ?? '').toLowerCase();
            if (
              rawKeyName.includes(query) ||
              formattedKeyName.includes(query) ||
              oldVal.includes(query) ||
              newVal.includes(query)
            ) {
              return true;
            }
          }
        }
        return false;
      });
    }

    // Date range filter
    if (dateRangeFilter !== 'all') {
      const now = new Date();
      list = list.filter(item => {
        const itemDate = new Date(item.timestamp);
        if (isNaN(itemDate.getTime())) return true;

        if (dateRangeFilter === 'today') {
          return itemDate.toDateString() === now.toDateString();
        }
        if (dateRangeFilter === '7days') {
          const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
          return itemDate >= sevenDaysAgo;
        }
        if (dateRangeFilter === '30days') {
          const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
          return itemDate >= thirtyDaysAgo;
        }
        if (dateRangeFilter === 'custom') {
          let valid = true;
          if (startDate) {
            const s = new Date(startDate);
            s.setHours(0, 0, 0, 0);
            valid = valid && itemDate >= s;
          }
          if (endDate) {
            const e = new Date(endDate);
            e.setHours(23, 59, 59, 999);
            valid = valid && itemDate <= e;
          }
          return valid;
        }
        return true;
      });
    }

    // Sorting: prioritize exact action matches (e.g., 'CREATE') when searching
    const query = searchQuery.trim().toLowerCase();
    list.sort((a, b) => {
      if (query) {
        const aActionExact = (a.action || '').toLowerCase() === query;
        const bActionExact = (b.action || '').toLowerCase() === query;
        if (aActionExact && !bActionExact) return -1;
        if (!aActionExact && bActionExact) return 1;
      }

      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return sortAscending ? timeA - timeB : timeB - timeA;
    });

    return list;
  }, [logs, actionFilter, searchQuery, dateRangeFilter, startDate, endDate, sortAscending]);

  // Pagination calculation
  const totalItems = filteredLogs.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginatedLogs = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredLogs.slice(startIdx, startIdx + pageSize);
  }, [filteredLogs, currentPage, pageSize]);


  const handleExport = useCallback(() => {
    const exportData = filteredLogs.map(item => {
      const parsedChanges = parseChanges(item.changes);
      const changeStrings = Object.entries(parsedChanges).map(
        ([k, v]) => `${formatKeyName(k)}: ${formatFieldValue(v.old).display} -> ${formatFieldValue(v.new).display}`
      ).join('; ');
      return {
        'Date & Time': item.timestamp,
        'Action': item.action,
        'User': item.user_detail?.display_name || item.user_detail?.username || 'System',
        'Role': item.user_detail?.role || (item.user_detail ? 'User' : 'System Automated'),
        'Module': item.module_name || 'Trading',
        'Model': item.model_name || '',
        'Modified Fields': changeStrings || 'Record Created'
      };
    });

    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit_history_${modelName || 'record'}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredLogs, modelName]);

  const getDateRangeLabel = () => {
    if (dateRangeFilter === 'today') return 'Today';
    if (dateRangeFilter === '7days') return 'Last 7 Days';
    if (dateRangeFilter === '30days') return 'Last 30 Days';
    if (dateRangeFilter === 'custom' && (startDate || endDate)) {
      return `${startDate || 'Start'} to ${endDate || 'End'}`;
    }
    return 'Aug 01 - Aug 11, 2026';
  };

  return (
    <div className={`space-y-6 w-full bg-white dark:bg-slate-950 p-3 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm w-full overflow-hidden ${className}`}>

      {/* Top Header & Search/Filter Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-850 pb-5 w-full">

        {/* Header Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200/60 dark:border-purple-800/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 shadow-2xs">
            <History className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {title}
            </h2>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Quick Action Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ALL', 'CREATE', 'UPDATE', 'DELETE'] as const).map((act) => {
            const count = act === 'ALL'
              ? logs.length
              : logs.filter(l => (l.action || '').toUpperCase() === act).length;
            const isSelected = actionFilter === act;
            return (
              <button
                key={act}
                type="button"
                onClick={() => { setActionFilter(act); setPage(1); }}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  isSelected
                    ? "bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700 shadow-2xs"
                    : "bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:bg-slate-200/80 border border-transparent"
                )}
              >
                <span>{act === 'ALL' ? 'All Activities' : act}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px]",
                  isSelected ? "bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                )}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Controls Bar */}
        {showControls && (
          <div className="flex flex-wrap items-center gap-2 max-w-full">

            {/* Search Input */}
            <div className="relative flex-1 min-w-[140px] sm:min-w-[180px] max-w-[260px]">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search user, action or field..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50 transition-all shadow-2xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filters Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors cursor-pointer shrink-0 whitespace-nowrap">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <span>{actionFilter === 'ALL' ? 'Filters' : `Action: ${actionFilter}`}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => { setActionFilter('ALL'); setPage(1); }}>All Actions</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setActionFilter('CREATE'); setPage(1); }}>CREATE</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setActionFilter('UPDATE'); setPage(1); }}>UPDATE</DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setActionFilter('DELETE'); setPage(1); }}>DELETE</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Date Range Picker Popover */}
            <Popover>
              <PopoverTrigger className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors cursor-pointer shrink-0 whitespace-nowrap">
                <CalendarIcon className="w-3.5 h-3.5 text-slate-500" />
                <span>{getDateRangeLabel()}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  Filter by Date Range
                </h4>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => { setDateRangeFilter('all'); setPage(1); }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg text-left transition-colors ${dateRangeFilter === 'all'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                  >
                    All Time
                  </button>
                  <button
                    onClick={() => { setDateRangeFilter('today'); setPage(1); }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg text-left transition-colors ${dateRangeFilter === 'today'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                  >
                    Today
                  </button>
                  <button
                    onClick={() => { setDateRangeFilter('7days'); setPage(1); }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg text-left transition-colors ${dateRangeFilter === '7days'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                  >
                    Last 7 Days
                  </button>
                  <button
                    onClick={() => { setDateRangeFilter('30days'); setPage(1); }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg text-left transition-colors ${dateRangeFilter === '30days'
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                  >
                    Last 30 Days
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-850 space-y-2">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                    Custom Date Range
                  </span>
                  <div className="space-y-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">From</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setDateRangeFilter('custom');
                          setPage(1);
                        }}
                        className="w-full text-xs px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">To</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setDateRangeFilter('custom');
                          setPage(1);
                        }}
                        className="w-full text-xs px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200"
                      />
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Export Button */}
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table Content View */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="w-6 h-6 text-purple-600 animate-spin" />
          <p className="text-xs font-medium text-slate-500">Loading audit history logs...</p>
        </div>
      ) : paginatedLogs.length === 0 ? (
        <div className="py-16 flex flex-col items-center justify-center text-center p-6 border border-slate-200/80 dark:border-slate-800 rounded-2xl bg-slate-50/40 dark:bg-slate-900/40 w-full">
          <div className="w-14 h-14 bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl flex items-center justify-center mb-4 text-slate-400 dark:text-slate-500 shadow-2xs">
            <History className="w-6 h-6 stroke-[1.75]" />
          </div>
          <h4 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Timeline is Empty
          </h4>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-[340px] leading-relaxed">
            There are no recorded modifications or events matching this filter.
          </p>
        </div>
      ) : (
        <div className="border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs bg-white dark:bg-slate-900">
          <div className="overflow-auto max-h-[580px] relative">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              {/* Table Header */}
              <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider font-extrabold text-slate-500 dark:text-slate-400 select-none sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th
                    className="py-3.5 px-4 cursor-pointer hover:text-purple-600 transition-colors w-[16%] min-w-[150px] border-r border-slate-200/60 dark:border-slate-800/60"
                    onClick={() => setSortAscending(prev => !prev)}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Date & Time</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-4 w-[16%] min-w-[150px] border-r border-slate-200/60 dark:border-slate-800/60">Action & Event</th>
                  <th className="py-3.5 px-4 w-[18%] min-w-[170px] border-r border-slate-200/60 dark:border-slate-800/60">Performed By</th>
                  {showModuleColumn && (
                    <th className="py-3.5 px-4 w-[12%] min-w-[120px] border-r border-slate-200/60 dark:border-slate-800/60">Module</th>
                  )}
                  <th className="py-3.5 px-4 min-w-[420px]">Field Changes & Data</th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody className="divide-y divide-slate-100 dark:divide-slate-850 text-xs">
                {paginatedLogs.map((item) => {
                  const normalizedChanges = parseChanges(item.changes);
                  const rawActionUpper = (item.action || '').toUpperCase();
                  const isCreate = rawActionUpper === 'CREATE';
                  const isDelete = rawActionUpper === 'DELETE' || rawActionUpper === 'SOFT_DELETE';
                  const displayAction = isDelete ? 'DELETE' : rawActionUpper;
                  const isExpanded = expandedRows.has(item.id);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-850/60 transition-colors align-top"
                    >
                      {/* Column 1: Date & Time */}
                      <td className="py-4 px-4 whitespace-nowrap border-r border-slate-100 dark:border-slate-850/80">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                              {formatDatePrimary(item.timestamp)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-[11px] pl-5">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{formatTimeSecondary(item.timestamp)}</span>
                          </div>
                          <div className="pl-5">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {getRelativeTime(item.timestamp)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Action & Event */}
                      <td className="py-4 px-4 border-r border-slate-100 dark:border-slate-850/80">
                        <div className="space-y-1.5">
                          <span className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider",
                            isCreate
                              ? 'bg-emerald-100/80 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40'
                              : isDelete
                                ? 'bg-rose-100/80 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/40'
                                : 'bg-purple-100/80 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/40'
                          )}>
                            {isCreate && <PlusCircle className="w-3 h-3 shrink-0" />}
                            {isDelete && <Trash2 className="w-3 h-3 shrink-0" />}
                            {!isCreate && !isDelete && <Edit3 className="w-3 h-3 shrink-0" />}
                            <span>{displayAction}</span>
                          </span>

                          {!isEnterpriseModule && showModuleColumn && item.description && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug break-words" title={item.description}>
                              {item.description}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Column 3: Performed By */}
                      <td className="py-4 px-4 border-r border-slate-100 dark:border-slate-850/80">
                        {item.user_detail || item.user ? (
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                              {(item.user_detail?.display_name || item.user_detail?.username || item.user_detail?.first_name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <p className="font-bold text-slate-800 dark:text-slate-100 text-xs truncate">
                                {item.user_detail?.display_name || item.user_detail?.username || item.user_detail?.first_name || `User #${item.user}`}
                              </p>
                              {item.user_detail?.email && (
                                <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate" title={item.user_detail.email}>
                                  {item.user_detail.email}
                                </p>
                              )}
                              {item.user_ip && (
                                <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 flex items-center gap-1">
                                  <Globe className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                  <span>{item.user_ip}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                              <Server className="w-4 h-4 text-slate-400" />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-700 dark:text-slate-300 text-xs">
                                System
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                                Automated Action
                              </p>
                              {item.user_ip && (
                                <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 flex items-center gap-1">
                                  <Globe className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                  <span>{item.user_ip}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Column 4: Module */}
                      {showModuleColumn && (
                        <td className="py-4 px-4 whitespace-nowrap border-r border-slate-100 dark:border-slate-850/80">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                            <div>
                              <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                                {item.model_name || 'Enquiry'}
                              </p>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                                {item.module_name || 'Trading'}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}

                      {/* Column 5: Modified Fields & Data */}
                      <td className="py-4 px-4">
                        <ChangesViewer
                          action={item.action}
                          changes={normalizedChanges}
                          isExpanded={isExpanded}
                          onToggleExpand={() => toggleRowExpand(item.id)}
                          lookupMaps={lookupMaps}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer: Pagination & Events Count */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 font-medium">

            {/* Showing Count */}
            <div>
              Showing {totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, totalItems)} of {totalItems} events
            </div>

            {/* Pagination Controls & Page Size Selector */}
            <div className="flex items-center gap-3">

              {/* Prev Page Button */}
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${currentPage === pageNum
                      ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700 shadow-2xs'
                      : 'border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                  >
                    {pageNum}
                  </button>
                ))}
              </div>

              {/* Next Page Button */}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Page Size Selector Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition-colors cursor-pointer">
                  <span>{pageSize} / page</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-24">
                  <DropdownMenuItem onClick={() => { setPageSize(10); setPage(1); }}>
                    10 / page
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setPageSize(20); setPage(1); }}>
                    20 / page
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setPageSize(50); setPage(1); }}>
                    50 / page
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};
