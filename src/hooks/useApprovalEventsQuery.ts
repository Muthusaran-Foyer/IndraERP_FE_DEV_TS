import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useApprovalEventsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['approvalEventsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getApprovalEventsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
