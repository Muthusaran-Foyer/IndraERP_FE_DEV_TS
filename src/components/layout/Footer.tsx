import React from 'react';
import { Sparkles } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';

export function Footer() {
  const { isSidebarOpen, primaryColor } = useStore();

  return (
    <footer
      className={cn(
        "fixed bottom-0 right-0 z-30 h-10 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl transition-all duration-300 ease-in-out flex items-center justify-between px-3 sm:px-6 md:px-8 text-xs text-slate-500 dark:text-slate-400 shadow-[0_-2px_10px_-3px_rgba(0,0,0,0.05)] dark:shadow-[0_-2px_10px_-3px_rgba(0,0,0,0.3)] pb-[env(safe-area-inset-bottom)]",
        isSidebarOpen ? "left-0 md:left-[260px]" : "left-0 md:left-[80px]"
      )}
    >
      {/* Top subtle highlight line */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-slate-300/40 dark:via-slate-700/40 to-transparent pointer-events-none" />

      {/* Left: Branding & Version Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-md text-white flex items-center justify-center font-bold text-[9px] sm:text-[10px] shadow-2xs transition-colors"
            style={{ backgroundColor: primaryColor }}
          >
            I
          </div>
          <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px] sm:text-xs truncate">
            © {new Date().getFullYear()} <span className="hidden sm:inline">Indra ERP</span><span className="sm:hidden">Indra</span>
          </span>
        </div>

        <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">&bull;</span>

        {/* Release Version Badge with Live Status Indicator */}
        <div className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-medium bg-slate-100 dark:bg-slate-850 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-mono font-semibold hidden sm:inline">v1.2.0-stable</span>
          <span className="font-mono font-semibold sm:hidden">v1.2</span>
        </div>
      </div>

      {/* Right: Powered by Foyer Technology */}
      <div className="flex items-center gap-1 sm:gap-1.5 text-xs shrink-0">
        <span className="text-slate-400 dark:text-slate-500 text-[10px] sm:text-[11px] hidden md:inline">
          Powered by
        </span>
        <div className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 rounded-md bg-slate-50/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-[10px] sm:text-xs shadow-2xs hover:bg-slate-100 dark:hover:bg-slate-850 transition-colors">
          <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-500" />
          <span>Foyer<span className="hidden sm:inline"> Technology</span></span>
        </div>
      </div>
    </footer>
  );
}
