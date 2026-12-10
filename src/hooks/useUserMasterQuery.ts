import { useQuery } from "@tanstack/react-query";
import { userService } from "@/services/admin/userService";

export function useUserMasterQuery(
  page: number,
  searchQuery: string,
  statusFilter: string,
  entriesPerPage: number
) {
  return useQuery({
    queryKey: ["userMaster", { page, searchQuery, statusFilter, entriesPerPage }],
    queryFn: () => userService.getUsers(page, searchQuery, statusFilter, entriesPerPage),
    placeholderData: (previousData) => previousData, // Smooth pagination transitions in TanStack Query v5
  });
}
