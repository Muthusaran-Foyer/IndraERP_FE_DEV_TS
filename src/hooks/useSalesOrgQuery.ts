import { useQuery } from "@tanstack/react-query";
import { salesOrgService } from "@/services/config/salesOrgService";

export function useSalesOrgQuery(
  page: number,
  searchQuery: string,
  typeFilter: string,
  entriesPerPage: number
) {
  return useQuery({
    queryKey: ["salesOrgs", { page, searchQuery, typeFilter, entriesPerPage }],
    queryFn: () => salesOrgService.getSalesOrgs(page, searchQuery, typeFilter, entriesPerPage),
    placeholderData: (previousData) => previousData,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}
