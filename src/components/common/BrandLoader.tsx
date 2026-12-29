"use client";

import React from "react";

interface BrandLoaderProps {
  variant?: "fullscreen" | "inline";
  message?: string;
  subtitle?: string;
}

export function BrandLoader({
  variant = "fullscreen",
  message = "Preparing your workspace",
  subtitle = "Eurotextiles Enterprise Suite",
}: BrandLoaderProps) {
  if (variant === "inline") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[55vh] w-full px-4">
        <div className="flex flex-col items-center gap-5">
          <div className="relative flex items-center justify-center">
            <div className="h-16 w-16 rounded-full border-2 border-slate-200/80 dark:border-slate-800" />
            <div className="brand-spin absolute inset-0 h-16 w-16 rounded-full border-2 border-transparent border-t-[#0b4f6c] border-r-[#0ea5a4]" />
            <img
              src="/textiles.png"
              alt="Eurotextiles"
              className="absolute h-8 w-auto max-w-[44px] object-contain"
            />
          </div>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <p className="text-sm font-semibold tracking-tight text-slate-700 dark:text-slate-200">
              {message}
            </p>
            <div className="h-1 w-32 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div className="brand-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-[#0b4f6c] via-[#0ea5a4] to-[#0b4f6c]" />
            </div>
          </div>
        </div>

        <style>{`
          @keyframes brandSpin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes brandShimmer {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(220%); }
          }
          .brand-spin {
            animation: brandSpin 1.1s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          }
          .brand-shimmer {
            animation: brandShimmer 1.35s ease-in-out infinite;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-sky-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-[#071f2b] px-4">
      {/* Subtle architectural background grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.12]"
        style={{
          backgroundImage:
            "radial-gradient(#94a3b8 0.75px, transparent 0.75px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Ambient corner glows matching Eurotextiles navy/teal */}
      <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-cyan-400/15 blur-3xl dark:bg-cyan-500/10" />
      <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-[#0b4f6c]/10 blur-3xl dark:bg-[#0b4f6c]/20" />

      {/* Centered frosted brand card */}
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-200/70 bg-white/80 px-8 py-10 shadow-[0_24px_60px_-20px_rgba(11,79,108,0.16)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/75 dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
        {/* Top accent hairline */}
        <div className="absolute inset-x-10 top-0 h-[2px] rounded-b-full bg-gradient-to-r from-transparent via-[#0ea5a4] to-transparent opacity-70" />

        {/* Animated logo emblem */}
        <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
          <div className="brand-pulse absolute inset-0 rounded-full bg-gradient-to-tr from-[#0b4f6c]/10 to-[#0ea5a4]/15" />
          <div className="absolute inset-0 rounded-full border border-slate-200/80 dark:border-slate-700/80" />
          <div className="brand-spin absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-[#0b4f6c] border-r-[#0ea5a4]" />
          <div className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-100 dark:bg-slate-950 dark:ring-slate-800">
            <img
              src="/textiles.png"
              alt="Eurotextiles"
              className="h-10 w-auto max-w-[60px] object-contain"
            />
          </div>
        </div>

        {/* Brand name & subtitle */}
        <h1 className="text-lg font-extrabold tracking-[0.14em] text-[#0b4f6c] dark:text-white">
          EUROTEXTILES
        </h1>
        <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
          {subtitle}
        </p>

        {/* Smooth indeterminate progress bar */}
        <div className="mt-7 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div className="brand-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-[#0b4f6c] via-[#0ea5a4] to-[#0b4f6c]" />
        </div>

        {/* Loading status text with subtle animated dots */}
        <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>{message}</span>
          <span className="inline-flex items-center gap-0.5 pt-0.5">
            <span className="brand-dot h-1 w-1 rounded-full bg-[#0ea5a4]" style={{ animationDelay: "0ms" }} />
            <span className="brand-dot h-1 w-1 rounded-full bg-[#0ea5a4]" style={{ animationDelay: "180ms" }} />
            <span className="brand-dot h-1 w-1 rounded-full bg-[#0ea5a4]" style={{ animationDelay: "360ms" }} />
          </span>
        </div>
      </div>

      <style>{`
        @keyframes brandSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes brandShimmer {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(220%); }
        }
        @keyframes brandPulse {
          0%, 100% { transform: scale(1); opacity: 0.65; }
          50% { transform: scale(1.1); opacity: 1; }
        }
        @keyframes brandDot {
          0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
          40% { opacity: 1; transform: translateY(-2px); }
        }
        .brand-spin {
          animation: brandSpin 1.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        .brand-shimmer {
          animation: brandShimmer 1.4s ease-in-out infinite;
        }
        .brand-pulse {
          animation: brandPulse 2.4s ease-in-out infinite;
        }
        .brand-dot {
          animation: brandDot 1.2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
