import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useNotificationLogsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['notificationLogsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getNotificationLogsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
