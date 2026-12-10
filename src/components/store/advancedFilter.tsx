import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Filter, RefreshCw, X, Calendar, Check, Search, Hash, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ColumnConfig } from '@/components/ui/ReusableTable';
import { cn } from '@/lib/utils';
import { APPROVAL_STATUS_FILTER_OPTIONS } from '@/utils/approvalStatusUtils';

export interface FilterHeaderOption {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'number' | 'status' | 'select';
  options?: { label: string; value: string }[] | string[];
}

export type TableHeaderProp =
  | string
  | ColumnConfig<any>
  | FilterHeaderOption;

export interface FilterResult {
  selectedField: string;
  fieldLabel: string;
  fieldType: 'text' | 'date' | 'number' | 'status' | 'select';
  searchValue: string;
  selectedValues?: string[];
  dateFrom: string;
  dateTo: string;
  minAmount: string;
  maxAmount: string;
  minQty?: number;
  maxQty?: number;
  status: string;
  approvalStatus?: string;
  activeFilterCount: number;
  filters: Record<string, any>;
}

export interface AdvancedFilterProps {
  headers: TableHeaderProp[];
  onApply?: (result: FilterResult) => void;
  onReset?: () => void;
  initialFilters?: Partial<FilterResult>;
  statusOptions?: { label: string; value: string }[] | string[];
  includeApprovalStatus?: boolean;
  primaryColor?: string;
  variant?: 'popover' | 'inline';
  className?: string;
}

const DEFAULT_STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  ...APPROVAL_STATUS_FILTER_OPTIONS.map((o) => ({ label: o.label, value: o.value })),
];

/**
 * Normalizes table header props into uniform FilterHeaderOption objects.
 */
function normalizeHeaders(headers: TableHeaderProp[]): FilterHeaderOption[] {
  if (!Array.isArray(headers)) return [];

  return headers
    .map((item, index) => {
      if (typeof item === 'string') {
        const cleanLabel = item.trim();
        const key = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '_');
        return {
          key: key || `col_${index}`,
          label: cleanLabel,
          type: detectFieldType(key, cleanLabel),
        };
      }

      if (typeof item === 'object' && item !== null) {
        const key = item.key || (item as any).sort || `col_${index}`;

        // Skip utility columns like actions, checkboxes, etc.
        if (key === 'actions' || key === 'select' || key === 'checkbox' || key === 'drag') {
          return null;
        }

        let label = key;
        const rawHeader = (item as any).header ?? item.label;
        if (typeof rawHeader === 'string') {
          label = rawHeader;
        } else if (rawHeader && typeof rawHeader === 'object') {
          // If header is React element, use key formatted nicely
          label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase());
        }

        const rawType = (item as any).type;
        const detected = detectFieldType(key, label);
        const options = (item as any).options;
        const type = rawType || (detected === 'status' ? 'status' : (options ? 'select' : detected));

        return {
          key,
          label,
          type,
          options,
        };
      }

      return null;
    })
    .filter((h): h is FilterHeaderOption => h !== null);
}

function detectFieldType(key: string, label: string): 'text' | 'date' | 'number' | 'status' | 'select' {
  const combined = `${key} ${label}`.toLowerCase();

  if (combined.includes('status') || combined.includes('state')) {
    return 'status';
  }

  if (
    combined.includes('date') ||
    combined.includes('created') ||
    combined.includes('valid') ||
    combined.includes('period') ||
    combined.includes('time') ||
    combined.includes('_at')
  ) {
    return 'date';
  }

  if (
    combined.includes('amount') ||
    combined.includes('price') ||
    combined.includes('total') ||
    combined.includes('qty') ||
    combined.includes('quantity') ||
    combined.includes('cost') ||
    combined.includes('count') ||
    combined.includes('value')
  ) {
    return 'number';
  }

  return 'text';
}

interface SearchableFilterSelectProps {
  label: string;
  options: any[];
  value: string;
  onChange: (val: string) => void;
  primaryColor?: string;
}

function SearchableFilterSelect({
  label,
  options,
  value,
  onChange,
  primaryColor = '#0284c7',
}: SearchableFilterSelectProps) {
  const [search, setSearch] = useState('');

  // Normalize options into clean { value: string, label: string }
  const normalizedOptions = useMemo(() => {
    if (!Array.isArray(options)) return [];
    return options
      .map((opt: any) => {
        const rawLabel =
          typeof opt === 'string'
            ? opt
            : opt?.label !== undefined
            ? opt.label
            : opt?.name || opt?.display_name || opt?.com_name || opt?.company_name || opt?.value;
        const labelStr =
          typeof rawLabel === 'object' && rawLabel !== null
            ? rawLabel?.name || rawLabel?.label || JSON.stringify(rawLabel)
            : String(rawLabel ?? '');
        const rawVal = typeof opt === 'string' ? opt : opt?.value;
        const val =
          typeof rawVal === 'object' && rawVal !== null
            ? rawVal?.id || rawVal?.value || rawVal?.name || JSON.stringify(rawVal)
            : String(rawVal ?? '');
        const cleanLabel = (labelStr && labelStr !== 'undefined') ? labelStr.trim() : String(val || '').trim();
        return { value: String(val ?? ''), label: cleanLabel };
      })
      .filter((opt) => opt.label !== '' || opt.value !== '');
  }, [options]);

  // Filter options based on local search
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return normalizedOptions;
    const query = search.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) || opt.value.toLowerCase().includes(query)
    );
  }, [normalizedOptions, search]);

  return (
    <div className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden shadow-sm">
      {/* Search bar inside header if multiple options */}
      {normalizedOptions.length > 5 && (
        <div className="p-2 border-b border-slate-100 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-800">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder={`Search ${label}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-8 pl-8 pr-7 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable, bounded list without horizontal overflow */}
      <div className="max-h-[145px] overflow-y-auto overflow-x-hidden p-1 space-y-0.5 overscroll-contain">
        {/* 'All' default option */}
        <button
          type="button"
          onClick={() => onChange('')}
          className={cn(
            "w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg cursor-pointer transition-colors text-left",
            !value || value === '' || value === 'all'
              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50"
          )}
        >
          <span className="truncate max-w-[210px] block">All {label}</span>
          {(!value || value === '' || value === 'all') && (
            <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 ml-1" />
          )}
        </button>

        {filteredOptions.length > 0 ? (
          filteredOptions.map((opt, idx) => {
            if (opt.value === '' || opt.value === 'all') return null;
            const isItemActive = String(value) === String(opt.value);
            return (
              <button
                key={`searchable-opt-${opt.value}-${idx}`}
                type="button"
                onClick={() => onChange(opt.value)}
                className={cn(
                  "w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg cursor-pointer transition-colors text-left group",
                  isItemActive
                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/50"
                )}
                title={opt.label}
              >
                <span className="truncate max-w-[210px] block text-left" title={opt.label}>
                  {opt.label}
                </span>
                {isItemActive && (
                  <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 ml-1" />
                )}
              </button>
            );
          })
        ) : (
          <div className="py-3 px-2 text-center text-xs text-slate-400 dark:text-slate-500">
            No matching {label.toLowerCase()} found
          </div>
        )}
      </div>
    </div>
  );
}

export function AdvancedFilter({
  headers,
  onApply,
  onReset,
  initialFilters,
  statusOptions = DEFAULT_STATUS_OPTIONS,
  includeApprovalStatus = true,
  primaryColor = '#0284c7',
  variant = 'popover',
  className = '',
}: AdvancedFilterProps) {
  const normalizedHeaders = useMemo(() => {
    const base = normalizeHeaders(headers);
    if (!includeApprovalStatus) return base;
    const hasApprovalHeader = base.some((h) => {
      const k = h.key.toLowerCase();
      const l = h.label.toLowerCase();
      return k === 'approvalstatus' || k === 'approval_status' || l === 'approval status';
    });
    if (hasApprovalHeader) return base;
    return [
      ...base,
      {
        key: 'approvalstatus',
        label: 'Approval Status',
        type: 'status' as const,
        options: DEFAULT_STATUS_OPTIONS,
      },
    ];
  }, [headers, includeApprovalStatus]);

  const [isOpen, setIsOpen] = useState(false);
  const [selectedFieldKey, setSelectedFieldKey] = useState<string>(
    initialFilters?.selectedField || normalizedHeaders[0]?.key || ''
  );
  const [searchValue, setSearchValue] = useState(initialFilters?.searchValue || '');
  const [dateFrom, setDateFrom] = useState(initialFilters?.dateFrom || '');
  const [dateTo, setDateTo] = useState(initialFilters?.dateTo || '');
  const [minAmount, setMinAmount] = useState(initialFilters?.minAmount || '');
  const [maxAmount, setMaxAmount] = useState(initialFilters?.maxAmount || '');
  const [status, setStatus] = useState(initialFilters?.status || 'all');
  const [optionSearch, setOptionSearch] = useState('');
  const [selectedValues, setSelectedValues] = useState<string[]>(
    initialFilters?.selectedValues || []
  );

  // Switch fields and reset inputs to focus purely on the selected field's payload
  const handleFieldChange = (newKey: string) => {
    setSelectedFieldKey(newKey);
    setSearchValue('');
    setSelectedValues([]);
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
    setStatus('all');
    setOptionSearch('');
  };

  // Update selectedFieldKey if normalizedHeaders change or if empty
  useEffect(() => {
    if (!selectedFieldKey && normalizedHeaders.length > 0) {
      setSelectedFieldKey(normalizedHeaders[0].key);
    }
  }, [normalizedHeaders, selectedFieldKey]);

  useEffect(() => {
    if (initialFilters) {
      if (initialFilters.selectedField) setSelectedFieldKey(initialFilters.selectedField);
      if (initialFilters.searchValue !== undefined) setSearchValue(initialFilters.searchValue);
      if (initialFilters.dateFrom !== undefined) setDateFrom(initialFilters.dateFrom);
      if (initialFilters.dateTo !== undefined) setDateTo(initialFilters.dateTo);
      if (initialFilters.minAmount !== undefined) setMinAmount(initialFilters.minAmount);
      if (initialFilters.maxAmount !== undefined) setMaxAmount(initialFilters.maxAmount);
      if (initialFilters.status !== undefined) setStatus(initialFilters.status);
    }
  }, [initialFilters]);

  const activeField = useMemo(() => {
    return normalizedHeaders.find((h) => h.key === selectedFieldKey) || normalizedHeaders[0];
  }, [normalizedHeaders, selectedFieldKey]);

  const currentFieldType = activeField?.type || 'text';

  const isApprovalStatusField = useMemo(() => {
    const k = (activeField?.key || '').toLowerCase();
    const l = (activeField?.label || '').toLowerCase();
    return k === 'approvalstatus' || k === 'approval_status' || l === 'approval status';
  }, [activeField]);

  const normalizedStatusOptions = useMemo(() => {
    if (isApprovalStatusField) return DEFAULT_STATUS_OPTIONS;
    const source = (activeField?.options && activeField.options.length > 0) ? activeField.options : statusOptions;
    if (!source || source.length === 0) return DEFAULT_STATUS_OPTIONS;
    return source.map((opt) =>
      typeof opt === 'string' ? { label: opt, value: opt } : opt
    );
  }, [isApprovalStatusField, activeField?.options, statusOptions]);

  // Number / Qty range validation
  const isQtyField = activeField?.key === 'qty' || activeField?.label?.toLowerCase().includes('qty');
  const minNum = parseFloat(minAmount);
  const maxNum = parseFloat(maxAmount);
  const hasRangeError = (currentFieldType === 'number' || isQtyField) &&
    !isNaN(minNum) &&
    !isNaN(maxNum) &&
    minNum > maxNum;

  // Calculate count of active filter values applied
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchValue.trim()) count++;
    if (selectedValues.length > 0) count++;
    if (dateFrom) count++;
    if (dateTo) count++;
    if (minAmount) count++;
    if (maxAmount) count++;
    if (status && status.toLowerCase() !== 'all') count++;
    return count;
  }, [searchValue, selectedValues, dateFrom, dateTo, minAmount, maxAmount, status]);

  const handleApply = () => {
    if (hasRangeError) return;

    const isDateField = currentFieldType === 'date';
    const isNumField = currentFieldType === 'number' || isQtyField;
    const isStatusField = currentFieldType === 'status';
    const hasSpecificApprovalStatus = isApprovalStatusField && status && status !== 'all';

    const result: FilterResult = {
      selectedField: activeField?.key || '',
      fieldLabel: activeField?.label || '',
      fieldType: currentFieldType,
      searchValue: (!isDateField && !isStatusField && !isNumField) ? searchValue : (isStatusField && !isApprovalStatusField ? status : ''),
      selectedValues: selectedValues,
      dateFrom: isDateField ? dateFrom : '',
      dateTo: isDateField ? dateTo : '',
      minAmount: isNumField ? minAmount : '',
      maxAmount: isNumField ? maxAmount : '',
      minQty: isNumField && minAmount !== '' && !isNaN(Number(minAmount)) ? Number(minAmount) : undefined,
      maxQty: isNumField && maxAmount !== '' && !isNaN(Number(maxAmount)) ? Number(maxAmount) : undefined,
      status: !isApprovalStatusField && isStatusField ? status : 'all',
      approvalStatus: isApprovalStatusField ? status : undefined,
      activeFilterCount,
      filters: {
        field: activeField?.key,
        ...((!isDateField && !isStatusField && !isNumField && activeField?.key && searchValue) ? { [activeField.key]: searchValue } : {}),
        ...(isDateField && dateFrom ? { from: dateFrom } : {}),
        ...(isDateField && dateTo ? { to: dateTo } : {}),
        ...(hasSpecificApprovalStatus ? { approvalstatus: status } : {}),
        ...(!isApprovalStatusField && isStatusField && status && status !== 'all' ? { status } : {}),
        ...(isNumField && minAmount ? { minAmount } : {}),
        ...(isNumField && maxAmount ? { maxAmount } : {}),
      },
    };

    onApply?.(result);
    setIsOpen(false);
  };

  const handleReset = () => {
    setSearchValue('');
    setSelectedValues([]);
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
    setStatus('all');
    setOptionSearch('');
    if (normalizedHeaders.length > 0) {
      setSelectedFieldKey(normalizedHeaders[0].key);
    }
    onReset?.();
  };

  // Block negative number keypress
  const blockNegativeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === 'e' || e.key === '+' || e.key === 'E') {
      e.preventDefault();
    }
  };

  // Render input fields based on currently selected field type
  const renderDynamicInputs = () => {
    switch (currentFieldType) {
      case 'date':
        return (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Start Date
              </label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 rounded-lg focus-visible:ring-1"
              />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                End Date
              </label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 rounded-lg focus-visible:ring-1"
              />
            </div>
          </div>
        );

      case 'status':
        return (
          <div className="flex flex-col gap-1 text-left animate-in fade-in duration-150">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Select Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400"
            >
              {normalizedStatusOptions.map((opt: any, idx: number) => {
                const rawLabel = typeof opt === 'string' ? opt : (opt?.label !== undefined ? opt.label : opt?.value);
                const labelStr = typeof rawLabel === 'object' && rawLabel !== null ? (rawLabel?.name || rawLabel?.label || JSON.stringify(rawLabel)) : String(rawLabel ?? '');
                const label = (labelStr && labelStr !== 'undefined') ? labelStr : String(opt?.value ?? '');
                const rawVal = typeof opt === 'string' ? opt : opt.value;
                const val = typeof rawVal === 'object' ? (rawVal?.id || rawVal?.value || rawVal?.name || JSON.stringify(rawVal)) : String(rawVal ?? '');
                return (
                  <option key={`opt-${val}-${idx}`} value={val}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>
        );

      case 'select': {
        return (
          <div className="flex flex-col gap-1 text-left animate-in fade-in duration-150">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Select {activeField?.label || 'Option'}
            </label>
            <SearchableFilterSelect
              label={activeField?.label || 'Option'}
              options={activeField?.options || []}
              value={searchValue}
              onChange={(val) => setSearchValue(val)}
              primaryColor={primaryColor}
            />
          </div>
        );
      }

      case 'number':
        return (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Min {isQtyField ? 'Qty' : (activeField?.label || 'Value')}
              </label>
              <Input
                type="number"
                min="0"
                placeholder={isQtyField ? "Min Qty (e.g. 10)..." : `Min ${activeField?.label || 'value'}...`}
                value={minAmount}
                onKeyDown={blockNegativeKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || Number(val) >= 0) {
                    setMinAmount(val);
                  }
                }}
                className={cn(
                  "h-9 px-3 border bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 rounded-lg",
                  hasRangeError ? "border-rose-500 focus-visible:ring-rose-500" : "border-slate-200 dark:border-slate-700"
                )}
              />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Max {isQtyField ? 'Qty' : (activeField?.label || 'Value')}
              </label>
              <Input
                type="number"
                min="0"
                placeholder={isQtyField ? "Max Qty (e.g. 500)..." : `Max ${activeField?.label || 'value'}...`}
                value={maxAmount}
                onKeyDown={blockNegativeKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || Number(val) >= 0) {
                    setMaxAmount(val);
                  }
                }}
                className={cn(
                  "h-9 px-3 border bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 rounded-lg",
                  hasRangeError ? "border-rose-500 focus-visible:ring-rose-500" : "border-slate-200 dark:border-slate-700"
                )}
              />
            </div>
            {hasRangeError && (
              <p className="text-[11px] text-rose-500 font-semibold text-left">
                Min {isQtyField ? 'Qty' : 'Value'} cannot be greater than Max {isQtyField ? 'Qty' : 'Value'}.
              </p>
            )}
          </div>
        );

      case 'text':
      default:
        return (
          <div className="flex flex-col gap-1 text-left animate-in fade-in duration-150">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {activeField?.label || 'Search'} Value
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                type="text"
                placeholder={`Filter by ${activeField?.label || 'value'}...`}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                className="h-9 pl-8 pr-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 rounded-lg"
              />
            </div>
          </div>
        );
    }
  };

  const filterContent = (
    <div className="w-80 p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b pb-2 mb-3 border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          <span className="font-semibold text-sm text-slate-800 dark:text-slate-200">Advanced Filter</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          onClick={handleReset}
          title="Reset filters"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-4">
        {/* Field Dropdown */}
        <div className="flex flex-col gap-1 text-left">
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Field
          </label>
          <select
            value={selectedFieldKey}
            onChange={(e) => {
              handleFieldChange(e.target.value);
            }}
            className="h-9 px-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400 w-full"
          >
            {normalizedHeaders.length > 0 ? (
              normalizedHeaders.map((field) => (
                <option key={field.key} value={field.key}>
                  {field.label}
                </option>
              ))
            ) : (
              <option value="" disabled>
                No fields available
              </option>
            )}
          </select>
        </div>

        {/* Dynamic Inputs Rendered Based on Selected Field */}
        {renderDynamicInputs()}

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="w-1/2 h-8 text-xs font-semibold rounded-lg"
          >
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleApply}
            disabled={hasRangeError}
            style={{ backgroundColor: hasRangeError ? undefined : primaryColor }}
            className={cn(
              "w-1/2 h-8 text-xs font-semibold rounded-lg transition-opacity",
              hasRangeError ? "opacity-50 cursor-not-allowed bg-slate-300 dark:bg-slate-700 text-slate-500" : "text-white hover:opacity-90"
            )}
          >
            Apply Filter
          </Button>
        </div>
      </div>
    </div>
  );

  if (variant === 'inline') {
    return <div className={`inline-block ${className}`}>{filterContent}</div>;
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={
        <button
          type="button"
          className={`flex items-center gap-1.5 text-[11px] font-bold transition-colors uppercase tracking-wider cursor-pointer ${activeFilterCount > 0
            ? 'text-slate-800 dark:text-slate-100'
            : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
            } ${className}`}
        >
          <Filter className="h-3.5 w-3.5" />
          <span>Advanced Filter</span>
          {activeFilterCount > 0 && (
            <span
              className="ml-1 px-1.5 py-0.2 text-[10px] font-bold text-white rounded-full leading-none flex items-center justify-center min-w-[16px] h-4"
              style={{ backgroundColor: primaryColor }}
            >
              {activeFilterCount}
            </span>
          )}
        </button>
      } />
      <PopoverContent
        align="end"
        sideOffset={6}
        className="w-auto p-0 border-0 bg-transparent shadow-none"
      >
        {filterContent}
      </PopoverContent>
    </Popover>
  );
}

export default AdvancedFilter;
