import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useNotificationRecipientsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['notificationRecipientsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getNotificationRecipientsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
