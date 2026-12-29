import React, { useState, useMemo, useDeferredValue, useRef, memo } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';

const MAX_RENDERED_OPTIONS = 80;

interface CustomSearchSelectProps {
  options: { label: string; value: string }[];
  value?: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  allowCustom?: boolean;
}

const areValuesEqual = (a: unknown, b: unknown) => {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    return (
      ((a as any).id ?? (a as any).value ?? (a as any).pt_name ?? '') ===
      ((b as any).id ?? (b as any).value ?? (b as any).pt_name ?? '')
    );
  }
  return false;
};

const areOptionsEqual = (
  prev: { label: string; value: string }[],
  next: { label: string; value: string }[]
) => {
  if (prev === next) return true;
  if (!Array.isArray(prev) || !Array.isArray(next)) return false;
  if (prev.length !== next.length) return false;
  if (prev.length === 0) return true;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i]?.value !== next[i]?.value || prev[i]?.label !== next[i]?.label) return false;
  }
  return true;
};

const CustomSearchSelectInner = ({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  className,
  allowCustom = false,
}: CustomSearchSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const valStr = typeof value === 'object' && value !== null
    ? String((value as any).id || (value as any).value || (value as any).pt_name || '')
    : (value !== undefined && value !== null ? String(value) : '');

  // When closed, skip Set deduplication and option slicing completely
  const selectedOpt = useMemo(() => {
    if (!options || !Array.isArray(options) || valStr === '') return undefined;
    return options.find(opt => String(opt?.value ?? '') === valStr);
  }, [options, valStr]);

  const uniqueOptions = useMemo(() => {
    if (!isOpen || !options || !Array.isArray(options)) return [];
    const seen = new Set<string>();
    return options.filter((opt) => {
      const optVal = String(opt?.value ?? '');
      if (seen.has(optVal)) return false;
      seen.add(optVal);
      return true;
    });
  }, [isOpen, options]);

  const { visibleOptions, totalMatches } = useMemo(() => {
    if (!isOpen) return { visibleOptions: [] as { label: string; value: string }[], totalMatches: 0 };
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
  }, [isOpen, uniqueOptions, deferredSearch, allowCustom, selectedOpt, valStr]);

  const isRawNumeric = valStr !== '' && !isNaN(Number(valStr));
  const selectedLabel = selectedOpt ? selectedOpt.label : (isRawNumeric ? '' : valStr);

  const triggerClassName = `flex w-full items-center justify-between gap-1.5 py-2 pr-2 pl-2.5 whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 !h-9.5 text-xs font-medium rounded-lg bg-transparent dark:bg-slate-800 border border-slate-300 dark:border-slate-700 overflow-hidden ${className || ''}`;

  // Fast path: do not mount @base-ui/react/select portal/positioner/items while closed
  if (!isOpen) {
    return (
      <button
        type="button"
        disabled={disabled}
        title={selectedLabel || placeholder}
        className={triggerClassName}
        onClick={() => {
          if (!disabled) setIsOpen(true);
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <div className="flex-1 truncate text-left w-full overflow-hidden text-slate-800 dark:text-slate-200">
          {valStr && selectedLabel ? (
            selectedLabel
          ) : (
            <span className="text-slate-400 font-normal">{placeholder || 'Select...'}</span>
          )}
        </div>
        <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      </button>
    );
  }

  return (
    <Select
      value={valStr}
      open={isOpen}
      onValueChange={(val) => {
        onChangeRef.current(val as string);
        setIsOpen(false);
        setSearchTerm('');
      }}
      disabled={disabled}
      onOpenChange={(open) => {
        if (!open) {
          setIsOpen(false);
          setSearchTerm('');
        }
      }}
    >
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

export const CustomSearchSelect = memo(CustomSearchSelectInner, (prev, next) => {
  return (
    areValuesEqual(prev.value, next.value) &&
    prev.placeholder === next.placeholder &&
    prev.disabled === next.disabled &&
    prev.className === next.className &&
    prev.allowCustom === next.allowCustom &&
    areOptionsEqual(prev.options, next.options)
  );
});
