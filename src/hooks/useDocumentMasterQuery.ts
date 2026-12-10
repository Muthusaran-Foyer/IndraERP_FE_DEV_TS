import { useQuery } from "@tanstack/react-query";
import { documentMasterService } from "@/services/admin/documentMasterService";

export function useDocumentMasterQuery(
  page: number,
  searchQuery: string,
  groupFilter: string,
  entriesPerPage: number
) {
  return useQuery({
    queryKey: ["documentMaster", { page, searchQuery, groupFilter, entriesPerPage }],
    queryFn: () => documentMasterService.getDocumentSetup(page, searchQuery, groupFilter, entriesPerPage),
    placeholderData: (previousData) => previousData, // Smooth pagination transitions in TanStack Query v5
  });
}
