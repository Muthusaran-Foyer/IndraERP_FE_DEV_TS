import { useQuery } from '@tanstack/react-query';
import { kpiService } from '@/services/kpiService';
import { BaseKPIRequest, KPICardItem, KPIResponse, KPISlug } from '@/types/kpi';

export function useKPICards(
  slug: KPISlug,
  params: BaseKPIRequest,
  options?: { enabled?: boolean; refetchInterval?: number }
) {
  const query = useQuery<KPIResponse>({
    queryKey: ['kpi-cards', slug, params],
    queryFn: () => kpiService.fetchKPICards(slug, params),
    staleTime: 60 * 1000,
    enabled: options?.enabled !== false,
    refetchInterval: options?.refetchInterval,
  });

  const cards: KPICardItem[] = query.data?.cards || [];

  return {
    ...query,
    cards,
    metrics: query.data || {},
  };
}
