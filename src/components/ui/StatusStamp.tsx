import React from 'react';
import { cn } from '@/lib/utils';

export interface StatusStampProps {
  status: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusStamp: React.FC<StatusStampProps> = ({
  status,
  className,
  size = 'md',
}) => {
  const norm = (status || '').toLowerCase().trim();

  let colors = {
    outer: 'border-emerald-500',
    inner: 'border-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    bg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    rotation: '-rotate-[9deg]',
  };

  if (norm.includes('pend')) {
    colors = {
      outer: 'border-amber-500',
      inner: 'border-amber-500',
      text: 'text-amber-700 dark:text-amber-400',
      bg: 'bg-amber-50/70 dark:bg-amber-950/30',
      rotation: '-rotate-[6deg]',
    };
  } else if (norm.includes('reject')) {
    colors = {
      outer: 'border-rose-500',
      inner: 'border-rose-500',
      text: 'text-rose-700 dark:text-rose-400',
      bg: 'bg-rose-50/70 dark:bg-rose-950/30',
      rotation: '-rotate-[9deg]',
    };
  } else if (norm.includes('cancel')) {
    colors = {
      outer: 'border-slate-400 dark:border-slate-500',
      inner: 'border-slate-400 dark:border-slate-500',
      text: 'text-slate-700 dark:text-slate-300',
      bg: 'bg-slate-50/70 dark:bg-slate-900/40',
      rotation: '-rotate-[5deg]',
    };
  } else {
    // Approved, Autoapproval, Default Approve, Paid, etc.
    colors = {
      outer: 'border-emerald-500',
      inner: 'border-emerald-500',
      text: 'text-emerald-700 dark:text-emerald-400',
      bg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
      rotation: '-rotate-[9deg]',
    };
  }

  const sizeClasses = {
    sm: {
      outer: 'p-[2px] rounded-md',
      inner: 'px-2.5 py-0.5 rounded-[4px] text-xs font-black tracking-wider',
    },
    md: {
      outer: 'p-[2.5px] rounded-lg shadow-sm',
      inner: 'px-4 py-1 rounded-[5px] text-base md:text-lg font-black tracking-wider',
    },
    lg: {
      outer: 'p-[3px] rounded-xl shadow-md',
      inner: 'px-5 py-1.5 rounded-[7px] text-lg md:text-xl font-black tracking-widest',
    },
  }[size];

  return (
    <div
      className={cn(
        'inline-block select-none transform transition-transform duration-200',
        colors.rotation,
        className
      )}
    >
      <div
        className={cn(
          'border-2',
          colors.outer,
          colors.bg,
          sizeClasses.outer
        )}
      >
        <div
          className={cn(
            'border-[1.5px]',
            colors.inner,
            sizeClasses.inner
          )}
        >
          <span
            className={cn(
              'uppercase font-sans font-black block leading-none text-center',
              colors.text
            )}
          >
            {status}
          </span>
        </div>
      </div>
    </div>
  );
};
