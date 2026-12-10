import React, { useState, useEffect, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';

export interface StoreOrderFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  supplier?: number | string;
  quotation?: number | string;
  sales_person?: number | string;
  approvalstatus?: string;
  code?: string;
  page?: number;
  paginate?: boolean;

  // Aliases for compatibility with store API & store order store
  startDate?: string;
  endDate?: string;
  dateFrom?: any;
  dateTo?: any;
  from_date?: string;
  to_date?: string;
  customerId?: number | string;
  customer_id?: number | string;
  supplierId?: number | string;
  supplier_id?: number | string;
  quotationId?: number | string;
  quotation_id?: number | string;
  salesPersonId?: number | string;
  sales_person_id?: number | string;
  salesPerson?: number | string;
  orderNo?: string;
  soCode?: string;
  so_code?: string;
  status?: string;
  searchQuery?: string;
  search?: string;
}

interface StoreOrderFilterPopoverProps {
  onApply: (filters: StoreOrderFilters) => void;
  onReset: () => void;
  initialFilters?: StoreOrderFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Quotation', value: 'quotation' },
  { label: 'Sales Person', value: 'sales_person' },
  { label: 'Approval Status', value: 'approvalstatus' },
  { label: 'Customer Order Code', value: 'code' },
];

const APPROVAL_STATUS_OPTIONS = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Auto Approved', value: 'Auto Approved' },
  { label: 'Rejected', value: 'REJECTED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function StoreOrderFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: StoreOrderFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<StoreOrderFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data) ? data.data : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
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

  // Customer dropdown
  const { data: custData } = useQuery({
    queryKey: ['storeOrderFilterCustomers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customerOptions = useMemo(() => {
    return getOptions(custData, ['com_displayname', 'name', 'com_name']);
  }, [custData]);

  // Supplier dropdown
  const { data: supData } = useQuery({
    queryKey: ['storeOrderFilterSuppliers'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const supplierOptions = useMemo(() => {
    return getOptions(supData, ['com_displayname', 'name', 'com_name']);
  }, [supData]);

  // Quotation dropdown
  const { data: qData } = useQuery({
    queryKey: ['storeQuotationsListForOrderFilter'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/storeapp/tblquotationheaderstore/list/');
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        if (Array.isArray(list) && list.length > 0) {
          return list.map((item: any) => ({
            label: item.q_code || item.quotation_no || item.offer_code || item.code || `QT-${item.id}`,
            value: String(item.id)
          }));
        }
      } catch {
        // fallback
      }
      try {
        const res: any = await apiClient.get('/api/storeapp/tblquotationheaderstore/additional/', { params: { paginate: false } });
        const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
        if (Array.isArray(list) && list.length > 0) {
          return list.map((item: any) => ({
            label: item.q_code || item.quotation_no || item.offer_code || item.code || `QT-${item.id}`,
            value: String(item.id)
          }));
        }
      } catch {
        // fallback
      }
      try {
        const res: any = await apiClient.get('/api/tradingapp/tblquotationheadertrading/list/');
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        return list.map((item: any) => ({
          label: item.q_code || item.quotation_no || item.offer_code || item.code || `QT-${item.id}`,
          value: String(item.id)
        }));
      } catch (err) {
        console.error('Failed to fetch quotations list for store order filter', err);
        return [];
      }
    }
  });

  const quotationOptions = useMemo(() => {
    return Array.isArray(qData) ? qData : [];
  }, [qData]);

  // Sales Person dropdown
  const { data: spData } = useQuery({
    queryKey: ['storeOrderFilterSalesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const salesPersonOptions = useMemo(() => {
    return getOptions(spData, ['display_name', 'username', 'name', 'first_name', 'full_name', 'contact_person_name']);
  }, [spData]);

  const handleReset = () => {
    const empty: StoreOrderFilters = {
      from: '',
      to: '',
      customer: undefined,
      supplier: undefined,
      quotation: undefined,
      sales_person: undefined,
      approvalstatus: '',
      code: '',
      startDate: '',
      endDate: '',
      customerId: undefined,
      customer_id: undefined,
      supplierId: undefined,
      supplier_id: undefined,
      quotationId: undefined,
      quotation_id: undefined,
      salesPersonId: undefined,
      sales_person_id: undefined,
      salesPerson: undefined,
      orderNo: '',
      soCode: '',
      so_code: '',
      status: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: StoreOrderFilters = {};
    if (filters.from && filters.from.trim()) {
      cleanedFilters.from = filters.from.trim();
      cleanedFilters.startDate = filters.from.trim();
      cleanedFilters.from_date = filters.from.trim();
    }
    if (filters.to && filters.to.trim()) {
      cleanedFilters.to = filters.to.trim();
      cleanedFilters.endDate = filters.to.trim();
      cleanedFilters.to_date = filters.to.trim();
    }
    if (filters.customer !== undefined && filters.customer !== '' && filters.customer !== null) {
      const num = Number(filters.customer);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.customer = num;
        cleanedFilters.customerId = num;
        cleanedFilters.customer_id = num;
      }
    }
    if (filters.supplier !== undefined && filters.supplier !== '' && filters.supplier !== null) {
      const num = Number(filters.supplier);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.supplier = num;
        cleanedFilters.supplierId = num;
        cleanedFilters.supplier_id = num;
      }
    }
    if (filters.quotation !== undefined && filters.quotation !== '' && filters.quotation !== null) {
      const num = Number(filters.quotation);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.quotation = num;
        cleanedFilters.quotationId = num;
        cleanedFilters.quotation_id = num;
      }
    }
    if (filters.sales_person !== undefined && filters.sales_person !== '' && filters.sales_person !== null) {
      const num = Number(filters.sales_person);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.sales_person = num;
        cleanedFilters.salesPersonId = num;
        cleanedFilters.sales_person_id = num;
      }
    }
    if (filters.approvalstatus && filters.approvalstatus.trim()) {
      cleanedFilters.approvalstatus = filters.approvalstatus.trim();
      cleanedFilters.status = filters.approvalstatus.trim();
    }
    if (filters.code && filters.code.trim()) {
      cleanedFilters.code = filters.code.trim();
      cleanedFilters.orderNo = filters.code.trim();
      cleanedFilters.soCode = filters.code.trim();
      cleanedFilters.so_code = filters.code.trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof StoreOrderFilters, value: any) => {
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

          {selectedField === 'date' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={filters.from || filters.startDate || ''}
                  onChange={(e) => {
                    updateFilter('from', e.target.value);
                    updateFilter('startDate', e.target.value);
                    updateFilter('from_date', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={filters.to || filters.endDate || ''}
                  onChange={(e) => {
                    updateFilter('to', e.target.value);
                    updateFilter('endDate', e.target.value);
                    updateFilter('to_date', e.target.value);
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
                value={filters.customer !== undefined && filters.customer !== null ? String(filters.customer) : ''}
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('customer', !isNaN(num) ? num : undefined);
                  updateFilter('customerId', !isNaN(num) ? num : undefined);
                  updateFilter('customer_id', !isNaN(num) ? num : undefined);
                }}
                options={customerOptions.filter(o => o.value !== '')}
                placeholder="Select Customer"
              />
            </div>
          )}

          {selectedField === 'supplier' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Supplier</label>
              <CustomSearchSelect
                value={filters.supplier !== undefined && filters.supplier !== null ? String(filters.supplier) : ''}
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('supplier', !isNaN(num) ? num : undefined);
                  updateFilter('supplierId', !isNaN(num) ? num : undefined);
                  updateFilter('supplier_id', !isNaN(num) ? num : undefined);
                }}
                options={supplierOptions.filter(o => o.value !== '')}
                placeholder="Select Supplier"
              />
            </div>
          )}

          {selectedField === 'quotation' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Quotation</label>
              <CustomSearchSelect
                value={filters.quotation !== undefined && filters.quotation !== null ? String(filters.quotation) : ''}
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('quotation', !isNaN(num) ? num : undefined);
                  updateFilter('quotationId', !isNaN(num) ? num : undefined);
                  updateFilter('quotation_id', !isNaN(num) ? num : undefined);
                }}
                options={quotationOptions.filter(o => o.value !== '')}
                placeholder="Select Quotation"
              />
            </div>
          )}

          {selectedField === 'sales_person' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
              <CustomSearchSelect
                value={filters.sales_person !== undefined && filters.sales_person !== null ? String(filters.sales_person) : ''}
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('sales_person', !isNaN(num) ? num : undefined);
                  updateFilter('salesPersonId', !isNaN(num) ? num : undefined);
                  updateFilter('sales_person_id', !isNaN(num) ? num : undefined);
                }}
                options={salesPersonOptions.filter(o => o.value !== '')}
                placeholder="Select Sales Person"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
              <CustomSearchSelect
                value={filters.approvalstatus || ''}
                onChange={(val) => {
                  updateFilter('approvalstatus', val || undefined);
                  updateFilter('status', val || undefined);
                }}
                options={APPROVAL_STATUS_OPTIONS}
                placeholder="Select Approval Status"
              />
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer Order Code</label>
              <input
                type="text"
                placeholder="Enter order code "
                value={filters.code || filters.orderNo || filters.soCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('orderNo', e.target.value);
                  updateFilter('soCode', e.target.value);
                  updateFilter('so_code', e.target.value);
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

