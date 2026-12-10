import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useApprovalConditionsQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['approvalConditionsPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getApprovalConditionsPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
