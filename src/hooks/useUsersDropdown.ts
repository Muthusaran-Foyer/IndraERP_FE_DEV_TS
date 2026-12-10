import { useQuery } from '@tanstack/react-query';
import { userService, ApiUser } from '@/services/admin/userService';

export function useUsersDropdown() {
  return useQuery<{ results: ApiUser[]; count: number }>({
    queryKey: ['users', 'dropdown'],
    queryFn: () => userService.getUsers(1, '', 'All', 1000),
    staleTime: 10 * 60 * 1000, // 10 minutes cache in React Query
    gcTime: 30 * 60 * 1000,    // 30 minutes garbage collection
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}
