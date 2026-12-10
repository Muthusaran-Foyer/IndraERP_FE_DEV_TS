import React, { useState, useMemo, useEffect } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingPaymentService } from '@/services/trading/tradingPaymentService';

export interface PaymentFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  invoice?: string;
  payment_mode?: string;
  code?: string;
  status?: string;
  approvalstatus?: string;
  page?: number;
  paginate?: boolean;

  // Compatibility aliases
  customer_id?: any;
  customerId?: any;
  invoice_id?: any;
  invoiceId?: any;
  paymentMode?: string;
  startDate?: string;
  endDate?: string;
  min_amount?: string;
  max_amount?: string;
}

interface PaymentFilterPopoverProps {
  onApply: (filters: PaymentFilters) => void;
  onReset: () => void;
  initialFilters?: PaymentFilters;
  primaryColor?: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Invoice', value: 'invoice' },
  { label: 'Payment Mode', value: 'payment_mode' },
  { label: 'Payment Code', value: 'code' },
  { label: 'Status', value: 'status' },
  { label: 'Approval Status', value: 'approvalstatus' },
];

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Received', value: 'Received' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Verified', value: 'Verified' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
];

const APPROVAL_STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'APPROVED', value: 'APPROVED' },
  { label: 'PENDING', value: 'PENDING' },
  { label: 'REJECTED', value: 'REJECTED' },
  { label: 'CANCELLED', value: 'CANCELLED' },
];

const PAYMENT_MODE_OPTIONS = [
  { label: 'All Modes', value: '' },
  { label: 'Bank Transfer', value: 'Bank Transfer' },
  { label: 'NEFT', value: 'NEFT' },
  { label: 'RTGS', value: 'RTGS' },
  { label: 'IMPS', value: 'IMPS' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Cheque', value: 'Cheque' },
  { label: 'Cash', value: 'Cash' },
  { label: 'DD', value: 'DD' },
];

export function PaymentFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor = '#e11d48',
}: PaymentFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<PaymentFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  const { data: custData } = useQuery({
    queryKey: ['customersListPaymentFilter'],
    queryFn: () => dropdownService.getCustomers()
  });

  const { data: invData } = useQuery({
    queryKey: ['invoicesListPaymentFilter'],
    queryFn: () => tradingPaymentService.getInvoicesDropdown()
  });

  const getOptions = (data: any, labelKeys: string[]) => {
    const raw = data?.data !== undefined ? data.data : data;
    const list = Array.isArray(raw)
      ? raw
      : (Array.isArray(raw?.results)
        ? raw.results
        : (Array.isArray(data?.results) ? data.results : []));
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any, index: number) => {
      if (item.value !== undefined && item.label !== undefined) {
        return { label: String(item.label), value: String(item.value) };
      }
      const val = item.id ?? item._id ?? item.code ?? index;
      let label = String(val);
      for (const k of labelKeys) {
        if (item[k]) {
          label = item[k];
          break;
        }
      }
      return { label, value: String(val) };
    });
  };

  const customerOptions = useMemo(() => {
    const opts = getOptions(custData, ['com_displayname', 'name', 'com_name']);
    return [{ label: 'All Customers', value: '' }, ...opts];
  }, [custData]);

  const invoiceOptions = useMemo(() => {
    const raw = (invData as any)?.data !== undefined ? (invData as any).data : invData;
    const list = Array.isArray(raw)
      ? raw
      : (Array.isArray(raw?.results)
        ? raw.results
        : (Array.isArray((invData as any)?.results) ? (invData as any).results : []));

    const opts = list.map((item: any, idx: number) => {
      const code = item.otoi_code || item.invoice_code || item.code || item.invoice_no || item.s_inv_no || item.label || String(item.id || idx);
      return {
        label: String(code),
        value: String(code)
      };
    });
    return [{ label: 'All Invoices', value: '' }, ...opts];
  }, [invData]);

  const handleReset = () => {
    const empty: PaymentFilters = {
      from: '',
      to: '',
      customer: undefined,
      invoice: '',
      payment_mode: '',
      code: '',
      status: '',
      approvalstatus: '',
      page: 1,
      paginate: true,
      customer_id: undefined,
      startDate: '',
      endDate: '',
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: PaymentFilters = {
      page: 1,
      paginate: true,
    };

    if (filters.from && filters.from.trim()) {
      const trimmed = filters.from.trim().split('T')[0].split(' ')[0];
      cleanedFilters.from = trimmed;
      cleanedFilters.startDate = trimmed;
    } else if (filters.startDate && filters.startDate.trim()) {
      const trimmed = filters.startDate.trim().split('T')[0].split(' ')[0];
      cleanedFilters.from = trimmed;
      cleanedFilters.startDate = trimmed;
    }

    if (filters.to && filters.to.trim()) {
      const trimmed = filters.to.trim().split('T')[0].split(' ')[0];
      cleanedFilters.to = trimmed;
      cleanedFilters.endDate = trimmed;
    } else if (filters.endDate && filters.endDate.trim()) {
      const trimmed = filters.endDate.trim().split('T')[0].split(' ')[0];
      cleanedFilters.to = trimmed;
      cleanedFilters.endDate = trimmed;
    }

    const custVal = filters.customer !== undefined ? filters.customer : (filters.customer_id ?? filters.customerId);
    if (custVal !== undefined && custVal !== null && custVal !== '') {
      const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.customer = num;
        cleanedFilters.customer_id = num;
      }
    }

    const invVal = filters.invoice || filters.invoice_id || filters.invoiceId;
    if (invVal && String(invVal).trim()) {
      const trimmed = String(invVal).trim();
      cleanedFilters.invoice = trimmed;
    }

    const modeVal = filters.payment_mode || filters.paymentMode;
    if (modeVal && String(modeVal).trim() && modeVal !== 'all') {
      const trimmed = String(modeVal).trim();
      cleanedFilters.payment_mode = trimmed;
    }

    if (filters.code !== undefined && filters.code !== null && String(filters.code).trim() !== '') {
      cleanedFilters.code = String(filters.code).trim();
    } else {
      cleanedFilters.code = '';
    }

    const statusVal = filters.status;
    if (statusVal && String(statusVal).trim() && statusVal !== 'all') {
      cleanedFilters.status = String(statusVal).trim();
    }

    const approvalStatusVal = filters.approvalstatus;
    if (approvalStatusVal && String(approvalStatusVal).trim() && approvalStatusVal !== 'all') {
      cleanedFilters.approvalstatus = String(approvalStatusVal).trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof PaymentFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 h-9 px-3 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer">
        <Filter className="w-3.5 h-3.5 text-slate-500" />
        <span className="font-bold tracking-wider text-[11px] uppercase">Advanced Filter</span>
      </PopoverTrigger>
      <PopoverContent className="w-86 p-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="end">
        <div className="flex items-center justify-between border-b pb-2 mb-2 border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Advanced Filter</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            onClick={handleReset}
            title="Reset all values"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Field</label>
            <CustomSearchSelect
              value={selectedField}
              onChange={(val) => setSelectedField(val)}
              options={FIELD_OPTIONS}
              placeholder="Select field"
            />
          </div>

          {(selectedField === 'date' || selectedField === 'dateRange') && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={filters.from ? filters.from.split(' ')[0] : (filters.startDate || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilter('from', val);
                    updateFilter('startDate', val);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={filters.to ? filters.to.split(' ')[0] : (filters.endDate || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilter('to', val);
                    updateFilter('endDate', val);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</label>
              <CustomSearchSelect
                value={filters.customer !== undefined && filters.customer !== null ? String(filters.customer) : (filters.customer_id ? String(filters.customer_id) : '')}
                onChange={(val) => {
                  const num = Number(val);
                  updateFilter('customer', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('customer_id', !isNaN(num) && num > 0 ? num : undefined);
                }}
                options={customerOptions}
                placeholder="Select Customer"
              />
            </div>
          )}

          {(selectedField === 'invoice' || selectedField === 'invoiceCode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Invoice</label>
              <div className="space-y-1.5">
                <CustomSearchSelect
                  value={filters.invoice || ''}
                  onChange={(val) => updateFilter('invoice', val)}
                  options={invoiceOptions}
                  allowCustom={true}
                  placeholder="Select or type Invoice (e.g. INV000001)"
                />
                <input
                  type="text"
                  placeholder="Or type invoice code (e.g. INV000001)"
                  value={filters.invoice || ''}
                  onChange={(e) => updateFilter('invoice', e.target.value)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {(selectedField === 'payment_mode' || selectedField === 'paymentMode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payment Mode</label>
              <div className="space-y-1.5">
                <CustomSearchSelect
                  value={filters.payment_mode || filters.paymentMode || ''}
                  onChange={(val) => {
                    updateFilter('payment_mode', val);
                    updateFilter('paymentMode', val);
                  }}
                  options={PAYMENT_MODE_OPTIONS}
                  allowCustom={true}
                  placeholder="Select or type Payment Mode (e.g. Bank Transfer)"
                />
                <input
                  type="text"
                  placeholder="Or type payment mode (e.g. Bank Transfer)"
                  value={filters.payment_mode || filters.paymentMode || ''}
                  onChange={(e) => {
                    updateFilter('payment_mode', e.target.value);
                    updateFilter('paymentMode', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payment Code</label>
              <input
                type="text"
                placeholder="payment code "
                value={filters.code || ''}
                onChange={(e) => updateFilter('code', e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'status' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</label>
              <CustomSearchSelect
                value={filters.status || ''}
                onChange={(val) => updateFilter('status', val)}
                options={STATUS_OPTIONS}
                placeholder="Select Status"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
              <CustomSearchSelect
                value={filters.approvalstatus || ''}
                onChange={(val) => updateFilter('approvalstatus', val)}
                options={APPROVAL_STATUS_OPTIONS}
                placeholder="Select Approval Status"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-1">
            <Button
              variant="ghost"
              onClick={() => setIsOpen(false)}
              className="h-9 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleApply}
              className="h-9 text-white font-bold rounded-lg text-xs uppercase tracking-wider cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Apply
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
