import { useQuery } from '@tanstack/react-query';
import { workflowService } from '@/services/admin/workflowService';

export function useWorkflowsQuery(page: number, searchQuery: string, entriesPerPage: number, workflowType?: string) {
    return useQuery({
        queryKey: ['workflows', { page, searchQuery, entriesPerPage, workflowType }],
        queryFn: () => workflowService.getWorkflows(page, searchQuery, entriesPerPage, workflowType),
        placeholderData: (previousData) => previousData,
    });
}
