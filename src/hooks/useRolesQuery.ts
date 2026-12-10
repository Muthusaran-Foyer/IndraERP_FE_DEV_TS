import { useQuery } from '@tanstack/react-query';
import { rolesService } from '@/services/admin/rolesService';

export function useRolesQuery(page: number, entriesPerPage: number, searchQuery: string) {
  return useQuery({
    queryKey: ['roles', { page, entriesPerPage, searchQuery }],
    queryFn: () => rolesService.getRoles(page, entriesPerPage, searchQuery),
    placeholderData: (previousData) => previousData,
  });
}
