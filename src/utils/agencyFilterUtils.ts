import { format } from 'date-fns';

/**
 * Formats a Date or string into YYYY-MM-DD for date input/filter comparison.
 */
export const formatFilterDateValue = (val?: string | Date | null): string => {
  if (!val) return '';
  if (val instanceof Date) {
    return !isNaN(val.getTime()) ? format(val, 'yyyy-MM-dd') : '';
  }
  const str = String(val).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  return !isNaN(parsed.getTime()) ? format(parsed, 'yyyy-MM-dd') : '';
};

/**
 * Checks whether a filter entry represents an active user selection.
 */
export const isFilterValueActive = (val: unknown): boolean => {
  if (val === undefined || val === null) return false;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    return normalized !== '' && normalized !== 'all';
  }
  if (typeof val === 'number') {
    return !isNaN(val);
  }
  if (Array.isArray(val)) {
    return val.length > 0;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return Boolean(
      (typeof obj.startDate === 'string' ? obj.startDate.trim() : obj.startDate) ||
        (typeof obj.endDate === 'string' ? obj.endDate.trim() : obj.endDate) ||
        (obj.min !== undefined && obj.min !== null && String(obj.min).trim() !== '') ||
        (obj.max !== undefined && obj.max !== null && String(obj.max).trim() !== '')
    );
  }
  return Boolean(val);
};

/**
 * Counts active filter fields in a filter values map or object.
 */
export const countActiveFilterValues = (values?: Record<string, any> | null): number => {
  if (!values || typeof values !== 'object') return 0;
  return Object.values(values).reduce((count, val) => {
    return count + (isFilterValueActive(val) ? 1 : 0);
  }, 0);
};

