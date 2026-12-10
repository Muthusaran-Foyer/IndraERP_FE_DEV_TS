import React, { useState, useEffect } from 'react';
import { Building2, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CompanyLogoBadgeProps {
  logo?: string | null;
  name?: string;
  variant?: 'blue' | 'indigo' | 'emerald';
  icon?: LucideIcon;
  className?: string;
}

export const CompanyLogoBadge: React.FC<CompanyLogoBadgeProps> = ({
  logo,
  name,
  variant = 'blue',
  icon: Icon = Building2,
  className
}) => {
  const [hasError, setHasError] = useState(false);

  // Reset error when logo or name changes
  useEffect(() => {
    setHasError(false);
  }, [logo, name]);

  const hasValidLogo = Boolean(logo && !hasError && typeof logo === 'string' && logo.trim() !== '');

  const variantStyles = {
    blue: {
      container: "bg-gradient-to-br from-blue-50 via-white to-blue-50/80 dark:from-blue-950/40 dark:via-slate-900 dark:to-blue-900/20 border-blue-200/80 dark:border-blue-800/60 shadow-xs",
      iconBg: "bg-gradient-to-br from-blue-500/10 to-blue-600/20 dark:from-blue-500/20 dark:to-blue-600/30 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/40",
      glow: "hover:ring-2 hover:ring-blue-400/30 hover:border-blue-300 dark:hover:border-blue-700"
    },
    indigo: {
      container: "bg-gradient-to-br from-indigo-50 via-white to-indigo-50/80 dark:from-indigo-950/40 dark:via-slate-900 dark:to-indigo-900/20 border-indigo-200/80 dark:border-indigo-800/60 shadow-xs",
      iconBg: "bg-gradient-to-br from-indigo-500/10 to-indigo-600/20 dark:from-indigo-500/20 dark:to-indigo-600/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/40",
      glow: "hover:ring-2 hover:ring-indigo-400/30 hover:border-indigo-300 dark:hover:border-indigo-700"
    },
    emerald: {
      container: "bg-gradient-to-br from-emerald-50 via-white to-emerald-50/80 dark:from-emerald-950/40 dark:via-slate-900 dark:to-emerald-900/20 border-emerald-200/80 dark:border-emerald-800/60 shadow-xs",
      iconBg: "bg-gradient-to-br from-emerald-500/10 to-emerald-600/20 dark:from-emerald-500/20 dark:to-emerald-600/30 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40",
      glow: "hover:ring-2 hover:ring-emerald-400/30 hover:border-emerald-300 dark:hover:border-emerald-700"
    }
  };

  const currentTheme = variantStyles[variant] || variantStyles.blue;

  return (
    <div
      title={name || "Company Logo"}
      className={cn(
        "w-16 h-16 shrink-0 rounded-2xl border p-1.5 flex items-center justify-center transition-all duration-300 group hover:shadow-md",
        currentTheme.container,
        currentTheme.glow,
        className
      )}
    >
      {hasValidLogo ? (
        <img
          src={logo!}
          alt={name ? `${name} logo` : "Company Logo"}
          className="w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105"
          onError={() => setHasError(true)}
        />
      ) : (
        <div className={cn("w-full h-full rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105", currentTheme.iconBg)}>
          <Icon className="w-7 h-7 stroke-[1.8]" />
        </div>
      )}
    </div>
  );
};
