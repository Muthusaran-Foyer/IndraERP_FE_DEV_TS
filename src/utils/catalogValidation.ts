import { toast } from 'sonner';
import { productCatalogService } from '@/services/config/productCatalogService';

export interface CatalogValidityResult {
  isExpired: boolean;
  validityDate?: string;
  formattedDate?: string;
  catalogName?: string;
}

// In-memory cache to avoid redundant API calls for catalog master validity checks
const catalogValidityCache = new Map<string, CatalogValidityResult>();

/**
 * Checks whether a raw date string/object is in the past compared to today.
 */
export function checkCatalogDateExpired(rawDate: any): { isExpired: boolean; formattedDate: string } {
  if (!rawDate) return { isExpired: false, formattedDate: '' };
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return { isExpired: false, formattedDate: '' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(d);
  expiry.setHours(0, 0, 0, 0);

  const isExpired = expiry < today;
  const formattedDate = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  return { isExpired, formattedDate };
}

/**
 * Synchronously checks a catalog option or object for expiration and optionally triggers a toast popup.
 */
export function validateCatalogExpirationSync(catalog: any, showToast = true): CatalogValidityResult {
  if (!catalog) return { isExpired: false };

  const rawDate =
    catalog.validity_date ||
    catalog.valid_until ||
    catalog.valid_date ||
    catalog.pc_validity_date ||
    catalog.pc_valid_date ||
    catalog.raw?.validity_date ||
    catalog.raw?.valid_until ||
    catalog.raw?.valid_date ||
    catalog.raw?.pc_validity_date;

  const catalogName =
    catalog.pc_name ||
    catalog.catalog_name ||
    catalog.name ||
    catalog.label ||
    catalog.raw?.pc_name ||
    catalog.raw?.catalog_name ||
    '';

  if (!rawDate) {
    return { isExpired: false, catalogName };
  }

  const { isExpired, formattedDate } = checkCatalogDateExpired(rawDate);

  if (isExpired && showToast) {
    const namePart = catalogName ? `"${catalogName}" ` : '';
    const datePart = formattedDate ? ` on ${formattedDate}` : '';
    toast.error(`Product catalogue ${namePart}has expired${datePart}. Please check the validation date.`, {
      duration: 6000,
      id: `cat-expired-${catalog.value || catalog.id || catalogName || 'alert'}`
    });
  }

  return {
    isExpired,
    validityDate: rawDate,
    formattedDate,
    catalogName
  };
}

/**
 * Asynchronously checks a catalog by ID (fetching master if validity date is not in dropdown),
 * and triggers an expiration popup message if expired.
 */
export async function validateCatalogById(
  catalogId: string | number,
  catalogName = '',
  showToast = true
): Promise<CatalogValidityResult> {
  if (!catalogId) return { isExpired: false };

  const cacheKey = String(catalogId);
  if (catalogValidityCache.has(cacheKey)) {
    const cached = catalogValidityCache.get(cacheKey)!;
    if (cached.isExpired && showToast) {
      const namePart = (cached.catalogName || catalogName) ? `"${cached.catalogName || catalogName}" ` : '';
      const datePart = cached.formattedDate ? ` on ${cached.formattedDate}` : '';
      toast.error(`Product catalogue ${namePart}has expired${datePart}. Please check the validation date.`, {
        duration: 6000,
        id: `cat-expired-${cacheKey}`
      });
    }
    return cached;
  }

  try {
    const res = await productCatalogService.getCatalogMasterById(catalogId);
    const data = Array.isArray(res?.data) ? res.data[0] : (res?.data || res);
    if (data) {
      const vDate = data.validity_date || data.valid_until || data.valid_date;
      const cName = data.pc_name || data.catalog_name || catalogName;
      const { isExpired, formattedDate } = checkCatalogDateExpired(vDate);

      const result: CatalogValidityResult = {
        isExpired,
        validityDate: vDate,
        formattedDate,
        catalogName: cName
      };

      catalogValidityCache.set(cacheKey, result);

      if (isExpired && showToast) {
        const namePart = cName ? `"${cName}" ` : '';
        const datePart = formattedDate ? ` on ${formattedDate}` : '';
        toast.error(`Product catalogue ${namePart}has expired${datePart}. Please check the validation date.`, {
          duration: 6000,
          id: `cat-expired-${cacheKey}`
        });
      }

      return result;
    }
  } catch (err) {
    console.warn('Failed to fetch catalog master validity:', err);
  }

  return { isExpired: false, catalogName };
}

