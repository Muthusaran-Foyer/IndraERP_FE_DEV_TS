import React, { useState, useMemo, useDeferredValue } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ChevronDownIcon, XIcon, CheckIcon, SearchIcon } from 'lucide-react';

const MAX_RENDERED_OPTIONS = 80;

export const CustomMultiSearchSelect = ({
  options,
  value,
  onChange,
  placeholder,
  disabled
}: {
  options: { label: string; value: string }[];
  value: string[];
  onChange: (val: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const deferredSearch = useDeferredValue(searchTerm);
  const [open, setOpen] = useState(false);

  const { visibleOptions, totalMatches } = useMemo(() => {
    const q = (deferredSearch || '').toLowerCase();
    const list = q
      ? options.filter(opt => opt.label.toLowerCase().includes(q))
      : options;
    return {
      visibleOptions: list.slice(0, MAX_RENDERED_OPTIONS),
      totalMatches: list.length,
    };
  }, [options, deferredSearch]);

  const toggleOption = (optValue: string) => {
    const newValue = value.includes(optValue)
      ? value.filter(v => v !== optValue)
      : [...value, optValue];
    onChange(newValue);
  };

  const selectedOptions = value
    .map(v => options.find(opt => opt.value === v))
    .filter(Boolean) as { label: string; value: string }[];

  return (
    <Popover open={open} onOpenChange={(o) => {
      setOpen(o);
      if (!o) setSearchTerm('');
    }}>
      <PopoverTrigger disabled={disabled} render={
        <button
          type="button"
          className={cn(
            "flex w-full min-h-[40px] items-center justify-between gap-2 rounded-sm border px-3 py-2 text-sm outline-none transition-all duration-300 hover:border-slate-300 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700 dark:focus-visible:ring-primary/30",
            value.length === 0 && "text-slate-500 dark:text-slate-400"
          )}
        >
          <div className="flex flex-wrap gap-1.5 items-center overflow-hidden flex-1">
            {selectedOptions.length === 0 ? (
              <span className="truncate">{placeholder || "Select items..."}</span>
            ) : (
              <>
                {selectedOptions.slice(0, 2).map((opt) => (
                  <span key={opt.value} className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    {opt.label}
                  </span>
                ))}
                {selectedOptions.length > 2 && (
                  <span className="inline-flex items-center justify-center rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary border border-primary/20 dark:bg-primary/20 dark:text-primary-foreground dark:border-primary/30">
                    +{selectedOptions.length - 2}
                  </span>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {value.length > 0 && (
              <div
                className="flex items-center justify-center h-5 w-5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange([]);
                }}
                role="button"
                aria-label="Clear all"
              >
                <XIcon className="h-3 w-3" />
              </div>
            )}
            <ChevronDownIcon className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300", open && "rotate-180")} />
          </div>
        </button>
      } />
      <PopoverContent className="p-0 rounded-xl shadow-xl shadow-slate-200/50 dark:shadow-black/50 border-slate-200 dark:border-slate-800/80 overflow-hidden animate-in fade-in-80 zoom-in-95 duration-200" align="start">
        <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur-md sticky top-0 z-10 flex items-center gap-2">
          <SearchIcon className="h-4 w-4 text-slate-400" />
          <input
            placeholder="Search options..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex h-8 w-full bg-transparent text-sm outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
        <div className="max-h-[260px] overflow-y-auto p-1.5 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-700">
          {visibleOptions.length > 0 ? (
            <>
              {visibleOptions.map((opt) => {
                const isSelected = value.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    className={cn(
                      "group flex items-center justify-between gap-2 p-2.5 rounded-lg cursor-pointer transition-all duration-200",
                      isSelected
                        ? "bg-primary/5 text-primary hover:bg-primary/10 dark:bg-primary/15 dark:hover:bg-primary/25"
                        : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200"
                    )}
                    onClick={() => toggleOption(opt.value)}
                  >
                    <span className="text-sm font-medium select-none truncate">
                      {opt.label}
                    </span>
                    <div className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                      isSelected
                        ? "bg-primary border-primary text-primary-foreground"
                        : "border-slate-300 dark:border-slate-600 bg-transparent group-hover:border-primary/50"
                    )}>
                      {isSelected && <CheckIcon className="h-3 w-3" strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
              {totalMatches > MAX_RENDERED_OPTIONS && (
                <div className="px-2.5 py-1.5 text-[11px] text-center text-slate-400 border-t border-slate-100 dark:border-slate-800">
                  Showing {MAX_RENDERED_OPTIONS} of {totalMatches} — type more to narrow
                </div>
              )}
            </>
          ) : (
            <div className="p-6 text-sm text-center text-slate-500 dark:text-slate-400 flex flex-col items-center gap-3">
              <SearchIcon className="h-8 w-8 text-slate-200 dark:text-slate-700" />
              <span>No results found</span>
            </div>
          )}
        </div>

        {options.length > 0 && (
          <div className="p-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onChange(options.map(o => o.value))}
              className="text-[11px] font-semibold tracking-wide text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-3 py-1.5 rounded transition-colors hover:bg-slate-200/50 dark:hover:bg-slate-800 uppercase"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-semibold tracking-wide text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-3 py-1.5 rounded transition-colors hover:bg-slate-200/50 dark:hover:bg-slate-800 uppercase"
            >
              Clear All
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
