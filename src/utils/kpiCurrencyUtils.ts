import { KPICardItem, KPIResponse } from '@/types/kpi';

export interface DynamicKpiCurrencyOption {
  code: string;
  symbol?: string;
  label: string;
}

const VALUE_CARD_MATCHERS = [
  'order value',
  'total order value',
  'total value',
  'offer value',
  'invoice value',
  'total invoiced',
  'total revenue',
  'total payment',
  'payment value',
  'amount received',
  'total amount received',
  'po value',
  'cumulative value',
  'inward_value',
  'value of inwards',
  'total amount',
];

export const isKpiValueCard = (card: KPICardItem): boolean => {
  const titleLower = (card.title || '').toLowerCase();
  const keyLower = (card.key || '').toLowerCase();
  return (
    VALUE_CARD_MATCHERS.some((m) => titleLower.includes(m) || keyLower.includes(m)) ||
    (Array.isArray(card.currency_breakdown) && card.currency_breakdown.length > 0)
  );
};

/**
 * Extracts dynamic currency options (`All` + currencies returned by the KPI API).
 */
export const getDynamicKpiCurrencyOptions = (
  cards: KPICardItem[] = [],
  metrics?: Partial<KPIResponse> | null
): DynamicKpiCurrencyOption[] => {
  const options: DynamicKpiCurrencyOption[] = [{ code: 'ALL', label: 'All' }];
  const seen = new Set<string>(['ALL']);

  const addCode = (code?: string, symbol?: string) => {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    options.push({
      code: clean,
      symbol: symbol || undefined,
      label: symbol ? `${clean} (${symbol})` : clean,
    });
  };

  cards.forEach((c) => {
    if (Array.isArray(c.currency_breakdown)) {
      c.currency_breakdown.forEach((cb) => addCode(cb.currency, cb.currency_symbol));
    }
  });

  if (Array.isArray(metrics?.currency_breakdown)) {
    metrics.currency_breakdown.forEach((cb) => addCode(cb.currency, cb.currency_symbol));
  }

  if (metrics?.by_currency && typeof metrics.by_currency === 'object') {
    Object.keys(metrics.by_currency).forEach((code) => addCode(code));
  }

  return options;
};

/**
 * Filters value-card currency breakdowns when a specific currency is selected;
 * when `'ALL'` is selected, preserves the full multi-currency breakdown.
 */
export const filterKpiCardsByCurrency = (
  cards: KPICardItem[] = [],
  selectedCurrency: string
): KPICardItem[] => {
  if (!selectedCurrency || selectedCurrency === 'ALL') return cards;

  return cards.map((card) => {
    if (!isKpiValueCard(card) || !Array.isArray(card.currency_breakdown) || card.currency_breakdown.length === 0) {
      return card;
    }

    const matched = card.currency_breakdown.filter(
      (cb) => String(cb.currency || '').toUpperCase() === selectedCurrency.toUpperCase()
    );
    if (matched.length === 0) return card;

    const first = matched[0];
    const count = first.order_count ?? first.count;
    return {
      ...card,
      value: first.formatted_value,
      currency_breakdown: matched,
      subtext: count !== undefined ? `${first.currency} (${count})` : first.currency,
    };
  });
};
