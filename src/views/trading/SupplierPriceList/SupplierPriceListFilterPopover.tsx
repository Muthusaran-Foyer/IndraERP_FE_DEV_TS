import React, { useState, useEffect, useMemo } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { ApprovalStatusFilterSelect } from '@/components/approvals/ApprovalStatusFilterSelect';

export interface SupplierPriceListFilters {
  from?: string;
  to?: string;
  supplier?: number | string;
  status?: string;
  code?: string;
  page?: number;
  paginate?: boolean;

  // Compatibility aliases
  supplierId?: string | number;
  startDate?: string;
  endDate?: string;
  priceListCode?: string;
  salesPersonId?: string;
  minAmount?: string;
  maxAmount?: string;
  approvalstatus?: string;
}

interface SupplierPriceListFilterPopoverProps {
  onApply: (filters: SupplierPriceListFilters) => void;
  onReset: () => void;
  initialFilters?: SupplierPriceListFilters;
  primaryColor: string;
}

const FIELD_OPTIONS = [
  { label: 'Date', value: 'date' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Status', value: 'status' },
  { label: 'Price List Code', value: 'code' },
];

export function SupplierPriceListFilterPopover({
  onApply,
  onReset,
  initialFilters = {},
  primaryColor,
}: SupplierPriceListFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState<SupplierPriceListFilters>(initialFilters);
  const [selectedField, setSelectedField] = useState('date');

  useEffect(() => {
    setFilters(initialFilters);
  }, [initialFilters]);

  // Fetch suppliers dropdown data
  const { data: suppData } = useQuery({
    queryKey: ['suppliersListFilters'],
    queryFn: () => dropdownService.getSuppliers(),
  });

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

  const supplierOptions = useMemo(() => {
    return getOptions(suppData, ['com_displayname', 'name', 'com_name']);
  }, [suppData]);

  const handleReset = () => {
    const empty: SupplierPriceListFilters = {
      from: '',
      to: '',
      supplier: undefined,
      status: '',
      code: '',
      startDate: '',
      endDate: '',
      supplierId: undefined,
      priceListCode: '',
    };
    setFilters(empty);
    onReset();
  };

  const handleApply = () => {
    const cleanedFilters: SupplierPriceListFilters = {};

    if (filters.from && filters.from.trim()) {
      const raw = filters.from.trim();
      const val = raw.includes(':') ? raw : `${raw} 00:00:00`;
      cleanedFilters.from = val;
      cleanedFilters.startDate = raw.split(' ')[0];
    }
    if (filters.to && filters.to.trim()) {
      const raw = filters.to.trim();
      const val = raw.includes(':') ? raw : `${raw} 23:59:59`;
      cleanedFilters.to = val;
      cleanedFilters.endDate = raw.split(' ')[0];
    }
    const supVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
    if (supVal !== undefined && supVal !== null && supVal !== '') {
      const num = Number(supVal);
      if (!isNaN(num) && num > 0) {
        cleanedFilters.supplier = num;
        cleanedFilters.supplierId = num;
      }
    }
    if (filters.status && filters.status.trim()) {
      cleanedFilters.status = filters.status.trim();
    }
    const codeVal = filters.code || filters.priceListCode;
    if (codeVal && codeVal.trim()) {
      cleanedFilters.code = codeVal.trim();
      cleanedFilters.priceListCode = codeVal.trim();
    }

    onApply(cleanedFilters);
    setIsOpen(false);
  };

  const updateFilter = (key: keyof SupplierPriceListFilters, value: any) => {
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
                value={filters.supplier !== undefined && filters.supplier !== null ? String(filters.supplier) : (filters.supplierId ? String(filters.supplierId) : '')}
                onChange={(val) => {
                  const num = parseInt(val, 10);
                  updateFilter('supplier', !isNaN(num) ? num : undefined);
                  updateFilter('supplierId', !isNaN(num) ? num : undefined);
                }}
                options={supplierOptions.filter(o => o.value !== '')}
                placeholder="Select supplier..."
              />
            </div>
          )}

          {selectedField === 'status' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">Status</label>
              <CustomSearchSelect
                value={filters.status || ''}
                onChange={(val) => updateFilter('status', val || undefined)}
                options={[
                  { label: 'Active', value: 'Active' },
                  { label: 'Inactive', value: 'Inactive' },
                ]}
                placeholder="Select status..."
              />
            </div>
          )}

          {selectedField === 'code' && (
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Price List Code</label>
              <input
                type="text"
                placeholder="Enter code "
                value={filters.code || filters.priceListCode || ''}
                onChange={(e) => {
                  updateFilter('code', e.target.value);
                  updateFilter('priceListCode', e.target.value);
                }}
                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
          )}

          {selectedField === 'approvalstatus' && (
            <ApprovalStatusFilterSelect
              value={filters.approvalstatus}
              onChange={(val) => setFilters((prev) => ({ ...prev, approvalstatus: val || undefined }))}
            />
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
