import React, { useState, useMemo, useEffect } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';

export interface StoreShipmentFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  customerId?: number | string;
  customerName?: string;
  salesPerson?: string | number;
  sales_person?: string | number;
  salesPersonName?: string;
  code?: string;
  d_code?: string;
  shipmentCode?: string;
  scheduleCode?: string;
  schedule_code?: string;
  orderCode?: string;
  order_code?: string;
  approvalstatus?: string;
  status?: string;
  paginate?: boolean;

  // Compatibility aliases
  startDate?: string;
  endDate?: string;
  dateFrom?: any;
  dateTo?: any;
}

interface StoreShipmentFilterPopoverProps {
  onApply: (filters: StoreShipmentFilters) => void;
  onReset: () => void;
  initialFilters?: StoreShipmentFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Sales Person', value: 'sales_person' },
  { label: 'Shipment Code', value: 'code' },
  { label: 'Schedule Code', value: 'schedule_code' },
  { label: 'Order Code', value: 'order_code' },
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

export function ShipmentFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: StoreShipmentFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<StoreShipmentFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Fetch customer list
  const { data: custData } = useQuery({
    queryKey: ['storeCustomersListShipmentFilter'],
    queryFn: () => dropdownService.getCustomers(),
  });

  // Fetch sales person / user list
  const { data: usersData } = useQuery({
    queryKey: ['storeUsersListShipmentFilter'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/agencyapp/dropdown/users/');
        return res?.data || res || [];
      } catch {
        return dropdownService.getSalesPersons();
      }
    },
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

  const salesPersonOptions = useMemo(() => {
    const raw = usersData?.data || usersData || [];
    const list = Array.isArray(raw) ? raw : (raw?.results || []);
    const opts = list.map((u: any) => {
      const name = u.display_name || u.username || u.name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || `User #${u.id}`;
      return {
        label: name,
        value: name,
      };
    });
    return [{ label: 'All Sales Persons', value: '' }, ...opts];
  }, [usersData]);

  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.from || filters.to || filters.startDate || filters.endDate || filters.dateFrom || filters.dateTo) count++;
    if (filters.customer || filters.customerId || filters.customerName) count++;
    if (filters.salesPerson || filters.sales_person) count++;
    if (filters.code || filters.d_code || filters.shipmentCode) count++;
    if (filters.scheduleCode || filters.schedule_code) count++;
    if (filters.orderCode || filters.order_code) count++;
    if (filters.approvalstatus && filters.approvalstatus !== 'all') count++;
    return count;
  }, [filters]);

  const handleReset = () => {
    const empty: StoreShipmentFilters = {
      from: '',
      to: '',
      customer: undefined,
      customerId: undefined,
      customerName: undefined,
      salesPerson: '',
      sales_person: '',
      salesPersonName: '',
      code: '',
      d_code: '',
      shipmentCode: '',
      scheduleCode: '',
      schedule_code: '',
      orderCode: '',
      order_code: '',
      approvalstatus: '',
      status: '',
      paginate: true,
      startDate: '',
      endDate: '',
      dateFrom: undefined,
      dateTo: undefined,
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: StoreShipmentFilters = { paginate: true };

    if (filters.from && filters.from.trim()) {
      const trimmed = filters.from.trim().split('T')[0].split(' ')[0];
      cleanedFilters.from = trimmed;
      cleanedFilters.startDate = trimmed;
    } else if (filters.startDate && filters.startDate.trim()) {
      const trimmed = filters.startDate.trim().split('T')[0].split(' ')[0];
      cleanedFilters.from = trimmed;
      cleanedFilters.startDate = trimmed;
    } else if (filters.dateFrom) {
      const trimmed = (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString() : String(filters.dateFrom)).split('T')[0];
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
    } else if (filters.dateTo) {
      const trimmed = (filters.dateTo instanceof Date ? filters.dateTo.toISOString() : String(filters.dateTo)).split('T')[0];
      cleanedFilters.to = trimmed;
      cleanedFilters.endDate = trimmed;
    }

    const custVal = filters.customer !== undefined ? filters.customer : filters.customerId;
    if (custVal !== undefined && custVal !== null && custVal !== '') {
      const num = Array.isArray(custVal) ? Number(custVal[0]) : Number(custVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.customer = num;
        cleanedFilters.customerId = num;
      } else {
        cleanedFilters.customer = String(custVal);
        cleanedFilters.customerName = String(custVal);
      }
    } else if (filters.customerName) {
      cleanedFilters.customerName = filters.customerName;
      cleanedFilters.customer = filters.customerName;
    }

    const spVal = filters.salesPerson || filters.sales_person;
    if (spVal !== undefined && spVal !== null && String(spVal).trim() !== '') {
      cleanedFilters.salesPerson = spVal;
      cleanedFilters.sales_person = spVal;
      cleanedFilters.salesPersonName = String(spVal);
    }

    const codeVal = filters.code !== undefined ? filters.code : (filters.shipmentCode || filters.d_code);
    if (codeVal !== undefined && codeVal !== null && String(codeVal).trim() !== '') {
      const trimmed = String(codeVal).trim();
      cleanedFilters.code = trimmed;
      cleanedFilters.d_code = trimmed;
      cleanedFilters.shipmentCode = trimmed;
    }

    const schVal = filters.scheduleCode || filters.schedule_code;
    if (schVal && String(schVal).trim()) {
      const trimmed = String(schVal).trim();
      cleanedFilters.scheduleCode = trimmed;
      cleanedFilters.schedule_code = trimmed;
    }

    const ordVal = filters.orderCode || filters.order_code;
    if (ordVal && String(ordVal).trim()) {
      const trimmed = String(ordVal).trim();
      cleanedFilters.orderCode = trimmed;
      cleanedFilters.order_code = trimmed;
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

  const updateFilter = (key: keyof StoreShipmentFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer">
        <Filter className="h-3.5 w-3.5" /> Advanced Filter
        {activeCount > 0 && (
          <span
            className="inline-flex items-center justify-center text-[10px] h-4 min-w-4 px-1 rounded-full text-white font-bold leading-none"
            style={{ backgroundColor: primaryColor }}
          >
            {activeCount}
          </span>
        )}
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

          {(selectedField === 'date' || selectedField === 'shipmentDate') && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={filters.from ? filters.from.split(' ')[0] : (filters.startDate || (filters.dateFrom instanceof Date ? filters.dateFrom.toISOString().split('T')[0] : (filters.dateFrom || '')))}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilter('from', val);
                    updateFilter('startDate', val);
                    updateFilter('dateFrom', val);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={filters.to ? filters.to.split(' ')[0] : (filters.endDate || (filters.dateTo instanceof Date ? filters.dateTo.toISOString().split('T')[0] : (filters.dateTo || '')))}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateFilter('to', val);
                    updateFilter('endDate', val);
                    updateFilter('dateTo', val);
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
                  updateFilter('customer', !isNaN(num) && num > 0 ? num : (val || undefined));
                  updateFilter('customerId', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('customerName', !isNaN(num) && num > 0 ? undefined : (val || undefined));
                }}
                options={customerOptions}
                placeholder="Select Customer"
              />
            </div>
          )}

          {(selectedField === 'sales_person' || selectedField === 'salesPerson') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
              <CustomSearchSelect
                value={String(filters.salesPerson || filters.sales_person || '')}
                onChange={(val) => {
                  updateFilter('salesPerson', val);
                  updateFilter('sales_person', val);
                  updateFilter('salesPersonName', val);
                }}
                options={salesPersonOptions}
                placeholder="Select Sales Person"
              />
            </div>
          )}

          {(selectedField === 'code' || selectedField === 'shipmentCode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Shipment Code</label>
              <input
                type="text"
                placeholder="e.g. DES-001 or SHP-001"
                value={filters.code || filters.shipmentCode || filters.d_code || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('shipmentCode', e.target.value);
                  updateFilter('d_code', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {(selectedField === 'schedule_code' || selectedField === 'scheduleCode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Schedule Code</label>
              <input
                type="text"
                placeholder="e.g. SCH-001"
                value={filters.scheduleCode || filters.schedule_code || ''}
                onChange={(e) => {
                  updateFilter('scheduleCode', e.target.value);
                  updateFilter('schedule_code', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {(selectedField === 'order_code' || selectedField === 'orderCode') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Order Code</label>
              <input
                type="text"
                placeholder="e.g. ORD-001"
                value={filters.orderCode || filters.order_code || ''}
                onChange={(e) => {
                  updateFilter('orderCode', e.target.value);
                  updateFilter('order_code', e.target.value);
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

