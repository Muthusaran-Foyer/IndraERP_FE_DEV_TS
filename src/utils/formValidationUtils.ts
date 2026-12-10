import React from 'react';
import { toast } from 'sonner';

/**
 * Blocks typing negative or exponent characters ('-', '+', 'e', 'E') in numeric inputs.
 */
export const blockNegativeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === '-' || e.key === 'Minus' || e.key === '+' || e.key === 'e' || e.key === 'E') {
    e.preventDefault();
  }
};

/**
 * Blocks pasting negative values into numeric inputs.
 */
export const handlePastePositiveOnly = (e: React.ClipboardEvent<HTMLInputElement>) => {
  const pastedData = e.clipboardData.getData('text');
  if (pastedData.includes('-') || (pastedData.trim() !== '' && !isNaN(Number(pastedData)) && Number(pastedData) < 0)) {
    e.preventDefault();
    toast.error('Negative numbers are not allowed');
  }
};

/**
 * Helper to compute available product options for a given row index by excluding
 * products already selected in any other row, while preserving the current row's selection.
 */
export const filterAvailableProducts = <T extends { value: string | number; [key: string]: any }>(
  allProducts: T[],
  allItems: any[],
  currentRowIndex: number,
  itemKey: string = 'articleNo'
): T[] => {
  const currentVal = String(allItems[currentRowIndex]?.[itemKey] ?? '').trim();
  const otherSelectedIds = new Set<string>();

  allItems.forEach((it, idx) => {
    if (idx !== currentRowIndex) {
      const val = String(it?.[itemKey] ?? '').trim();
      if (val && val !== 'undefined' && val !== 'null' && val !== '0') {
        otherSelectedIds.add(val.toLowerCase());
      }
    }
  });

  return allProducts.filter((p) => {
    const pVal = String(p.value).trim().toLowerCase();
    if (pVal === currentVal.toLowerCase()) return true;
    return !otherSelectedIds.has(pVal);
  });
};

