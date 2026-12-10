import React, { useState, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { ApprovalStatusFilterSelect } from '@/components/approvals/ApprovalStatusFilterSelect';

export interface StorePaymentFilters {
  from?: string;
  to?: string;
  customer_id?: string;
  min_amount?: string;
  max_amount?: string;
  status?: string;
  approvalstatus?: string;
  code?: string;
}

interface StorePaymentFilterPopoverProps {
  onApply: (filters: StorePaymentFilters) => void;
  onReset: () => void;
  initialFilters?: StorePaymentFilters;
  primaryColor?: string;
}

export function StorePaymentFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor = '#e11d48',
}: StorePaymentFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<StorePaymentFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('dateRange');

  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customerOptions = useMemo(() => {
    const raw = custData?.data !== undefined ? custData.data : custData;
    const list = Array.isArray(raw)
      ? raw
      : (Array.isArray(raw?.results)
        ? raw.results
        : (Array.isArray(custData?.results) ? custData.results : []));

    const seenValues = new Set<string>();
    const options: { label: string; value: string }[] = [];

    list.forEach((c: any, idx: number) => {
      const val = c.id !== undefined && c.id !== null
        ? c.id
        : (c.value !== undefined && c.value !== null
          ? c.value
          : (c.c_id !== undefined ? c.c_id : idx));
      const strVal = String(val);
      if (seenValues.has(strVal)) return;
      seenValues.add(strVal);

      const label = c.com_displayname || c.com_name || c.c_name || c.customer_name || c.display_name || c.company_name || c.c_company_name || c.name || c.label || `Customer #${val}`;
      options.push({
        label: String(label),
        value: strVal
      });
    });

    return options;
  }, [custData]);

  const handleReset = () => {
    const empty: StorePaymentFilters = {
      from: '',
      to: '',
      customer_id: '',
      min_amount: '',
      max_amount: '',
      status: '',
      approvalstatus: '',
      code: ''
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    onApply(filters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof StorePaymentFilters, value: string | null) => {
    setFilters(prev => ({ ...prev, [key]: value || '' }));
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="flex items-center gap-1.5 h-9 px-3 text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer">
        <Filter className="w-3.5 h-3.5 text-slate-500" />
        <span>ADVANCED FILTER</span>
      </PopoverTrigger>
      <PopoverContent className="w-[420px] p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl rounded-xl" align="end">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500" />
              Filter Store Payments
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-7 px-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Reset All
            </Button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Filter Field
              </label>
              <Select value={selectedField} onValueChange={(val) => setSelectedField(val || 'dateRange')}>
                <SelectTrigger className="w-full h-8 text-xs bg-slate-50 dark:bg-slate-800/50">
                  <SelectValue placeholder="Select field to filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dateRange">Payment Date Range</SelectItem>
                  <SelectItem value="customer">Customer</SelectItem>
                  <SelectItem value="amount">Amount Range</SelectItem>
                  <SelectItem value="code">Payment Code / Invoice</SelectItem>
                  <SelectItem value="approvalstatus">Approval Status</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {selectedField === 'dateRange' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">From Date</label>
                  <input
                    type="date"
                    value={filters.from || ''}
                    onChange={(e) => updateFilter('from', e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">To Date</label>
                  <input
                    type="date"
                    value={filters.to || ''}
                    onChange={(e) => updateFilter('to', e.target.value)}
                    className="w-full h-8 px-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </div>
              </div>
            )}

            {selectedField === 'customer' && (
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Customer</label>
                <CustomSearchSelect
                  options={customerOptions}
                  value={filters.customer_id || ''}
                  onChange={(val) => updateFilter('customer_id', val)}
                  placeholder="Select Customer..."
                  className="w-full h-8 text-xs"
                />
              </div>
            )}

            {selectedField === 'amount' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">Min Amount</label>
                  <input
                    type="number"
                    placeholder="e.g. 5000"
                    value={filters.min_amount || ''}
                    onChange={(e) => updateFilter('min_amount', e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">Max Amount</label>
                  <input
                    type="number"
                    placeholder="e.g. 100000"
                    value={filters.max_amount || ''}
                    onChange={(e) => updateFilter('max_amount', e.target.value)}
                    className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </div>
              </div>
            )}

            {selectedField === 'code' && (
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Code / Invoice Code</label>
                <input
                  type="text"
                  placeholder="e.g. SIP-20260828-0089"
                  value={filters.code || ''}
                  onChange={(e) => updateFilter('code', e.target.value)}
                  className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
                />
              </div>
            )}


            {selectedField === 'approvalstatus' && (
              <div>
                <label className="text-[11px] text-slate-500 block mb-1">Approval Status</label>
                <ApprovalStatusFilterSelect
                  label=""
                  value={filters.approvalstatus || 'all'}
                  onChange={(val) => updateFilter('approvalstatus', val || '')}
                  triggerClassName="w-full h-8 text-xs bg-slate-50 dark:bg-slate-800/50"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsOpen(false)}
              className="h-8 text-xs px-3"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleApply}
              style={{ backgroundColor: primaryColor }}
              className="h-8 text-xs px-4 text-white hover:opacity-90"
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
