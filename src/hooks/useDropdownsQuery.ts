import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';

export function useDropdownsQuery() {
  return useQuery({
    queryKey: ['dropdowns', 'all'],
    queryFn: async () => {
      const [
        spRes,
        compRes,
        prodRes,
        ptRes,
        catRes,
        curRes,
        uomRes
      ] = await Promise.all([
        dropdownService.getSalesPersons(),
        dropdownService.getCompanies(),
        dropdownService.getProducts(),
        dropdownService.getPaymentTerms(),
        dropdownService.getCatalogues(),
        dropdownService.getCurrencies(),
        dropdownService.getUomDropdown()
      ]);

      return {
        spRes,
        compRes,
        prodRes,
        ptRes,
        catRes,
        curRes,
        uomRes
      };
    },
    staleTime: 1000 * 60 * 15, // Cache for 15 minutes
    gcTime: 1000 * 60 * 15,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}
