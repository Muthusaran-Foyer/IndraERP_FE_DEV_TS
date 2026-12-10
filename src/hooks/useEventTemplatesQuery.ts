import { useQuery } from '@tanstack/react-query';
import { workflowService, ApiNotificationTemplate } from '@/services/admin/workflowService';

export const useEventTemplatesQuery = (eventId?: number | string) => {
    const numEventId = Number(eventId);
    return useQuery<ApiNotificationTemplate[]>({
        queryKey: ['notification-templates-by-event', numEventId],
        queryFn: () => workflowService.getTemplatesByEvent(numEventId),
        enabled: Boolean(numEventId && numEventId > 0),
        staleTime: 5 * 60 * 1000,
    });
};
