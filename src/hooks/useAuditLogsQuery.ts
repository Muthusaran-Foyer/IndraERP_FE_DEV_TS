import { useQuery } from '@tanstack/react-query';
import { auditLogService } from '@/services/auditLogService';

export const useAuditLogsQuery = (objectRepr?: string) => {
  return useQuery({
    queryKey: ['auditLogs', objectRepr],
    queryFn: () => auditLogService.getAuditLogsByObjectRepr(objectRepr!),
    enabled: !!objectRepr,
  });
};
