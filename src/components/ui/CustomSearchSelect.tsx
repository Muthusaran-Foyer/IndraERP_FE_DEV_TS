import React, { useState, useMemo, useDeferredValue } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';

const MAX_RENDERED_OPTIONS = 80;

export const CustomSearchSelect = ({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  className,
  allowCustom = false,
}: {
  options: { label: string; value: string }[];
  value?: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  allowCustom?: boolean;
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);

  const uniqueOptions = useMemo(() => {
    if (!options || !Array.isArray(options)) return [];
    const seen = new Set<string>();
    return options.filter((opt) => {
      const valStr = String(opt?.value ?? '');
      if (seen.has(valStr)) return false;
      seen.add(valStr);
      return true;
    });
  }, [options]);

  const valStr = typeof value === 'object' && value !== null
    ? String((value as any).id || (value as any).value || (value as any).pt_name || '')
    : (value !== undefined && value !== null ? String(value) : '');

  const selectedOpt = useMemo(
    () => uniqueOptions.find(opt => String(opt.value) === valStr),
    [uniqueOptions, valStr]
  );

  const { visibleOptions, totalMatches } = useMemo(() => {
    const q = (deferredSearch || '').toLowerCase();
    const list = q
      ? uniqueOptions.filter(opt => (opt?.label || '').toLowerCase().includes(q))
      : uniqueOptions;
    const trimmed = (deferredSearch || '').trim();
    const withCustom =
      allowCustom && trimmed && !uniqueOptions.some(opt => opt.value.toLowerCase() === trimmed.toLowerCase())
        ? [{ label: `Use "${trimmed}"`, value: trimmed }, ...list]
        : list;

    let sliced = withCustom.slice(0, MAX_RENDERED_OPTIONS);
    if (selectedOpt && !sliced.some(opt => String(opt.value) === valStr)) {
      sliced = [selectedOpt, ...sliced];
    }
    return { visibleOptions: sliced, totalMatches: withCustom.length };
  }, [uniqueOptions, deferredSearch, allowCustom, selectedOpt, valStr]);

  const isRawNumeric = valStr !== '' && !isNaN(Number(valStr));
  const selectedLabel = selectedOpt ? selectedOpt.label : (isRawNumeric ? '' : valStr);

  return (
    <Select value={valStr} onValueChange={onChange} disabled={disabled} onOpenChange={(open) => { if (!open) setSearchTerm('') }}>
      <SelectTrigger
        className={`w-full !h-9.5 text-xs font-medium rounded-lg dark:bg-slate-800 border border-slate-300 dark:border-slate-700 overflow-hidden ${className || ''}`}
        title={selectedLabel || placeholder}
      >
        <div className="flex-1 truncate text-left w-full overflow-hidden text-slate-800 dark:text-slate-200">
          {valStr && selectedLabel ? (
            selectedLabel
          ) : (
            <span className="text-slate-400 font-normal">{placeholder || 'Select...'}</span>
          )}
        </div>
      </SelectTrigger>
      <SelectContent className="w-[var(--anchor-width)] max-w-sm min-w-[200px] shadow-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
        <div className="p-2 border-b dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10" onKeyDown={(e) => e.stopPropagation()}>
          <Input
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 text-xs bg-slate-50 dark:bg-slate-800 rounded-md"
            autoFocus
          />
        </div>
        <div className="max-h-[220px] overflow-y-auto overflow-x-hidden p-1 overscroll-contain">
          {visibleOptions.length > 0 ? (
            <>
              {visibleOptions.map((opt, index) => (
                <SelectItem key={`opt-${opt.value}-${index}`} value={String(opt.value)} className="text-xs py-2 px-2.5 cursor-pointer rounded hover:bg-slate-100 dark:hover:bg-slate-800 max-w-full overflow-hidden">
                  <span className="truncate block w-full max-w-[calc(100%-1.5rem)] text-left" title={opt.label}>
                    {opt.label}
                  </span>
                </SelectItem>
              ))}
              {totalMatches > MAX_RENDERED_OPTIONS && (
                <div className="px-2.5 py-1.5 text-[10px] text-center text-slate-400 border-t border-slate-100 dark:border-slate-800">
                  Showing {MAX_RENDERED_OPTIONS} of {totalMatches} — type more to narrow
                </div>
              )}
            </>
          ) : (
            <div className="p-3 text-xs text-center text-slate-400">No results found</div>
          )}
        </div>
      </SelectContent>
    </Select>
  );
};
