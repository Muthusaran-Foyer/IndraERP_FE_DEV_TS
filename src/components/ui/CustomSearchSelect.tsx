import React, { useState, useMemo, useDeferredValue, useRef, useEffect, memo } from 'react';
import { ChevronDownIcon, CheckIcon } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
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
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const deferredSearch = useDeferredValue(searchTerm);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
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

  // Focus the search input immediately on open (even on first click when value is empty)
  useEffect(() => {
    if (!isOpen) return;
    setHighlightedIndex(0);
    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [deferredSearch]);

  const handleSelect = (optValue: string) => {
    onChangeRef.current(optValue);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        visibleOptions.length > 0 ? Math.min(prev + 1, visibleOptions.length - 1) : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = visibleOptions[highlightedIndex] || visibleOptions[0];
      if (target) handleSelect(String(target.value));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setSearchTerm('');
    }
  };

  const isRawNumeric = valStr !== '' && !isNaN(Number(valStr));
  const selectedLabel = selectedOpt ? selectedOpt.label : (isRawNumeric ? '' : valStr);

  const triggerClassName = `flex w-full items-center justify-between gap-1.5 py-2 pr-2 pl-2.5 whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 !h-9.5 text-xs font-medium rounded-lg bg-transparent dark:bg-slate-800 border border-slate-300 dark:border-slate-700 overflow-hidden cursor-pointer ${className || ''}`;

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        if (disabled) return;
        setIsOpen(open);
        if (!open) setSearchTerm('');
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            title={selectedLabel || placeholder}
            className={triggerClassName}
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
        }
      />
      {isOpen && (
        <PopoverContent
          align="start"
          side="bottom"
          sideOffset={4}
          initialFocus={searchInputRef}
          className="w-[var(--anchor-width)] max-w-sm min-w-[220px] p-0 gap-0 shadow-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
        >
          <div className="p-2 border-b dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
            <Input
              ref={searchInputRef}
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleInputKeyDown}
              className="h-8 text-xs bg-slate-50 dark:bg-slate-800 rounded-md"
              autoComplete="off"
            />
          </div>
          <div
            ref={listRef}
            role="listbox"
            className="max-h-[220px] overflow-y-auto overflow-x-hidden p-1 overscroll-contain"
          >
            {visibleOptions.length > 0 ? (
              <>
                {visibleOptions.map((opt, index) => {
                  const isSelected = String(opt.value) === valStr;
                  const isHighlighted = index === highlightedIndex;
                  return (
                    <button
                      key={`opt-${opt.value}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelect(String(opt.value))}
                      className={`w-full flex items-center justify-between gap-2 text-xs py-2 px-2.5 cursor-pointer rounded text-left transition-colors ${
                        isHighlighted
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      } ${isSelected ? 'font-semibold' : 'font-normal'}`}
                    >
                      <span className="truncate flex-1" title={opt.label}>
                        {opt.label}
                      </span>
                      {isSelected && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
                    </button>
                  );
                })}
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
        </PopoverContent>
      )}
    </Popover>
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
