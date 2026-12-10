import React from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { APPROVAL_STATUS_FILTER_OPTIONS } from '@/utils/approvalStatusUtils';

interface ApprovalStatusFilterSelectProps {
  value?: string | null;
  onChange: (value: string | null) => void;
  label?: string;
  placeholder?: string;
  triggerClassName?: string;
}

/**
 * Shared dropdown control for filtering lists by Approval Status across Agency, Trading, and Store.
 * Exposes: Auto Approved, PENDING, CANCELLED, REJECTED, APPROVED.
 */
export function ApprovalStatusFilterSelect({
  value,
  onChange,
  label = 'Approval Status',
  placeholder = 'All Statuses',
  triggerClassName = 'h-9 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full text-slate-700 dark:text-slate-200',
}: ApprovalStatusFilterSelectProps) {
  const normalizedValue = value && String(value).trim() !== '' ? String(value) : 'all';

  return (
    <div className="flex flex-col gap-1 text-left">
      {label ? (
        <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
          {label}
        </label>
      ) : null}
      <Select
        value={normalizedValue}
        onValueChange={(val) => onChange(val === 'all' ? null : val)}
      >
        <SelectTrigger className={triggerClassName}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          {APPROVAL_STATUS_FILTER_OPTIONS.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

