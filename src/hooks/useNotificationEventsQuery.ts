import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useNotificationEventsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['notificationEventsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getNotificationEventsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
