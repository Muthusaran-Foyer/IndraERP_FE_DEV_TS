import React, { useState, useEffect, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { storeOrderService } from '@/services/store/storeServices';
import { apiClient } from '@/lib/api-client';

export interface StorePurchaseOrderFilters {
  from?: string;
  to?: string;
  supplier?: number | string;
  customer?: number | string;
  order?: number | string;
  approvalstatus?: string;
  code?: string;
  page?: number;
  paginate?: boolean;

  // Compatibility aliases
  startDate?: string;
  endDate?: string;
  dateFrom?: any;
  dateTo?: any;
  fromDate?: string;
  toDate?: string;
  supplierId?: string | number | (string | number)[];
  supplier_id?: string | number;
  supplierNames?: string[];
  customerId?: string | number;
  customer_id?: string | number;
  customerNames?: string[];
  orderReference?: string;
  order_reference?: string;
  orderId?: string | number;
  poCode?: string;
  po_code?: string;
  status?: string;
  searchQuery?: string;
  search?: string;
}

interface StorePurchaseOrderFilterPopoverProps {
  onApply: (filters: StorePurchaseOrderFilters) => void;
  onReset: () => void;
  initialFilters?: StorePurchaseOrderFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Customer', value: 'customer' },
  { label: 'Order', value: 'order' },
  { label: 'Approval Status', value: 'approvalstatus' },
  { label: 'Purchase Order Code', value: 'code' },
];

const APPROVAL_STATUS_OPTIONS = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function StorePurchaseOrderFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: StorePurchaseOrderFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<StorePurchaseOrderFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data)
      ? data.data
      : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any, index: number) => {
      if (item.value !== undefined && item.label !== undefined) {
        return { label: String(item.label), value: String(item.value) };
      }
      const val = item.id ?? item._id ?? item.value ?? item.code ?? index;
      let label = String(val);
      for (const k of labelKeys) {
        if (item[k]) {
          label = String(item[k]);
          break;
        }
      }
      return { label, value: String(val) };
    });
  };

  // Fetch suppliers dropdown data
  const { data: suppData } = useQuery({
    queryKey: ['storePOSuppliersListFilters'],
    queryFn: async () => {
      try {
        const res = await dropdownService.getSuppliers();
        return res;
      } catch {
        return await apiClient.get<any>('/api/storeapp/tblmastersupplierdetailsstore/').catch(() => []);
      }
    },
  });

  const supplierOptions = useMemo(() => {
    return getOptions(suppData, ['com_displayname', 'name', 'com_name']);
  }, [suppData]);

  // Fetch customers dropdown data
  const { data: custData } = useQuery({
    queryKey: ['storePOCustomersListFilters'],
    queryFn: async () => {
      try {
        const res = await dropdownService.getCustomers();
        return res;
      } catch {
        return await apiClient.get<any>('/api/storeapp/tblmastercustomerdetailsstore/').catch(() => []);
      }
    },
  });

  const customerOptions = useMemo(() => {
    return getOptions(custData, ['com_displayname', 'name', 'com_name']);
  }, [custData]);

  // Fetch store orders dropdown data
  const { data: ordsData } = useQuery({
    queryKey: ['storeOrdersListForPOFilter'],
    queryFn: async () => {
      try {
        const res = await storeOrderService.getAll(1, { pageSize: 1000 });
        return res;
      } catch {
        return await apiClient.get<any>('/api/storeapp/tblmasterorderstore/').catch(() => []);
      }
    },
  });

  const orderOptions = useMemo(() => {
    const list =
      ordsData?.results ||
      ordsData?.data?.results ||
      (Array.isArray(ordsData) ? ordsData : (Array.isArray(ordsData?.data) ? ordsData.data : []));
    return (list || []).map((item: any) => ({
      label: item.so_code || item.order_no || item.code || `ORD-${item.id}`,
      value: String(item.id),
    }));
  }, [ordsData]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.from || filters.to || filters.startDate || filters.endDate || filters.dateFrom || filters.dateTo) count++;
    if (filters.supplier !== undefined && filters.supplier !== '' || filters.supplierId !== undefined) count++;
    if (filters.customer !== undefined && filters.customer !== '' || filters.customerId !== undefined) count++;
    if (filters.order !== undefined && filters.order !== '' || filters.orderReference) count++;
    if (filters.approvalstatus || (filters.status && filters.status !== 'all')) count++;
    if (filters.code || filters.poCode) count++;
    return count;
  }, [filters]);

  const handleReset = () => {
    const empty: StorePurchaseOrderFilters = {
      from: '',
      to: '',
      supplier: undefined,
      customer: undefined,
      order: undefined,
      approvalstatus: '',
      code: '',
      startDate: '',
      endDate: '',
      dateFrom: undefined,
      dateTo: undefined,
      supplierId: undefined,
      supplierNames: [],
      customerId: undefined,
      customerNames: [],
      orderReference: '',
      poCode: '',
      status: 'all',
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: StorePurchaseOrderFilters = {};

    if (filters.from && filters.from.trim()) {
      const raw = filters.from.trim();
      const val = raw.includes(':') ? raw : `${raw} 00:00:00`;
      cleanedFilters.from = val;
      cleanedFilters.startDate = raw.split(' ')[0];
      cleanedFilters.dateFrom = new Date(raw.split(' ')[0]);
    }
    if (filters.to && filters.to.trim()) {
      const raw = filters.to.trim();
      const val = raw.includes(':') ? raw : `${raw} 23:59:59`;
      cleanedFilters.to = val;
      cleanedFilters.endDate = raw.split(' ')[0];
      cleanedFilters.dateTo = new Date(raw.split(' ')[0]);
    }

    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal !== undefined && supVal !== null && supVal !== '') {
      const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.supplier = num;
        cleanedFilters.supplierId = num;
      }
    }

    const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
    if (custVal !== undefined && custVal !== null && custVal !== '') {
      const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.customer = num;
        cleanedFilters.customerId = num;
      }
    }

    const ordVal = filters.order !== undefined ? filters.order : filters.orderReference;
    if (ordVal !== undefined && ordVal !== null && ordVal !== '') {
      const num = Array.isArray(ordVal) ? Number(ordVal[0]) : Number(ordVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.order = num;
        cleanedFilters.orderReference = String(num);
      }
    }

    const statusVal = filters.approvalstatus || filters.status;
    if (statusVal && statusVal.trim() && statusVal !== 'all') {
      cleanedFilters.approvalstatus = statusVal.trim();
      cleanedFilters.status = statusVal.trim();
    }

    const codeVal = filters.code || filters.poCode;
    if (codeVal && codeVal.trim()) {
      cleanedFilters.code = codeVal.trim();
      cleanedFilters.poCode = codeVal.trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof StorePurchaseOrderFilters, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer">
        <Filter className="h-3.5 w-3.5" /> Advanced Filter
        {activeFilterCount > 0 && (
          <span
            className="flex items-center justify-center h-4 w-4 rounded-full text-[9px] text-white font-bold"
            style={{ backgroundColor: primaryColor }}
          >
            {activeFilterCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-86 p-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100"
        align="start"
      >
        <div className="flex items-center justify-between border-b pb-2 mb-2 border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Advanced Filter</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:white cursor-pointer"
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

          {selectedField === 'date' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={filters.from ? filters.from.split(' ')[0] : (filters.startDate || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilter('from', val ? `${val} 00:00:00` : '');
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
                    updateFilter('to', val ? `${val} 23:59:59` : '');
                    updateFilter('endDate', val);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'supplier' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Supplier</label>
              <CustomSearchSelect
                value={
                  filters.supplier !== undefined && filters.supplier !== null
                    ? String(filters.supplier)
                    : (filters.supplierId ? String(filters.supplierId) : '')
                }
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('supplier', !isNaN(num) ? num : undefined);
                  updateFilter('supplierId', !isNaN(num) ? num : undefined);
                }}
                options={supplierOptions.filter((o: any) => o.value !== '')}
                placeholder="Select supplier..."
              />
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Customer</label>
              <CustomSearchSelect
                value={
                  filters.customer !== undefined && filters.customer !== null
                    ? String(filters.customer)
                    : (filters.customerId ? String(filters.customerId) : '')
                }
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('customer', !isNaN(num) ? num : undefined);
                  updateFilter('customerId', !isNaN(num) ? num : undefined);
                }}
                options={customerOptions.filter((o: any) => o.value !== '')}
                placeholder="Select customer..."
              />
            </div>
          )}

          {selectedField === 'order' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Order</label>
              <CustomSearchSelect
                value={
                  filters.order !== undefined && filters.order !== null
                    ? String(filters.order)
                    : (filters.orderReference ? String(filters.orderReference) : '')
                }
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('order', !isNaN(num) ? num : undefined);
                  updateFilter('orderReference', !isNaN(num) ? String(num) : undefined);
                }}
                options={orderOptions.filter((o: any) => o.value !== '')}
                placeholder="Select order..."
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Approval Status</label>
              <CustomSearchSelect
                value={filters.approvalstatus || filters.status || ''}
                onChange={(val) => {
                  updateFilter('approvalstatus', val || undefined);
                  updateFilter('status', val || undefined);
                }}
                options={APPROVAL_STATUS_OPTIONS}
                placeholder="Select status..."
              />
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Purchase Order Code</label>
              <input
                type="text"
                placeholder="Enter PO code"
                value={filters.code || filters.poCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('poCode', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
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

