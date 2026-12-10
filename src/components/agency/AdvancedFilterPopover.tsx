import React, { useState, useEffect, useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { countActiveFilterValues } from '@/utils/agencyFilterUtils';
import { AgencyFilterTriggerContent, getFilterTriggerButtonClass } from '@/components/agency/AgencyFilterTriggerContent';
import { ApprovalStatusFilterSelect } from '@/components/approvals/ApprovalStatusFilterSelect';

interface FilterField {
  label: string;
  value: string;
}

interface AdvancedFilterPopoverProps {
  fields: FilterField[];
  onApply: (field: string, dateFrom: string, dateTo: string, extra?: { approvalstatus?: string }) => void;
  onReset: () => void;
  initialField?: string;
  initialDateFrom?: string;
  initialDateTo?: string;
  initialApprovalStatus?: string;
  includeApprovalStatus?: boolean;
  primaryColor: string;
}

export function AdvancedFilterPopover({
  fields,
  onApply,
  onReset,
  initialField,
  initialDateFrom = '',
  initialDateTo = '',
  initialApprovalStatus = '',
  includeApprovalStatus = true,
  primaryColor,
}: AdvancedFilterPopoverProps) {
  const effectiveFields = useMemo(() => {
    const base = fields || [];
    if (!includeApprovalStatus) return base;
    if (base.some((f) => f.value === 'approvalstatus' || f.label.toLowerCase() === 'approval status')) {
      return base;
    }
    return [...base, { label: 'Approval Status', value: 'approvalstatus' }];
  }, [fields, includeApprovalStatus]);

  const [isOpen, setIsOpen] = useState(false);
  const [selectedField, setSelectedField] = useState(initialField || effectiveFields[0]?.value || '');
  const [startDate, setStartDate] = useState(initialDateFrom);
  const [endDate, setEndDate] = useState(initialDateTo);
  const [approvalStatus, setApprovalStatus] = useState<string | null>(initialApprovalStatus || null);
  const [appliedRange, setAppliedRange] = useState({ from: initialDateFrom, to: initialDateTo, approvalstatus: initialApprovalStatus });

  useEffect(() => {
    setStartDate(initialDateFrom);
    setEndDate(initialDateTo);
    setApprovalStatus(initialApprovalStatus || null);
    setAppliedRange({ from: initialDateFrom, to: initialDateTo, approvalstatus: initialApprovalStatus });
  }, [initialDateFrom, initialDateTo, initialApprovalStatus]);

  const isApprovalField = selectedField === 'approvalstatus' || selectedField === 'approvalStatus';

  const dateRangeError = (!isApprovalField && startDate && endDate && startDate > endDate)
    ? 'Start Date cannot be later than End Date'
    : '';

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setApprovalStatus(null);
    setAppliedRange({ from: '', to: '', approvalstatus: '' });
    onReset();
    setIsOpen(false);
  };

  const handleApply = () => {
    if (dateRangeError) {
      toast.error(dateRangeError);
      return;
    }
    if (isApprovalField) {
      const nextStatus = approvalStatus || '';
      setAppliedRange({ from: '', to: '', approvalstatus: nextStatus });
      onApply('approvalstatus', '', '', { approvalstatus: nextStatus || undefined });
      setIsOpen(false);
      return;
    }
    setAppliedRange({ from: startDate, to: endDate, approvalstatus: '' });
    onApply(selectedField, startDate, endDate);
    setIsOpen(false);
  };

  const activeFilterCount = countActiveFilterValues({
    range: { startDate: appliedRange.from, endDate: appliedRange.to },
    ...(appliedRange.approvalstatus ? { approvalstatus: appliedRange.approvalstatus } : {}),
  });

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={
        <button
          type="button"
          className={getFilterTriggerButtonClass(activeFilterCount)}
        >
          <AgencyFilterTriggerContent activeCount={activeFilterCount} primaryColor={primaryColor} />
        </button>
      } />
      <PopoverContent className="w-80 p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
        <div className="flex items-center justify-between border-b pb-2 mb-3 border-slate-100 dark:border-slate-800">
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
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Field</label>
            <select
              value={selectedField}
              onChange={(e) => setSelectedField(e.target.value)}
              className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
            >
              {effectiveFields?.length > 0 ? (
                effectiveFields?.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))
              ) : (
                <option value="" disabled>No fields available</option>
              )}
            </select>
          </div>
          {isApprovalField ? (
            <ApprovalStatusFilterSelect
              value={approvalStatus}
              onChange={(val) => setApprovalStatus(val)}
            />
          ) : (
            <>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (endDate && val && val > endDate) {
                      toast.error('Start Date cannot be later than End Date');
                    }
                  }}
                  className={`h-9 px-2 border rounded bg-white dark:bg-slate-800 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200 transition-colors ${
                    dateRangeError
                      ? 'border-red-500 dark:border-red-500 focus:ring-1 focus:ring-red-500'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
              </div>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEndDate(val);
                    if (startDate && val && val < startDate) {
                      toast.error('End Date cannot be earlier than Start Date');
                    }
                  }}
                  className={`h-9 px-2 border rounded bg-white dark:bg-slate-800 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200 transition-colors ${
                    dateRangeError
                      ? 'border-red-500 dark:border-red-500 focus:ring-1 focus:ring-red-500'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
              </div>
              {dateRangeError && (
                <p className="text-[11px] font-medium text-red-500 mt-1 text-left animate-in fade-in-50">
                  {dateRangeError}
                </p>
              )}
            </>
          )}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-2">
            <Button
              variant="ghost"
              onClick={() => setIsOpen(false)}
              className="h-9 text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              onClick={handleApply}
              disabled={Boolean(dateRangeError)}
              className="h-9 text-white font-bold rounded-lg text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
