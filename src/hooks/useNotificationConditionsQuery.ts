import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useNotificationConditionsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['notificationConditionsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getNotificationConditionsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
