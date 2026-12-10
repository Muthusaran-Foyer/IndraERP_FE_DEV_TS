import React, { useState, useMemo, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ShieldCheck, 
  Plus, 
  X, 
  RotateCcw, 
  CheckCircle2,
  Tag
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useStore } from '@/store/useStore';

interface QualityStandardsFieldProps {
  value: string[];
  onChange: (standards: string[]) => void;
  disabled?: boolean;
}

export function QualityStandardsField({
  value = [],
  onChange,
  disabled = false,
}: QualityStandardsFieldProps) {
  const { primaryColor } = useStore();
  const [inputVal, setInputVal] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Normalize selected list to clean strings
  const selectedStandards = useMemo(() => {
    if (!Array.isArray(value)) return [];
    return value.filter(Boolean).map(s => String(s).trim()).filter(Boolean);
  }, [value]);

  const handleAdd = () => {
    const trimmed = inputVal.trim();
    if (!trimmed) {
      toast.warning('Please enter a standard or specification name');
      return;
    }

    if (trimmed.length > 150) {
      toast.error('Standard name cannot exceed 150 characters');
      return;
    }

    const exists = selectedStandards.some(s => s.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      toast.info(`"${trimmed}" is already added to this product`);
      return;
    }

    const updated = [...selectedStandards, trimmed];
    onChange(updated);
    setInputVal('');
    inputRef.current?.focus();
    toast.success(`Added: ${trimmed}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleRemoveStandard = (standardToRemove: string) => {
    if (disabled) return;
    const updated = selectedStandards.filter(s => s !== standardToRemove);
    onChange(updated);
  };

  const handleClearAll = () => {
    if (disabled) return;
    onChange([]);
    toast.info('Cleared all quality standards');
  };

  return (
    <div className="sm:col-span-2 md:col-span-2 space-y-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 transition-all">
      {/* Header with Title and Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Quality Standards & Specifications
              </label>
              <span className="text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500 bg-slate-200/60 dark:bg-slate-800/80 px-1.5 py-0.5 rounded">
                p_quality_standard
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Attach quality specifications, standards, or measurement benchmarks to this product.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Badge
            variant="outline"
            className={cn(
              "text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-colors",
              selectedStandards.length > 0
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700"
            )}
          >
            {selectedStandards.length > 0 ? (
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {selectedStandards.length} {selectedStandards.length === 1 ? 'Specification' : 'Specifications'} Active
              </span>
            ) : (
              'None Configured'
            )}
          </Badge>

          {selectedStandards.length > 0 && !disabled && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              className="h-7 px-2 text-[11px] font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <RotateCcw className="h-3 w-3 mr-1" /> Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Input Bar */}
      {!disabled && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                ref={inputRef}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Enter quality standard or specification (e.g. Liters, Meters, Kilograms, ISO 9001)..."
                className="pl-9 h-9 text-xs bg-white dark:bg-slate-800/80 dark:border-slate-700 dark:text-white"
                maxLength={150}
              />
            </div>
            <Button
              type="button"
              onClick={handleAdd}
              className="h-9 px-4 text-xs font-bold text-white shrink-0 shadow-xs"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Add
            </Button>
          </div>
        </div>
      )}

      {/* Applied Standards Chips */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Applied Specifications ({selectedStandards.length})
          </span>
        </div>

        {selectedStandards.length === 0 ? (
          <div className="flex flex-col sm:flex-row items-center gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400">
              <Tag className="h-4 w-4" />
            </div>
            <div className="text-center sm:text-left text-xs">
              <p className="font-medium text-slate-700 dark:text-slate-300">No quality standards or specifications added yet</p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Type a specification in the box above and press Enter or click Add.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs min-h-[46px]">
            {selectedStandards.map((std, idx) => (
              <div
                key={`${std}-${idx}`}
                className="group inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-semibold border shadow-2xs transition-all bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60 animate-in fade-in zoom-in-95"
              >
                <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-emerald-500" />
                <span className="leading-snug">{std}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemoveStandard(std)}
                    className="ml-0.5 h-4 w-4 rounded-md inline-flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
                    title={`Remove ${std}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
