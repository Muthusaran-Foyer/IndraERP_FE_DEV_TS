import React, { useState, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';

export interface ShipmentDetailsFilters {
  from?: string;
  to?: string;
  customer?: number | string;
  supplier?: number | string;
  sales_person?: number | string;
  product?: number | string;
  order_code?: string;
  code?: string;
  approvalstatus?: string;
  page?: number;
  paginate?: boolean;

  // Compatibility aliases
  startDate?: string;
  endDate?: string;
  customerId?: any;
  supplierId?: any;
  salesPersonId?: any;
  productId?: any;
  orderCode?: string;
  status?: string;
}

interface ShipmentDetailsFilterPopoverProps {
  onApply: (filters: ShipmentDetailsFilters) => void;
  onReset: () => void;
  initialFilters?: ShipmentDetailsFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Customer', value: 'customer' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Sales Person', value: 'sales_person' },
  { label: 'Product', value: 'product' },
  { label: 'Order Code', value: 'order_code' },
  { label: 'Shipment Code', value: 'code' },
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

export function ShipmentDetailsFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: ShipmentDetailsFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<ShipmentDetailsFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  // Fetch dropdown data
  const { data: custData } = useQuery({
    queryKey: ['customersListShipmentFilter'],
    queryFn: () => dropdownService.getCustomers(),
  });

  const { data: suppData } = useQuery({
    queryKey: ['suppliersListShipmentFilter'],
    queryFn: () => dropdownService.getSuppliers(),
  });

  const { data: spData } = useQuery({
    queryKey: ['salesPersonsListShipmentFilter'],
    queryFn: () => dropdownService.getSalesPersons(),
  });

  const { data: prodData } = useQuery({
    queryKey: ['productsListShipmentFilter'],
    queryFn: () => dropdownService.getProducts(),
  });

  const { data: ordsData } = useQuery({
    queryKey: ['tradingCustomerOrdersListForShipmentFilter'],
    queryFn: () => tradingOrderService.getOrders(1, { limit: 1000 }),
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
    return getOptions(custData, ['com_displayname', 'name', 'com_name']);
  }, [custData]);

  const supplierOptions = useMemo(() => {
    return getOptions(suppData, ['com_displayname', 'name', 'com_name']);
  }, [suppData]);

  const salesPersonOptions = useMemo(() => {
    return getOptions(spData, ['username', 'first_name', 'name', 'display_name']);
  }, [spData]);

  const productOptions = useMemo(() => {
    return getOptions(prodData, ['p_name', 'name', 'p_code', 'code']);
  }, [prodData]);

  const orderOptions = useMemo(() => {
    const list = ordsData?.results || ordsData?.data?.results || (Array.isArray(ordsData) ? ordsData : (Array.isArray(ordsData?.data) ? ordsData.data : []));
    return list.map((item: any) => {
      const code = item.so_code || item.order_no || item.code || `ORD-${item.id}`;
      return {
        label: code,
        value: code
      };
    });
  }, [ordsData]);

  const handleReset = () => {
    const empty: ShipmentDetailsFilters = {
      from: '',
      to: '',
      customer: undefined,
      supplier: undefined,
      sales_person: undefined,
      product: undefined,
      order_code: '',
      code: '',
      approvalstatus: '',
      startDate: '',
      endDate: '',
      customerId: undefined,
      supplierId: undefined,
      salesPersonId: undefined,
      productId: undefined,
      orderCode: '',
      status: '',
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: ShipmentDetailsFilters = {};

    if (filters.from && filters.from.trim()) {
      const trimmed = filters.from.trim().split('T')[0].split(' ')[0];
      cleanedFilters.from = trimmed;
      cleanedFilters.startDate = trimmed;
    }
    if (filters.to && filters.to.trim()) {
      const trimmed = filters.to.trim().split('T')[0].split(' ')[0];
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

    const spVal = filters.sales_person !== undefined ? filters.sales_person : filters.salesPersonId;
    if (spVal !== undefined && spVal !== null && spVal !== '') {
      const num = Array.isArray(spVal) ? Number(spVal[0]) : Number(spVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.sales_person = num;
        cleanedFilters.salesPersonId = num;
      }
    }

    const prodVal = filters.product !== undefined ? filters.product : filters.productId;
    if (prodVal !== undefined && prodVal !== null && prodVal !== '') {
      const num = Array.isArray(prodVal) ? Number(prodVal[0]) : Number(prodVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.product = num;
        cleanedFilters.productId = num;
      }
    }

    const ordCodeVal = filters.order_code || filters.orderCode;
    if (ordCodeVal && String(ordCodeVal).trim()) {
      cleanedFilters.order_code = String(ordCodeVal).trim();
      cleanedFilters.orderCode = String(ordCodeVal).trim();
    }

    const codeVal = filters.code;
    if (codeVal && String(codeVal).trim()) {
      cleanedFilters.code = String(codeVal).trim();
    }

    const statusVal = filters.approvalstatus || filters.status;
    if (statusVal && String(statusVal).trim()) {
      cleanedFilters.approvalstatus = String(statusVal).trim();
      cleanedFilters.status = String(statusVal).trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof ShipmentDetailsFilters, value: any) => {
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
                value={filters.customer !== undefined && filters.customer !== null ? String(filters.customer) : (filters.customerId ? String(filters.customerId) : '')}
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

          {selectedField === 'sales_person' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
              <CustomSearchSelect
                value={filters.sales_person !== undefined && filters.sales_person !== null ? String(filters.sales_person) : (filters.salesPersonId ? String(filters.salesPersonId) : '')}
                onChange={(val) => {
                  const num = Number(val);
                  updateFilter('sales_person', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('salesPersonId', !isNaN(num) && num > 0 ? num : undefined);
                }}
                options={salesPersonOptions}
                placeholder="Select Sales Person"
              />
            </div>
          )}

          {selectedField === 'product' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Product</label>
              <CustomSearchSelect
                value={filters.product !== undefined && filters.product !== null ? String(filters.product) : (filters.productId ? String(filters.productId) : '')}
                onChange={(val) => {
                  const num = Number(val);
                  updateFilter('product', !isNaN(num) && num > 0 ? num : undefined);
                  updateFilter('productId', !isNaN(num) && num > 0 ? num : undefined);
                }}
                options={productOptions}
                placeholder="Select Product"
              />
            </div>
          )}

          {selectedField === 'order_code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Order Code</label>
              <div className="space-y-1.5">
                <CustomSearchSelect
                  value={filters.order_code || filters.orderCode || ''}
                  onChange={(val) => {
                    updateFilter('order_code', val);
                    updateFilter('orderCode', val);
                  }}
                  options={orderOptions}
                  placeholder="Select Order Code"
                />
                <input
                  type="text"
                  placeholder="Or type order code (e.g. SO2021001)"
                  value={filters.order_code || filters.orderCode || ''}
                  onChange={(e) => {
                    updateFilter('order_code', e.target.value);
                    updateFilter('orderCode', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Shipment Code</label>
              <input
                type="text"
                placeholder="shipment code "
                value={filters.code || ''}
                onChange={(e) => updateFilter('code', e.target.value)}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
              <CustomSearchSelect
                value={filters.approvalstatus || filters.status || ''}
                onChange={(val) => {
                  updateFilter('approvalstatus', val);
                  updateFilter('status', val);
                }}
                options={APPROVAL_STATUS_OPTIONS}
                placeholder="Select Status"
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
