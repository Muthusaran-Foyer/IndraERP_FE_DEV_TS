import React, { useState, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { ApprovalStatusFilterSelect } from '@/components/approvals/ApprovalStatusFilterSelect';

export interface SupplierOfferFilters {
  from?: string;
  to?: string;
  supplier?: number[];
  customer?: string;
  product?: string;
  destination?: string;
  status?: string;
  approvalstatus?: string;
  offer_code?: string;
  // Aliases for backwards compatibility
  startDate?: string;
  endDate?: string;
  supplierId?: any;
  customerId?: string;
  offerCode?: string;
  origin?: string;
  validUntil?: string;
  min_amount?: number | string;
  max_amount?: number | string;
}

interface SupplierOfferFilterPopoverProps {
  onApply: (filters: SupplierOfferFilters) => void;
  onReset: () => void;
  initialFilters?: SupplierOfferFilters;
  primaryColor: string;
}

export function SupplierOfferFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: SupplierOfferFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<SupplierOfferFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  // Fetch dropdown data
  const { data: suppData } = useQuery({
    queryKey: ['suppliersListFilters'],
    queryFn: () => dropdownService.getSuppliers(),
  });
  const suppliers = Array.isArray(suppData) ? suppData : suppData?.data || [];
  const supplierOptions = suppliers.map((c: any) => ({
    label: c.label || c.com_displayname || c.com_name || c.name || `Supplier #${c.id || c.value}`,
    value: String(c.value || c.id)
  }));

  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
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
    const opts = getOptions(custData, ['com_name', 'company_name', 'name', 'label', 'customer_name', 'username', 'display_name']);
    return [...opts];
  }, [custData]);

  const handleReset = () => {
    const empty: SupplierOfferFilters = {
      from: '',
      to: '',
      supplier: [],
      customer: '',
      product: '',
      destination: '',
      status: '',
      approvalstatus: '',
      offer_code: '',
      startDate: '',
      endDate: '',
      supplierId: [],
      customerId: '',
      offerCode: '',
      origin: '',
      validUntil: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    onApply(filters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof SupplierOfferFilters, value: any) => {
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
              options={[
                { label: 'Date Range (From - To)', value: 'date' },
                { label: 'Supplier', value: 'supplier' },
                { label: 'Customer', value: 'customer' },
                { label: 'Offer Code', value: 'offer_code' },
                { label: 'Approval Status', value: 'approvalstatus' },
              ]}
              placeholder="Select field"
            />
          </div>

          {(selectedField === 'date' || selectedField === 'offerDate') && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From Date</label>
                <input
                  type="date"
                  value={(filters.from || filters.startDate || '').split(' ')[0]}
                  onChange={(e) => {
                    updateFilter('from', e.target.value);
                    updateFilter('startDate', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To Date</label>
                <input
                  type="date"
                  value={(filters.to || filters.endDate || '').split(' ')[0]}
                  onChange={(e) => {
                    updateFilter('to', e.target.value);
                    updateFilter('endDate', e.target.value);
                  }}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}

          {selectedField === 'supplier' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Supplier</label>
              <CustomMultiSearchSelect
                value={(filters.supplier || []).map(String)}
                onChange={(vals: string[]) => {
                  const nums = vals.map(v => parseInt(v, 10)).filter(n => !isNaN(n));
                  setFilters(prev => ({ ...prev, supplier: nums, supplierId: vals }));
                }}
                options={supplierOptions.filter(o => o.value !== '')}
                placeholder="Select Suppliers"
              />
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</label>
              <CustomSearchSelect
                value={customerOptions.find(o => o.label === filters.customer || o.value === filters.customer)?.value || filters.customer || ''}
                onChange={(val) => {
                  const opt = customerOptions.find(o => o.value === val);
                  updateFilter('customer', opt ? opt.label : val);
                  updateFilter('customerId', val);
                }}
                options={customerOptions}
                placeholder="Select Customer"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Approval Status</label>
              <Select
                value={filters.approvalstatus || 'all'}
                onValueChange={(val) => updateFilter('approvalstatus', val === 'all' ? '' : val)}
              >
                <SelectTrigger className="h-9 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full text-slate-700 dark:text-slate-200">
                  <SelectValue placeholder="Select approval status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Approval Statuses</SelectItem>
                  <SelectItem value="Auto Approved">Auto Approved</SelectItem>
                  <SelectItem value="PENDING">PENDING</SelectItem>
                  <SelectItem value="APPROVED">APPROVED</SelectItem>
                  <SelectItem value="REJECTED">REJECTED</SelectItem>
                  <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedField === 'offer_code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Offer Code</label>
              <input
                type="text"
                placeholder="Enter offer code"
                value={filters.offer_code || filters.offerCode || ''}
                onChange={(e) => {
                  updateFilter('offer_code', e.target.value);
                  updateFilter('offerCode', e.target.value);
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
