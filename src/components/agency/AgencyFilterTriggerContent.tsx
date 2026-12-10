import { Filter } from 'lucide-react';

interface AgencyFilterTriggerContentProps {
  activeCount: number;
  primaryColor: string;
}

export const getFilterTriggerButtonClass = (activeCount: number): string =>
  `flex items-center gap-1.5 text-[11px] font-bold transition-colors uppercase tracking-wider cursor-pointer ${
    activeCount > 0
      ? 'text-slate-800 dark:text-slate-100'
      : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
  }`;

/**
 * Shared trigger label and active filter count pill for Agency advance filter popovers.
 */
export function AgencyFilterTriggerContent({
  activeCount,
  primaryColor,
}: AgencyFilterTriggerContentProps) {
  return (
    <>
      <Filter className="h-3.5 w-3.5" />
      <span>Advanced Filter</span>
      {activeCount > 0 && (
        <span
          className="ml-1 px-1.5 text-[10px] font-bold text-white rounded-full leading-none flex items-center justify-center min-w-[16px] h-4"
          style={{ backgroundColor: primaryColor }}
        >
          {activeCount}
        </span>
      )}
    </>
  );
}

