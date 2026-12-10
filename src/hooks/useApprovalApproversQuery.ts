import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useApprovalApproversQuery(page: number, searchQuery: string, entriesPerPage: number) {
    return useQuery({
        queryKey: ['approvalApproversPaginated', { page, searchQuery, entriesPerPage }],
        queryFn: () => workflowService.getApprovalApproversPaginated(page, searchQuery, entriesPerPage),
        placeholderData: (previousData) => previousData,
    });
}
