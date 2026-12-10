import React, { useState, useMemo, useEffect } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';

export interface InvoiceFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  supplier?: number | string;
  shipment?: string;
  container_no?: string;
  code?: string;
  approvalstatus?: string;
  paginate?: boolean;

  // Compatibility aliases
  startDate?: string;
  endDate?: string;
  customerId?: any;
  supplierId?: any;
  salesPersonId?: any;
  minAmount?: string;
  maxAmount?: string;
  invoiceCode?: string;
  shipmentId?: string;
  containerNo?: string;
  poNo?: string;
  status?: string;
}

interface InvoiceFilterPopoverProps {
  onApply: (filters: InvoiceFilters) => void;
  onReset: () => void;
  initialFilters?: InvoiceFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Shipment', value: 'shipment' },
  { label: 'Container No', value: 'container_no' },
  { label: 'Code', value: 'code' },
  { label: 'Approval Status', value: 'approvalstatus' },
];

const APPROVAL_STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'APPROVED', value: 'APPROVED' },
  { label: 'PENDING', value: 'PENDING' },
  { label: 'REJECTED', value: 'REJECTED' },
  { label: 'CANCELLED', value: 'CANCELLED' },
];

export function InvoiceFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: InvoiceFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<InvoiceFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Fetch dropdown data
  const { data: custData } = useQuery({
    queryKey: ['customersListInvoiceFilter'],
    queryFn: () => dropdownService.getCustomers()
  });

  const { data: suppData } = useQuery({
    queryKey: ['suppliersListInvoiceFilter'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const { data: shpData } = useQuery({
    queryKey: ['shipmentsListInvoiceFilter'],
    queryFn: () => tradingShipmentService.getShipments(1, '', { paginate: false })
  });

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data) ? data.data : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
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

  const supplierOptions = useMemo(() => {
    const opts = getOptions(suppData, ['com_displayname', 'name', 'com_name']);
    return [{ label: 'All Suppliers', value: '' }, ...opts];
  }, [suppData]);

  const shipmentOptions = useMemo(() => {
    const raw: any = shpData;
    const list = Array.isArray(raw?.data)
      ? raw.data
      : (raw?.data?.results || raw?.results || (Array.isArray(raw) ? raw : []));
    const arr = Array.isArray(list) ? list : [];
    const opts = arr.map((item: any, index: number) => {
      const code = item.s_code || item.shipment_code || item.code || item.shipmentCode || item.label || String(item.id || index);
      return {
        label: String(code),
        value: String(code)
      };
    });
    return [{ label: 'All Shipments', value: '' }, ...opts];
  }, [shpData]);

  const handleReset = () => {
    const empty: InvoiceFilters = {
      from: '',
      to: '',
      customer: undefined,
      supplier: undefined,
      shipment: '',
      container_no: '',
      code: '',
      approvalstatus: '',
      paginate: true,
      startDate: '',
      endDate: '',
      customerId: undefined,
      supplierId: undefined,
      shipmentId: '',
      containerNo: '',
      invoiceCode: '',
      status: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: InvoiceFilters = { paginate: true };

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

    const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
    if (custVal !== undefined && custVal !== null && custVal !== '') {
      const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.customer = num;
        cleanedFilters.customerId = num;
      }
    }

    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal !== undefined && supVal !== null && supVal !== '') {
      const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.supplier = num;
        cleanedFilters.supplierId = num;
      }
    }

    const shipmentVal = filters.shipment || filters.shipmentId;
    if (shipmentVal && String(shipmentVal).trim()) {
      const trimmed = String(shipmentVal).trim();
      cleanedFilters.shipment = trimmed;
      cleanedFilters.shipmentId = trimmed;
    }

    const containerVal = filters.container_no || filters.containerNo;
    if (containerVal && String(containerVal).trim()) {
      const trimmed = String(containerVal).trim();
      cleanedFilters.container_no = trimmed;
      cleanedFilters.containerNo = trimmed;
    }

    const codeVal = filters.code !== undefined ? filters.code : filters.invoiceCode;
    if (codeVal !== undefined && codeVal !== null && String(codeVal).trim() !== '') {
      const trimmed = String(codeVal).trim();
      cleanedFilters.code = trimmed;
      cleanedFilters.invoiceCode = trimmed;
    }

    const statusVal = filters.approvalstatus || (filters.status && filters.status !== 'all' ? filters.status : undefined);
    if (statusVal && String(statusVal).trim() && statusVal !== 'all') {
      const trimmed = String(statusVal).trim();
      cleanedFilters.approvalstatus = trimmed;
      cleanedFilters.status = trimmed;
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof InvoiceFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer">
        <Filter className="h-3.5 w-3.5" /> Advanced Filter
      </PopoverTrigger>
      <PopoverContent className="w-86 p-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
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

          {(selectedField === 'date' || selectedField === 'invoiceDate') && (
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
                value={filters.customer !== undefined && filters.customer !== null ? String(filters.customer) : (filters.customerId ? String(Array.isArray(filters.customerId) ? filters.customerId[0] : filters.customerId) : '')}
                onChange={(val) => {
                  const num = Number(val);
                  updateFilter('customer', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('customerId', !isNaN(num) && num > 0 ? num : undefined);
                }}
                options={customerOptions}
                placeholder="Select Customer"
              />
            </div>
          )}

          {selectedField === 'supplier' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Supplier</label>
              <CustomSearchSelect
                value={filters.supplier !== undefined && filters.supplier !== null ? String(filters.supplier) : (filters.supplierId ? String(filters.supplierId) : '')}
                onChange={(val) => {
                  const num = Number(val);
                  updateFilter('supplier', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('supplierId', !isNaN(num) && num > 0 ? num : undefined);
                }}
                options={supplierOptions}
                placeholder="Select Supplier"
              />
            </div>
          )}

          {(selectedField === 'shipment' || selectedField === 'shipmentId') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Shipment</label>
              <div className="space-y-1.5">
                <CustomSearchSelect
                  value={filters.shipment || filters.shipmentId || ''}
                  onChange={(val) => {
                    updateFilter('shipment', val);
                    updateFilter('shipmentId', val);
                  }}
                  options={shipmentOptions}
                  allowCustom={true}
                  placeholder="Select or type Shipment (e.g. SHP-2026-001)"
                />
                <input
                  type="text"
                  placeholder="Or type shipment code (e.g. SHP-2026-001)"
                  value={filters.shipment || filters.shipmentId || ''}
                  onChange={(e) => {
                    updateFilter('shipment', e.target.value);
                    updateFilter('shipmentId', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {(selectedField === 'container_no' || selectedField === 'containerNo') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Container No</label>
              <input
                type="text"
                placeholder="Search container no (e.g. MSCU1234567)"
                value={filters.container_no || filters.containerNo || ''}
                onChange={(e) => {
                  updateFilter('container_no', e.target.value);
                  updateFilter('containerNo', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {(selectedField === 'code' || selectedField === 'invoiceCode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Code</label>
              <input
                type="text"
                placeholder="invoice code"
                value={filters.code || filters.invoiceCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('invoiceCode', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {(selectedField === 'approvalstatus' || selectedField === 'status') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
              <CustomSearchSelect
                value={filters.approvalstatus || filters.status || ''}
                onChange={(val) => {
                  updateFilter('approvalstatus', val);
                  updateFilter('status', val);
                }}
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
