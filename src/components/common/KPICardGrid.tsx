import React from 'react';
import { KPICardItem } from '@/types/kpi';
import {
  FileText,
  CheckCircle,
  Clock,
  Users,
  ShoppingBag,
  TrendingUp,
  Truck,
  Ship,
  FileCheck,
  CreditCard,
  Package,
  Layers,
  ArrowRightLeft,
  Percent,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface KPICardGridProps {
  cards?: KPICardItem[];
  isLoading?: boolean;
  className?: string;
  renderCardHeaderRight?: (card: KPICardItem, index: number) => React.ReactNode;
}

const getCardIcon = (key: string = '', title: string = '', index: number = 0) => {
  const normalized = `${key} ${title}`.toLowerCase();

  if (normalized.includes('order') || normalized.includes('po')) return ShoppingBag;
  if (normalized.includes('offer') || normalized.includes('quote') || normalized.includes('proposal')) return FileText;
  if (normalized.includes('enquir') || normalized.includes('lead')) return FileText;
  if (normalized.includes('shipment') || normalized.includes('mother vessel') || normalized.includes('vessel')) return Ship;
  if (normalized.includes('schedule') || normalized.includes('dispatch') || normalized.includes('transit')) return Truck;
  if (normalized.includes('payment') || normalized.includes('debit') || normalized.includes('amount') || normalized.includes('value')) return CreditCard;
  if (normalized.includes('transfer') || normalized.includes('inward')) return ArrowRightLeft;
  if (normalized.includes('supplier') || normalized.includes('customer') || normalized.includes('client') || normalized.includes('receiver')) return Users;
  if (normalized.includes('rate') || normalized.includes('percentage') || normalized.includes('percent')) return Percent;
  if (normalized.includes('pending') || normalized.includes('expiring')) return Clock;
  if (normalized.includes('success') || normalized.includes('convert') || normalized.includes('received') || normalized.includes('completed')) return CheckCircle;
  if (normalized.includes('price') || normalized.includes('pack')) return Package;

  const fallbackIcons = [FileText, TrendingUp, Clock, Users];
  return fallbackIcons[index % fallbackIcons.length] || Sparkles;
};

const getBadgeTheme = (index: number) => {
  const themes = [
    {
      iconBg: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
      accentColor: 'stroke-blue-500',
    },
    {
      iconBg: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
      accentColor: 'stroke-emerald-500',
    },
    {
      iconBg: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
      accentColor: 'stroke-amber-500',
    },
    {
      iconBg: 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
      accentColor: 'stroke-purple-500',
    },
  ];
  return themes[index % themes.length];
};

const getValueTypography = (val: string | number | undefined | null) => {
  const str = String(val ?? '').trim();
  const len = str.length;

  // Short metric numbers or compact currencies (e.g. 3, 1, 100, $12k)
  if (len <= 8) {
    return 'text-2xl font-black tracking-tight leading-none';
  }
  // Medium numbers or short codes (e.g. ₹12,450.00, EUR 1.5M, PO-1029)
  if (len <= 15) {
    return 'text-xl font-extrabold tracking-tight leading-tight line-clamp-1';
  }
  // Short/medium company names or phrases (e.g. Comazo Garments)
  if (len <= 25) {
    return 'text-base font-bold tracking-tight leading-snug line-clamp-2 break-words';
  }
  // Long customer or supplier names (e.g. AAA LEAD--- Comazo Garments Private Limited)
  return 'text-[13px] font-bold tracking-tight leading-snug line-clamp-2 break-words';
};

export const KPICardGrid: React.FC<KPICardGridProps> = ({
  cards = [],
  isLoading = false,
  className,
  renderCardHeaderRight,
}) => {
  if (isLoading) {
    return (
      <div className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4", className)}>
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-28 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm animate-pulse flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800" />
              <div className="w-24 h-4 bg-slate-100 dark:bg-slate-800 rounded" />
            </div>
            <div className="w-32 h-7 bg-slate-200 dark:bg-slate-700 rounded" />
            <div className="w-20 h-3 bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!cards || cards.length === 0) {
    return null;
  }

  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4", className)}>
      {cards.map((card, index) => {
        const IconComponent = getCardIcon(card.key, card.title, index);
        const theme = getBadgeTheme(index);

        return (
          <div
            key={card.key || `kpi-card-${index}`}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between min-h-[124px] h-full"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={cn("p-2 rounded-xl shrink-0", theme.iconBg)}>
                  <IconComponent className="w-4 h-4" />
                </div>
                <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300 truncate" title={card.title}>
                  {card.title}
                </span>
              </div>
              {renderCardHeaderRight && renderCardHeaderRight(card, index) ? (
                <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                  {renderCardHeaderRight(card, index)}
                </div>
              ) : (
                card.percentage !== undefined && card.percentage !== null && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shrink-0">
                    {card.percentage}%
                  </span>
                )
              )}
            </div>

            <div className="my-2 flex items-center justify-between gap-2 min-h-[42px]">
              {Array.isArray(card.currency_breakdown) && card.currency_breakdown.length > 1 ? (
                <div className="flex flex-col gap-1 min-w-0 flex-1" title={String(card.value || '')}>
                  {card.currency_breakdown.map((cb) => {
                    const itemCount = cb.order_count ?? cb.count;
                    return (
                      <div key={cb.currency} className="flex items-baseline justify-between gap-2 min-w-0">
                        <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight truncate font-mono">
                          {cb.formatted_value}
                        </span>
                        {itemCount !== undefined && (
                          <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                            {cb.currency} ({itemCount})
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  className={cn(
                    "text-slate-900 dark:text-white min-w-0 flex-1",
                    getValueTypography(card.value)
                  )}
                  title={String(card.value || '0')}
                >
                  {card.value || '0'}
                </div>
              )}
              {card.converted_count !== undefined && card.converted_count !== null && (
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0 self-center">
                  ({card.converted_count})
                </span>
              )}
            </div>

            <div className="mt-auto flex items-center justify-between pt-1">
              <span
                className="text-[11px] font-medium text-slate-400 dark:text-slate-500 truncate"
                title={card.subtext || ''}
              >
                {card.subtext || ''}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
