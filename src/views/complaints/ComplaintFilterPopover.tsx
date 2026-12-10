import React, { useState, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { ComplaintFilters } from '@/types/complaint';

interface ComplaintFilterPopoverProps {
  onApply: (filters: ComplaintFilters) => void;
  onReset: () => void;
  initialFilters?: ComplaintFilters;
  primaryColor?: string;
}

export function ComplaintFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: ComplaintFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<ComplaintFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('complaint_type');

  // Fetch customer & supplier dropdowns ONLY when popover is open
  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers(),
    enabled: isOpen,
    staleTime: 1000 * 60 * 15,
  });

  const { data: suppData } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => dropdownService.getSuppliers(),
    enabled: isOpen,
    staleTime: 1000 * 60 * 15,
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
    return [{ label: 'All Customers', value: 'all' }, ...opts];
  }, [custData]);

  const supplierOptions = useMemo(() => {
    const opts = getOptions(suppData, ['com_displayname', 'name', 'com_name']);
    return [{ label: 'All Suppliers', value: 'all' }, ...opts];
  }, [suppData]);

  const updateFilter = (key: keyof ComplaintFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    const empty: ComplaintFilters = {
      searchQuery: filters.searchQuery || '',
      complaint_type: 'all',
      status: 'all',
      category: 'all',
      priority: 'all',
      customer: 'all',
      supplier: 'all',
      dateFrom: undefined,
      dateTo: undefined,
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    onApply(filters);
    setIsOpen(false);
  };

  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.complaint_type && filters.complaint_type !== 'all') count++;
    if (filters.status && filters.status !== 'all') count++;
    if (filters.category && filters.category !== 'all') count++;
    if (filters.priority && filters.priority !== 'all') count++;
    if (filters.customer && filters.customer !== 'all') count++;
    if (filters.supplier && filters.supplier !== 'all') count++;
    if (filters.dateFrom) count++;
    if (filters.dateTo) count++;
    return count;
  }, [filters]);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
        <Filter className="h-3.5 w-3.5 text-slate-500" />
        <span>ADVANCED FILTER</span>
        {activeCount > 0 && (
          <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400">
            {activeCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-88 p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
        <div className="flex items-center justify-between border-b pb-3 mb-3 border-slate-100 dark:border-slate-800">
          <span className="font-bold text-sm text-slate-800 dark:text-slate-200">ADVANCED FILTER</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            onClick={handleReset}
            title="Reset all filter values"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="space-y-3.5">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Field to Filter</label>
            <CustomSearchSelect
              value={selectedField}
              onChange={(val) => setSelectedField(val)}
              options={[
                { label: 'Complaint Type', value: 'complaint_type' },
                { label: 'Status', value: 'status' },
                { label: 'Category', value: 'category' },
                { label: 'Priority', value: 'priority' },
                { label: 'Customer', value: 'customer' },
                { label: 'Supplier', value: 'supplier' },
                { label: 'Date Range', value: 'dateRange' },
              ]}
              placeholder="Select Field"
            />
          </div>

          {selectedField === 'complaint_type' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Complaint Type</label>
              <CustomSearchSelect
                value={filters.complaint_type || 'all'}
                onChange={(val) => updateFilter('complaint_type', val)}
                options={[
                  { label: 'All Types (Trading, Store)', value: 'all' },
                  { label: 'Trading', value: 'Trading' },
                  { label: 'Store', value: 'Store' },
                ]}
                placeholder="Select Type"
              />
            </div>
          )}

          {selectedField === 'status' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</label>
              <CustomSearchSelect
                value={filters.status || 'all'}
                onChange={(val) => updateFilter('status', val)}
                options={[
                  { label: 'All Statuses', value: 'all' },
                  { label: 'Open', value: 'Open' },
                  { label: 'Under Investigation', value: 'Under Investigation' },
                  { label: 'Supplier Responded', value: 'Supplier Responded' },
                  { label: 'Settled', value: 'Settled' },
                  { label: 'Closed', value: 'Closed' },
                  { label: 'Rejected', value: 'Rejected' },
                ]}
                placeholder="Select Status"
              />
            </div>
          )}

          {selectedField === 'category' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Category</label>
              <CustomSearchSelect
                value={filters.category || 'all'}
                onChange={(val) => updateFilter('category', val)}
                options={[
                  { label: 'All Categories', value: 'all' },
                  { label: 'Quality', value: 'Quality' },
                  { label: 'Packing', value: 'Packing' },
                  { label: 'Logistics', value: 'Logistics' },
                  { label: 'Documentation', value: 'Documentation' },
                  { label: 'Shortage', value: 'Shortage' },
                  { label: 'Others', value: 'Others' },
                ]}
                placeholder="Select Category"
              />
            </div>
          )}

          {selectedField === 'priority' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Priority</label>
              <CustomSearchSelect
                value={filters.priority || 'all'}
                onChange={(val) => updateFilter('priority', val)}
                options={[
                  { label: 'All Priorities', value: 'all' },
                  { label: 'Critical', value: 'Critical' },
                  { label: 'High', value: 'High' },
                  { label: 'Medium', value: 'Medium' },
                  { label: 'Low', value: 'Low' },
                ]}
                placeholder="Select Priority"
              />
            </div>
          )}

          {selectedField === 'customer' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</label>
              <CustomSearchSelect
                value={filters.customer || 'all'}
                onChange={(val) => updateFilter('customer', val)}
                options={customerOptions}
                placeholder="Select Customer"
              />
            </div>
          )}

          {selectedField === 'supplier' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Supplier</label>
              <CustomSearchSelect
                value={filters.supplier || 'all'}
                onChange={(val) => updateFilter('supplier', val)}
                options={supplierOptions}
                placeholder="Select Supplier"
              />
            </div>
          )}

          {selectedField === 'dateRange' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Start Date</label>
                <input
                  type="date"
                  value={filters.dateFrom ? filters.dateFrom.toISOString().split('T')[0] : ''}
                  onChange={(e) => updateFilter('dateFrom', e.target.value ? new Date(e.target.value) : undefined)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">End Date</label>
                <input
                  type="date"
                  value={filters.dateTo ? filters.dateTo.toISOString().split('T')[0] : ''}
                  onChange={(e) => updateFilter('dateTo', e.target.value ? new Date(e.target.value) : undefined)}
                  className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
          >
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleApply}
            className="text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white"
          >
            Apply Filters
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
