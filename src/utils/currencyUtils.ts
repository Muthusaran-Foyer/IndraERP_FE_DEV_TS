export const resolveCurrencyCode = (val: any): string => {
  if (!val && val !== 0) return 'EUR';
  if (typeof val === 'object' && val !== null) {
    const code = (val.currency_code || val.code || val.currency_name || val.name || val.symbol || '').toUpperCase();
    if (code) return resolveCurrencyCode(code);
    if (val.id || val.value) return resolveCurrencyCode(val.id || val.value);
  }
  const str = String(val).trim().toUpperCase();
  switch (str) {
    case '1':
    case '1.0':
    case '001':
    case 'INR':
    case '₹':
      return 'INR';
    case '2':
    case '2.0':
    case '002':
    case 'USD':
    case '$':
      return 'USD';
    case '3':
    case '3.0':
    case '003':
    case 'EUR':
    case 'EURO':
    case '€':
      return 'EUR';
    case '4':
    case '4.0':
    case '004':
    case 'GBP':
    case '£':
      return 'GBP';
    case '5':
    case '5.0':
    case '005':
    case 'AED':
      return 'AED';
    case '6':
    case '6.0':
    case '006':
    case 'SAR':
      return 'SAR';
    default:
      if (str.includes('EURO') || str.includes('EUR') || str === '€') return 'EUR';
      if (str.includes('RUPEE') || str.includes('INR') || str === '₹') return 'INR';
      if (str.includes('DOLLAR') || str.includes('USD') || str === '$') return 'USD';
      if (str.includes('POUND') || str.includes('GBP') || str === '£') return 'GBP';
      return str || 'EUR';
  }
};

export const getCurrencySymbol = (currency: any, currenciesList?: any[]): string => {
  if (!currency && currency !== 0) return '€';

  // If currency is an object
  if (typeof currency === 'object' && currency !== null) {
    if (currency.symbol || currency.currency_symbol) {
      return (currency.symbol || currency.currency_symbol).trim();
    }
    const code = (currency.code || currency.currency_code || currency.name || currency.currency_name || currency.label || '').toUpperCase();
    if (code) {
      const sym = getCurrencySymbolByCodeOrId(code);
      if (sym) return sym;
    }
    if (currency.id || currency.value) return getCurrencySymbolByCodeOrId(currency.id || currency.value);
  }

  // Normalize float/numeric IDs (e.g. 3.0 or "3.0" -> "3")
  const rawNum = typeof currency === 'number' || (typeof currency === 'string' && currency.trim() !== '') ? Number(currency) : NaN;
  const normalizedCurrency = Number.isFinite(rawNum) ? String(Math.trunc(rawNum)) : String(currency).trim();

  // If currenciesList is passed, try matching
  if (currenciesList && Array.isArray(currenciesList) && currenciesList.length > 0) {
    const matched = currenciesList.find((c: any) => 
      String(c.id) === normalizedCurrency ||
      String(c.value) === normalizedCurrency ||
      String(c.currency_code || c.code || '').toUpperCase() === normalizedCurrency.toUpperCase() ||
      String(c.currency_name || c.name || c.label || '').toUpperCase() === normalizedCurrency.toUpperCase()
    );
    if (matched) {
      if (matched.symbol || matched.currency_symbol) return (matched.symbol || matched.currency_symbol).trim();
      const code = (matched.currency_code || matched.code || matched.currency_name || matched.name || matched.label || '').toUpperCase();
      if (code) {
        const sym = getCurrencySymbolByCodeOrId(code);
        if (sym) return sym;
      }
    }
  }

  return getCurrencySymbolByCodeOrId(currency);
};

const getCurrencySymbolByCodeOrId = (val: any): string => {
  if (val == null) return '€';
  const str = String(val).trim().toUpperCase();

  switch (str) {
    case '1':
    case '1.0':
    case '001':
    case 'INR':
    case 'RUPEE':
    case 'INDIAN RUPEE':
    case 'INDIAN RUPEES':
    case '₹':
      return '₹';
    case '2':
    case '2.0':
    case '002':
    case 'USD':
    case 'US DOLLAR':
    case 'DOLLAR':
    case '$':
      return '$';
    case '3':
    case '3.0':
    case '003':
    case 'EUR':
    case 'EURO':
    case '€':
      return '€';
    case '4':
    case '4.0':
    case '004':
    case 'GBP':
    case 'POUND':
    case 'UK POUND':
    case 'BRITISH POUND':
    case 'STERLING':
    case '£':
      return '£';
    case '5':
    case '5.0':
    case '005':
    case 'AED':
    case 'DIRHAM':
    case 'UAE DIRHAM':
      return 'AED ';
    case '6':
    case '6.0':
    case '006':
    case 'SAR':
    case 'RIYAL':
    case 'SAUDI RIYAL':
      return 'SAR ';
    case '7':
    case '7.0':
    case '007':
    case 'CAD':
    case 'CANADIAN DOLLAR':
      return 'CA$';
    case '8':
    case '8.0':
    case '008':
    case 'AUD':
    case 'AUSTRALIAN DOLLAR':
      return 'A$';
    case '9':
    case '9.0':
    case '009':
    case 'JPY':
    case 'YEN':
    case 'JAPANESE YEN':
    case '¥':
      return '¥';
    case '10':
    case '10.0':
    case '010':
    case 'CNY':
    case 'YUAN':
    case 'CHINESE YUAN':
      return '¥';
    default:
      if (str.includes('EURO') || str.includes('EUR') || str === '€') return '€';
      if (str.includes('RUPEE') || str.includes('INR') || str === '₹') return '₹';
      if (str.includes('DOLLAR') || str.includes('USD') || str === '$') return '$';
      if (str.includes('POUND') || str.includes('GBP') || str.includes('STERLING') || str === '£') return '£';
      if (str.includes('DIRHAM') || str.includes('AED')) return 'AED ';
      if (str.includes('RIYAL') || str.includes('SAR')) return 'SAR ';
      if (str.length > 0 && isNaN(Number(str))) {
        return str.length <= 4 ? str : '€';
      }
      return '€';
  }
};

/**
 * Formats a numeric or string amount following the standard monetary number format:
 * uses comma (,) for thousands grouping and dot (.) as decimal separator.
 * E.g., 100 -> "100.00", 1250.5 -> "1,250.50", 92074.5 -> "92,074.50"
 */
export function formatAmount(
  value: number | string | null | undefined,
  decimals: number = 2
): string {
  if (value === null || value === undefined || value === '') return '0.00';
  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else {
    let str = String(value).trim();
    // If format is European (e.g. 1.250,50 or 100,00), convert to standard decimal dot
    if (/^\d{1,3}(\.\d{3})*,\d+$/.test(str) || /^\d+,\d+$/.test(str)) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
    num = parseFloat(str);
  }
  if (isNaN(num)) return '0.00';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Formats an amount with its currency symbol.
 * E.g., formatCurrencyAmount(1250.5, 'USD') -> "$ 1,250.50"
 */
export function formatCurrencyAmount(
  value: number | string | null | undefined,
  currency?: any,
  decimals: number = 2
): string {
  const formatted = formatAmount(value, decimals);
  const symbol = getCurrencySymbol(currency);
  return `${symbol} ${formatted}`;
}

// Attach to getCurrencySymbol for resilient fallback in cached environments
try {
  (getCurrencySymbol as any).formatAmount = formatAmount;
  (getCurrencySymbol as any).formatCurrencyAmount = formatCurrencyAmount;
} catch {
  // Ignore in frozen environments
}

export default {
  getCurrencySymbol,
  formatAmount,
  formatCurrencyAmount,
};

