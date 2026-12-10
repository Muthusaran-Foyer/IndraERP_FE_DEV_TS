import React from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { formatAmount as utilsFormatAmount, getCurrencySymbol as utilsGetCurrencySymbol } from '@/utils/currencyUtils';

interface TradingTransactionWorkflowTimelineProps {
  workflowData: any;
  isLoading: boolean;
}

const formatDate = (val: any) => {
  if (!val) return '-';
  if (typeof val === 'string' && val.includes('T')) {
    return val.split('T')[0];
  }
  return String(val);
};

const formatValue = (val: any) => {
  if (val === null || val === undefined || val === '') return '-';
  if (typeof val === 'boolean') return val ? 'Active' : 'Inactive';
  if (typeof val === 'number') return val.toLocaleString();
  return String(val);
};

const getCurrencySymbol = (rec?: any, workflowData?: any) => {
  const cur = rec?.currency || rec?.currency_code || rec?.q_currency_code || rec?.so_currency || rec?.so_cus_currency || rec?.dn_currency || rec?.cr_currency || rec?.currency_symbol || rec?.cc_name || rec?.cc_code || (typeof rec?.currency_id === 'object' ? rec?.currency_id?.cc_code || rec?.currency_id?.code : rec?.currency_id) || workflowData?.currency || workflowData?.currency_code || workflowData?.data?.currency;
  if (cur) {
    const sym = utilsGetCurrencySymbol(cur);
    if (sym) return sym;
  }

  // Check if any stage in the workflow has currency
  if (workflowData) {
    const stages = workflowData?.data?.workflow || workflowData?.workflow || workflowData?.stages || [];
    for (const st of stages) {
      if (Array.isArray(st.records)) {
        for (const r of st.records) {
          const rCur = r?.currency || r?.currency_code || r?.q_currency_code || r?.so_currency || r?.so_cus_currency;
          if (rCur) {
            const sym = utilsGetCurrencySymbol(rCur);
            if (sym) return sym;
          }
        }
      }
    }
  }

  return '$';
};

const formatCurrencyAmount = (val: any, rec?: any, workflowData?: any) => {
  if (val === null || val === undefined || val === '') return '-';
  const sym = getCurrencySymbol(rec, workflowData);
  const n = Number(String(val).replace(/,/g, ''));
  return isNaN(n) ? `${sym}${val}` : `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const lookupShipmentCode = (shipmentVal: any, workflowData: any) => {
  if (!shipmentVal && shipmentVal !== 0) return '-';
  const valStr = String(shipmentVal).replace(/,/g, '').trim();
  if (/^[A-Za-z]/.test(valStr)) return valStr;

  const stages = workflowData?.data?.stages || workflowData?.stages || workflowData?.data?.workflow || workflowData?.workflow || [];
  for (const st of stages) {
    if ((st.code?.toUpperCase().includes('SHIPMENT') || st.code?.toUpperCase().includes('DESPATCH')) && Array.isArray(st.records)) {
      const match = st.records.find((r: any) => String(r.id) === valStr || String(r.shipment_number) === valStr || String(r.s_code) === valStr || String(r.code) === valStr);
      if (match?.shipment_number || match?.s_code || match?.code) return match.shipment_number || match.s_code || match.code;
    }
  }
  if (/^\d+$/.test(valStr)) {
    return `SHP${valStr.padStart(7, '0')}`;
  }
  return valStr;
};

const lookupOrderCode = (orderVal: any, workflowData: any) => {
  if (!orderVal && orderVal !== 0) return '-';
  const valStr = String(orderVal).replace(/,/g, '').trim();
  if (/^[A-Za-z]/.test(valStr)) return valStr;

  const stages = workflowData?.data?.stages || workflowData?.stages || workflowData?.data?.workflow || workflowData?.workflow || [];
  for (const st of stages) {
    if ((st.code?.toUpperCase().includes('CUSTOMER_ORDER') || st.code?.toUpperCase() === 'ORDER') && Array.isArray(st.records)) {
      const match = st.records.find((r: any) => String(r.id) === valStr || String(r.order_number) === valStr || String(r.so_code) === valStr);
      if (match?.order_number || match?.so_code) return match.order_number || match.so_code;
    }
  }
  if (/^\d+$/.test(valStr)) {
    return `ORD${valStr.padStart(7, '0')}`;
  }
  return valStr;
};

const resolveRecordPath = (stageCode: string, record: any) => {
  if (!record) return null;
  const code = (stageCode || '').toLowerCase();
  const id = record.id || record.record_id || record.record_pk || record.pk;
  if (!id) return null;

  if (code.includes('enquiry')) {
    return `/trading/enquiry/overview/${id}`;
  } else if (code.includes('customer_offer') || code.includes('customeroffer') || code.includes('quotation')) {
    return `/trading/customer-offer/overview/${id}`;
  } else if (code.includes('supplier_offer') || code.includes('supplieroffer')) {
    return `/trading/supplier-offer/overview/${id}`;
  } else if (code.includes('customer_order') || code.includes('customerorder') || (code.includes('order') && !code.includes('supplier'))) {
    return `/trading/customer-order/overview/${id}`;
  } else if (code.includes('supplier_po') || code.includes('supplierpo') || code.includes('purchase_order') || code.includes('supplier_order') || code.includes('po')) {
    return `/trading/supplier-po/overview/${id}`;
  } else if (code.includes('price_list') || code.includes('pricelist')) {
    return `/trading/price-list/overview/${id}`;
  } else if (code.includes('packing_list') || code.includes('packinglist')) {
    return `/trading/packing-list/overview/${id}`;
  } else if (code.includes('schedule')) {
    return `/trading/schedule/overview/${id}`;
  } else if (code.includes('shipment') || code.includes('despatch') || code.includes('delivery')) {
    return `/trading/shipment-details/overview/${id}`;
  } else if (code.includes('invoice') || code.includes('proforma')) {
    return `/trading/invoice-one-one/overview/${id}`;
  }
  return null;
};

export const TradingTransactionWorkflowTimeline: React.FC<TradingTransactionWorkflowTimelineProps> = ({
  workflowData,
  isLoading,
}) => {
  const navigate = useNavigate();

  const workflowList = React.useMemo(() => {
    const list = workflowData?.data?.workflow || workflowData?.workflow;
    if (!Array.isArray(list)) return [];
    return list.map((item: any) => {
      const records = Array.isArray(item.records)
        ? item.records
        : (item.record ? [item.record] : []);
      return {
        code: item.code || '',
        name: item.name || item.code || 'Workflow Step',
        status: (item.status || (records.length > 0 ? 'COMPLETED' : 'PENDING')).toUpperCase(),
        recordExists: records.length > 0,
        records: records,
      };
    });
  }, [workflowData]);

  const renderRecordFields = (code: string, rec: any, recordIndex?: number, totalRecords?: number) => {
    if (!rec) return null;

    let fields: { label: string; value: any }[] = [];
    const upperCode = code?.toUpperCase() || '';

    if (upperCode.includes('ENQUIRY')) {
      fields = [
        { label: 'Enquiry No', value: rec.enquiry_number || rec.e_code || rec.number },
        { label: 'Enquiry Date', value: formatDate(rec.enquiry_date || rec.e_date || rec.created_date) },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('CUSTOMER_OFFER') || upperCode.includes('QUOTATION')) {
      fields = [
        { label: 'Offer No', value: rec.offer_number || rec.q_code || rec.quotation_code || rec.number },
        { label: 'Offer Date', value: formatDate(rec.offer_date || rec.q_date || rec.created_date) },
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : (rec.total_amount != null ? formatCurrencyAmount(rec.total_amount, rec, workflowData) : '-') },
        { label: 'Status', value: rec.status || (rec.q_approved_status === 1 ? 'Approved' : 'Pending') },
      ];
    } else if (upperCode.includes('SUPPLIER_OFFER')) {
      fields = [
        { label: 'Offer No', value: rec.offer_number || rec.offer_code || rec.sq_code || rec.offer_no },
        { label: 'Offer Date', value: formatDate(rec.offer_date || rec.sq_date || rec.created_date) },
        { label: 'Validity Date', value: formatDate(rec.validity_date) },
        { label: 'Validity Days', value: rec.validity_days != null ? `${rec.validity_days} Days` : '-' },
        ...(rec.amount != null || rec.total_amount != null ? [{ label: 'Amount', value: formatCurrencyAmount(rec.amount ?? rec.total_amount, rec, workflowData) }] : []),
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('CUSTOMER_ORDER') || (upperCode.includes('ORDER') && !upperCode.includes('SUPPLIER'))) {
      fields = [
        { label: 'Order No', value: rec.order_number || rec.so_code || rec.order_no },
        { label: 'Order Date', value: formatDate(rec.order_date || rec.so_order_date || rec.created_date) },
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : (rec.so_total_amount != null ? formatCurrencyAmount(rec.so_total_amount, rec, workflowData) : '-') },
        { label: 'Status', value: rec.status || (rec.so_approval === 1 ? 'Confirmed' : 'Pending') },
      ];
    } else if (upperCode.includes('SUPPLIER_PO') || upperCode.includes('SUPPLIER_ORDER') || upperCode.includes('PO')) {
      fields = [
        { label: 'PO No', value: rec.po_number || rec.po_code || rec.po_no },
        { label: 'PO Date', value: formatDate(rec.po_date || rec.created_date) },
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : '-' },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('SCHEDULE')) {
      fields = [
        { label: 'Schedule No', value: rec.schedule_number || rec.sh_code || rec.shipmentCode },
        { label: 'Schedule Date', value: formatDate(rec.schedule_date || rec.sh_date || rec.created_date) },
        { label: 'Customer Order', value: lookupOrderCode(rec.order_number || rec.customer_order_id, workflowData) },
        { label: 'Planned Date', value: formatDate(rec.planned_date) },
        { label: 'Product Name', value: rec.product_name },
        { label: 'Order Quantity', value: rec.order_quantity },
        { label: 'Scheduled Quantity', value: rec.scheduled_quantity },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('PACKING_LIST') || upperCode.includes('PACKING')) {
      fields = [
        { label: 'Packing List No', value: rec.packing_list_number || rec.pl_code || rec.code },
        { label: 'Packing Date', value: formatDate(rec.packing_date || rec.pl_date || rec.created_date) },
        { label: 'Shipment Code', value: lookupShipmentCode(rec.shipment_code || rec.pl_shipment_code || rec.shipment_id, workflowData) },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('SHIPMENT') || upperCode.includes('DESPATCH')) {
      fields = [
        { label: 'Shipment No', value: rec.shipment_number || rec.s_code || rec.code },
        { label: 'Shipment Date', value: formatDate(rec.shipment_date || rec.s_date || rec.created_date) },
        { label: 'Schedule No', value: rec.schedule_number || rec.schedule_id },
        { label: 'ETD / ETA', value: rec.s_etd ? `${formatDate(rec.s_etd)} / ${formatDate(rec.s_eta)}` : '-' },
        ...(rec.amount != null ? [{ label: 'Amount', value: formatCurrencyAmount(rec.amount, rec, workflowData) }] : []),
        { label: 'Status', value: rec.status || rec.s_transit_status },
      ];
    } else if (upperCode.includes('INVOICE')) {
      fields = [
        { label: 'Invoice No', value: rec.invoice_number || rec.otoi_code || rec.otmi_code || rec.code || rec.invoiceNo },
        { label: 'Invoice Date', value: formatDate(rec.invoice_date || rec.otoi_invoice_date || rec.otmi_invoice_date || rec.created_date) },
        ...(rec.shipment_number || rec.shipment_id ? [{ label: 'Shipment No', value: lookupShipmentCode(rec.shipment_number || rec.shipment_id, workflowData) }] : []),
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : '-' },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('DEBIT_NOTE')) {
      fields = [
        { label: 'Debit Note No', value: rec.debit_note_number || rec.dn_code || (rec.id ? `DBT${String(rec.id).padStart(7, '0')}` : '-') },
        { label: 'Date', value: formatDate(rec.debit_note_date || rec.created_date) },
        { label: 'Shipment No', value: lookupShipmentCode(rec.shipment_number || rec.shipment_id, workflowData) },
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : '-' },
        { label: 'Status', value: rec.status },
      ];
    } else if (upperCode.includes('COMMISSION')) {
      fields = [
        { label: 'Commission Code', value: rec.commission_code || (rec.id ? `CMM${String(rec.id).padStart(7, '0')}` : '-') },
        { label: 'Shipment No', value: lookupShipmentCode(rec.shipment_number || rec.shipment_id, workflowData) },
        { label: 'Shipment Amount', value: rec.shipment_amount != null ? formatCurrencyAmount(rec.shipment_amount, rec, workflowData) : '-' },
        { label: 'Commission Amount', value: rec.commission_amount != null ? formatCurrencyAmount(rec.commission_amount, rec, workflowData) : '-' },
        { label: 'Commission Received', value: rec.commission_received != null ? formatCurrencyAmount(rec.commission_received, rec, workflowData) : '-' },
        { label: 'Date', value: formatDate(rec.date) },
      ];
    } else if (upperCode.includes('PAYMENT')) {
      fields = [
        { label: 'Payment Code', value: rec.payment_code || rec.payment_number || rec.ip_code },
        { label: 'Payment Date', value: formatDate(rec.payment_date || rec.ip_payment_date) },
        { label: 'Payment Mode', value: rec.payment_mode || rec.ip_payment_mode },
        { label: 'Amount', value: rec.amount != null ? formatCurrencyAmount(rec.amount, rec, workflowData) : '-' },
        { label: 'Status', value: rec.status },
      ];
    } else {
      fields = Object.keys(rec)
        .filter(
          (key) =>
            !['id', 'details', 'created_date', 'updated_date', 'deleted_date', 'deleted', 'customer_name', 'currency'].includes(key)
        )
        .map((key) => ({
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          value: rec[key],
        }));
    }

    const path = resolveRecordPath(code, rec);
    const isMultiple = Boolean(totalRecords && totalRecords > 1);
    const primaryTitle = (
      rec.schedule_number ||
      rec.shipment_number ||
      rec.packing_list_number ||
      rec.debit_note_number ||
      rec.po_number ||
      rec.order_number ||
      rec.offer_number ||
      rec.enquiry_number ||
      (code ? `${code.replace(/_/g, ' ')} #${recordIndex}` : `Record #${recordIndex}`)
    );

    return (
      <div 
        className={cn(
          "rounded-xl p-3 sm:p-4 border transition-all mt-3",
          isMultiple
            ? "bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700"
            : "bg-slate-50/70 dark:bg-slate-900/40 border-slate-100 dark:border-slate-800/80",
          path ? "cursor-pointer hover:shadow-md" : ""
        )}
        onClick={() => path && navigate(path)}
      >
        {isMultiple && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0">
                #{recordIndex} of {totalRecords}
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 font-mono truncate">
                {primaryTitle}
              </span>
            </div>
            {rec.status && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded shrink-0">
                {String(rec.status).toLowerCase()}
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {fields.map((f, i) => (
            <div key={i} className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block truncate">
                {f.label}
              </span>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block truncate mt-0.5">
                {formatValue(f.value)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <div className="h-8 w-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Loading trading transaction workflow...</p>
      </div>
    );
  }

  if (workflowList.length === 0) {
    return (
      <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
        <p className="text-sm font-medium text-slate-500">No workflow steps found.</p>
      </div>
    );
  }

  const renderScheduleTable = (records: any[]) => (
    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-sm custom-scrollbar">
      <div className="bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {records.length} Schedules Overview
        </span>
        <span className="text-[10px] font-mono text-slate-400">Comparing schedule dates & quantities</span>
      </div>
      <table className="min-w-[620px] w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <th className="py-2.5 px-3">#</th>
            <th className="py-2.5 px-3">Schedule No</th>
            <th className="py-2.5 px-3">Schedule Date</th>
            <th className="py-2.5 px-3">Customer Order</th>
            <th className="py-2.5 px-3">Planned Date</th>
            <th className="py-2.5 px-3">Product Name</th>
            <th className="py-2.5 px-3 text-right">Order Qty</th>
            <th className="py-2.5 px-3 text-right">Scheduled Qty</th>
            <th className="py-2.5 px-3 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {records.map((r: any, idx: number) => (
            <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
              <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 font-mono">
                {r.schedule_number || r.sh_code || '-'}
              </td>
              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                {formatDate(r.schedule_date || r.sh_date)}
              </td>
              <td className="py-2.5 px-3 font-mono font-semibold text-primary">
                {lookupOrderCode(r.order_number || r.customer_order_id, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                {formatDate(r.planned_date)}
              </td>
              <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200 max-w-[200px] truncate" title={r.product_name}>
                {r.product_name || '-'}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                {formatValue(r.order_quantity)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                {formatValue(r.scheduled_quantity)}
              </td>
              <td className="py-2.5 px-3 text-center">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {r.status || 'Active'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderShipmentTable = (records: any[]) => (
    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-sm custom-scrollbar">
      <div className="bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {records.length} Shipments Overview
        </span>
        <span className="text-[10px] font-mono text-slate-400">Dispatch & transit details</span>
      </div>
      <table className="min-w-[540px] w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <th className="py-2.5 px-3">#</th>
            <th className="py-2.5 px-3">Shipment No</th>
            <th className="py-2.5 px-3">Shipment Date</th>
            <th className="py-2.5 px-3">Schedule No</th>
            <th className="py-2.5 px-3 text-right">Amount</th>
            <th className="py-2.5 px-3 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {records.map((r: any, idx: number) => (
            <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
              <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 font-mono">
                {r.shipment_number || r.s_code || (r.id ? `SHP${String(r.id).padStart(7, '0')}` : '-')}
              </td>
              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                {formatDate(r.shipment_date || r.s_date)}
              </td>
              <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                {r.schedule_number || r.schedule_id || '-'}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                {formatCurrencyAmount(r.amount, r, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-center">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50">
                  {r.status || 'Active'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderDebitNoteTable = (records: any[]) => (
    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-sm custom-scrollbar">
      <div className="bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {records.length} Debit Notes Overview
        </span>
        <span className="text-[10px] font-mono text-slate-400">Shipment debit note amounts & status</span>
      </div>
      <table className="min-w-[500px] w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <th className="py-2.5 px-3">#</th>
            <th className="py-2.5 px-3">Debit Note No</th>
            <th className="py-2.5 px-3">Shipment No</th>
            <th className="py-2.5 px-3 text-right">Amount</th>
            <th className="py-2.5 px-3 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {records.map((r: any, idx: number) => (
            <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
              <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 font-mono">
                {r.debit_note_number || r.dn_code || (r.id ? `DBT${String(r.id).padStart(7, '0')}` : '-')}
              </td>
              <td className="py-2.5 px-3 font-mono font-semibold text-primary">
                {lookupShipmentCode(r.shipment_number || r.shipment_id || r.dn_shipment_id, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                {formatCurrencyAmount(r.amount, r, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-center">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50">
                  {r.status || 'Pending'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderCommissionTable = (records: any[]) => (
    <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-sm custom-scrollbar">
      <div className="bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {records.length} Commission Records Overview
        </span>
        <span className="text-[10px] font-mono text-slate-400">Commission breakdown & receipt date</span>
      </div>
      <table className="min-w-[620px] w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <th className="py-2.5 px-3">#</th>
            <th className="py-2.5 px-3">Commission Code</th>
            <th className="py-2.5 px-3">Shipment No</th>
            <th className="py-2.5 px-3 text-right">Shipment Amount</th>
            <th className="py-2.5 px-3 text-right">Commission Amount</th>
            <th className="py-2.5 px-3 text-right">Commission Received</th>
            <th className="py-2.5 px-3">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {records.map((r: any, idx: number) => (
            <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
              <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 font-mono">
                {r.commission_code || r.cr_code || (r.id ? `CMM${String(r.id).padStart(7, '0')}` : '-')}
              </td>
              <td className="py-2.5 px-3 font-mono font-semibold text-primary">
                {lookupShipmentCode(r.shipment_number || r.shipment_id || r.cr_shipment_id, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                {formatCurrencyAmount(r.shipment_amount, r, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                {formatCurrencyAmount(r.commission_amount, r, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrencyAmount(r.commission_received, r, workflowData)}
              </td>
              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                {formatDate(r.date)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-5 sm:ml-8 space-y-6 sm:space-y-8 pl-6 sm:pl-8 py-2">
      {workflowList.map((phase: any, idx: number) => {
        const upperCode = (phase.code || '').toUpperCase();
        return (
          <div key={idx} className="relative">
            {/* Bullet point indicator */}
            <div
              className={cn(
                'absolute -left-[2.25rem] sm:-left-[2.875rem] top-0.5 h-6 w-6 sm:h-7 sm:w-7 rounded-full border-2 flex items-center justify-center shadow-sm shrink-0',
                phase.status === 'COMPLETED'
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : phase.status === 'CURRENT' || phase.status === 'ACTIVE'
                  ? 'bg-background border-primary text-primary animate-pulse'
                  : 'bg-background border-slate-200 dark:border-slate-800 text-slate-400'
              )}
            >
              {phase.status === 'COMPLETED' ? (
                <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              ) : (
                <div className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
            </div>

            {/* Phase Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
              <h4
                className={cn(
                  'text-xs sm:text-sm font-bold',
                  phase.status === 'COMPLETED'
                    ? 'text-slate-850 dark:text-slate-250'
                    : phase.status === 'CURRENT' || phase.status === 'ACTIVE'
                    ? 'text-primary'
                    : 'text-slate-400'
                )}
              >
                {phase.name}
              </h4>

              <span
                className={cn(
                  'text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border',
                  phase.status === 'COMPLETED'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                    : phase.status === 'CURRENT' || phase.status === 'ACTIVE'
                    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                    : 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700'
                )}
              >
                {phase.status}
              </span>
            </div>

            {/* Render mapped record detail fields or multi-record table */}
            {phase.recordExists && phase.records.length > 1 ? (
              upperCode.includes('SCHEDULE') ? renderScheduleTable(phase.records) :
              upperCode.includes('SHIPMENT') || upperCode.includes('DESPATCH') ? renderShipmentTable(phase.records) :
              upperCode.includes('DEBIT_NOTE') ? renderDebitNoteTable(phase.records) :
              upperCode.includes('COMMISSION') ? renderCommissionTable(phase.records) :
              phase.records.map((rec: any, recIdx: number) => (
                <React.Fragment key={recIdx}>
                  {renderRecordFields(phase.code, rec, recIdx + 1, phase.records.length)}
                </React.Fragment>
              ))
            ) : phase.recordExists && phase.records.length === 1 ? (
              renderRecordFields(phase.code, phase.records[0], 1, 1)
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 italic mt-2">
                No records created for this stage yet.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
