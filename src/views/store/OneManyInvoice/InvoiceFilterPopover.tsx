import React, { useState, useMemo, useEffect } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';

export interface StoreInvoiceFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  customerId?: number | string;
  customerName?: string;
  supplier?: number | string;
  supplierId?: number | string;
  shipment?: string;
  shipmentId?: string;
  despatch?: string;
  container_no?: string;
  containerNo?: string;
  code?: string;
  invoiceCode?: string;
  paymentCode?: string;
  salesPerson?: string | number;
  sales_person?: string | number;
  salesPersonName?: string;
  approvalstatus?: string;
  status?: string;
  paginate?: boolean;

  // Compatibility aliases
  startDate?: string;
  endDate?: string;
  dateFrom?: any;
  dateTo?: any;
}

interface StoreInvoiceFilterPopoverProps {
  onApply: (filters: StoreInvoiceFilters) => void;
  onReset: () => void;
  initialFilters?: StoreInvoiceFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Sales Person', value: 'sales_person' },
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
}: StoreInvoiceFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<StoreInvoiceFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Fetch customer list
  const { data: custData } = useQuery({
    queryKey: ['storeCustomersListInvoiceFilter'],
    queryFn: () => dropdownService.getCustomers()
  });

  // Fetch supplier list
  const { data: suppData } = useQuery({
    queryKey: ['storeSuppliersListInvoiceFilter'],
    queryFn: () => dropdownService.getSuppliers()
  });

  // Fetch sales person / user list
  const { data: usersData } = useQuery({
    queryKey: ['storeUsersListInvoiceFilter'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/agencyapp/dropdown/users/');
        return res?.data || res || [];
      } catch {
        return dropdownService.getSalesPersons();
      }
    }
  });

  // Fetch despatch / shipment list
  const { data: despData } = useQuery({
    queryKey: ['storeDespatchListInvoiceFilter'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/storeapp/tbldespatchheaderstore/additional/');
        return res?.data || res || [];
      } catch {
        return [];
      }
    }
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

  const shipmentOptions = useMemo(() => {
    const raw: any = despData;
    const list = Array.isArray(raw?.data)
      ? raw.data
      : (raw?.data?.results || raw?.results || (Array.isArray(raw) ? raw : []));
    const arr = Array.isArray(list) ? list : [];
    const opts = arr.map((item: any, index: number) => {
      const code = item.d_code || item.s_code || item.code || item.shipmentCode || item.name || String(item.id || index);
      return {
        label: String(code),
        value: String(code),
      };
    });
    return [{ label: 'All Shipments / Despatches', value: '' }, ...opts];
  }, [despData]);

  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.from || filters.to || filters.startDate || filters.endDate || filters.dateFrom || filters.dateTo) count++;
    if (filters.customer || filters.customerId || filters.customerName) count++;
    if (filters.salesPerson || filters.sales_person) count++;
    if (filters.supplier || filters.supplierId) count++;
    if (filters.shipment || filters.shipmentId || filters.despatch) count++;
    if (filters.container_no || filters.containerNo) count++;
    if (filters.code || filters.invoiceCode || filters.paymentCode) count++;
    if (filters.approvalstatus && filters.approvalstatus !== 'all') count++;
    return count;
  }, [filters]);

  const handleReset = () => {
    const empty: StoreInvoiceFilters = {
      from: '',
      to: '',
      customer: undefined,
      customerId: undefined,
      customerName: undefined,
      supplier: undefined,
      supplierId: undefined,
      salesPerson: '',
      sales_person: '',
      salesPersonName: '',
      shipment: '',
      shipmentId: '',
      despatch: '',
      container_no: '',
      containerNo: '',
      code: '',
      invoiceCode: '',
      paymentCode: '',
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
    const cleanedFilters: StoreInvoiceFilters = { paginate: true };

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

    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal !== undefined && supVal !== null && supVal !== '') {
      const num = Array.isArray(supVal) ? Number(supVal[0]) : Number(supVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.supplier = num;
        cleanedFilters.supplierId = num;
      }
    }

    const spVal = filters.salesPerson || filters.sales_person;
    if (spVal !== undefined && spVal !== null && String(spVal).trim() !== '') {
      cleanedFilters.salesPerson = spVal;
      cleanedFilters.sales_person = spVal;
      cleanedFilters.salesPersonName = String(spVal);
    }

    const shipmentVal = filters.shipment || filters.shipmentId || filters.despatch;
    if (shipmentVal && String(shipmentVal).trim()) {
      const trimmed = String(shipmentVal).trim();
      cleanedFilters.shipment = trimmed;
      cleanedFilters.shipmentId = trimmed;
      cleanedFilters.despatch = trimmed;
    }

    const containerVal = filters.container_no || filters.containerNo;
    if (containerVal && String(containerVal).trim()) {
      const trimmed = String(containerVal).trim();
      cleanedFilters.container_no = trimmed;
      cleanedFilters.containerNo = trimmed;
    }

    const codeVal = filters.code !== undefined ? filters.code : (filters.invoiceCode || filters.paymentCode);
    if (codeVal !== undefined && codeVal !== null && String(codeVal).trim() !== '') {
      const trimmed = String(codeVal).trim();
      cleanedFilters.code = trimmed;
      cleanedFilters.invoiceCode = trimmed;
      cleanedFilters.paymentCode = trimmed;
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

  const updateFilter = (key: keyof StoreInvoiceFilters, value: any) => {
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

          {(selectedField === 'date' || selectedField === 'invoiceDate') && (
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

          {(selectedField === 'shipment' || selectedField === 'shipmentId' || selectedField === 'despatch') && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Shipment / Despatch</label>
              <div className="space-y-1.5">
                <CustomSearchSelect
                  value={filters.shipment || filters.shipmentId || filters.despatch || ''}
                  onChange={(val) => {
                    updateFilter('shipment', val);
                    updateFilter('shipmentId', val);
                    updateFilter('despatch', val);
                  }}
                  options={shipmentOptions}
                  allowCustom={true}
                  placeholder="Select or type Shipment / Despatch"
                />
                <input
                  type="text"
                  placeholder="Or type shipment / despatch code"
                  value={filters.shipment || filters.shipmentId || filters.despatch || ''}
                  onChange={(e) => {
                    updateFilter('shipment', e.target.value);
                    updateFilter('shipmentId', e.target.value);
                    updateFilter('despatch', e.target.value);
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
                value={filters.code || filters.invoiceCode || filters.paymentCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('invoiceCode', e.target.value);
                  updateFilter('paymentCode', e.target.value);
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

