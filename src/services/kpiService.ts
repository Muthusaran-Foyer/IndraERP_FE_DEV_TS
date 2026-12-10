import { apiClient } from '@/lib/api-client';
import { BaseKPIRequest, KPIResponse, KPISlug } from '@/types/kpi';

const getComKey = (): string | number | undefined => {
  try {
    const val = localStorage.getItem('com_key') || localStorage.getItem('company_id');
    if (val) return val;
  } catch {
    // ignore
  }
  return undefined;
};

export const kpiService = {
  fetchKPICards: async (
    slug: KPISlug,
    params: BaseKPIRequest
  ): Promise<KPIResponse> => {
    const queryParams: Record<string, any> = {
      business_type: params.business_type,
    };

    const comKey = params.com_key ?? getComKey() ?? 1;
    if (comKey !== undefined && comKey !== null && comKey !== '') {
      queryParams.com_key = comKey;
    }

    if (params.from_date) {
      queryParams.from_date = params.from_date;
    }
    if (params.to_date) {
      queryParams.to_date = params.to_date;
    }
    if (params.currency !== undefined) {
      queryParams.currency = params.currency;
    }

    const response = await apiClient.get<any>(`/api/kpi/${slug}/`, {
      params: queryParams,
    });

    const data = response?.data !== undefined ? response.data : response;
    let cards = data?.cards || data?.data?.cards || response?.cards || (Array.isArray(data) ? data : []);

    // If cards array is not directly provided, convert metrics object to standard KPICardItem[]
    if ((!Array.isArray(cards) || cards.length === 0) && data && typeof data === 'object') {
      const metrics = (data?.data && typeof data.data === 'object' && !Array.isArray(data.data)) ? data.data : data;
      const currencySymbol = params.currency === 'INR' ? '₹' : (params.currency === 'EUR' ? '€' : (params.currency === 'USD' ? '$' : (params.currency || '₹')));

      const candidateCards: KPICardItem[] = [];

      if (metrics.total_payments !== undefined || metrics.total_payment !== undefined || metrics.total_count !== undefined) {
        const val = metrics.total_payments ?? metrics.total_payment ?? metrics.total_count;
        candidateCards.push({
          key: 'total_payments',
          title: 'Total Payments',
          value: String(val),
          raw_value: Number(val) || 0,
          subtext: 'All recorded payments'
        });
      }

      if (metrics.total_amount_received !== undefined || metrics.amount_received !== undefined || metrics.total_received !== undefined || metrics.received_amount !== undefined) {
        const val = metrics.total_amount_received ?? metrics.amount_received ?? metrics.total_received ?? metrics.received_amount;
        const num = Number(val) || 0;
        candidateCards.push({
          key: 'total_amount_received',
          title: 'Total Amount Received',
          value: `${currencySymbol} ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          raw_value: num,
          subtext: 'Payment collections'
        });
      }

      if (metrics.pending_payments !== undefined || metrics.pending_count !== undefined || metrics.pending_payment !== undefined || metrics.pending !== undefined) {
        const val = metrics.pending_payments ?? metrics.pending_count ?? metrics.pending_payment ?? metrics.pending;
        candidateCards.push({
          key: 'pending_payments',
          title: 'Pending Payments',
          value: String(val),
          raw_value: Number(val) || 0,
          subtext: 'Awaiting verification'
        });
      }

      if (metrics.verified_payments !== undefined || metrics.verified_count !== undefined || metrics.verified !== undefined || metrics.received_payments !== undefined) {
        const val = metrics.verified_payments ?? metrics.verified_count ?? metrics.verified ?? metrics.received_payments;
        candidateCards.push({
          key: 'verified_payments',
          title: 'Verified Payments',
          value: String(val),
          raw_value: Number(val) || 0,
          subtext: 'Verified and approved'
        });
      }

      if (candidateCards.length > 0) {
        cards = candidateCards;
      }
    }

    return {
      ...(typeof data === 'object' && !Array.isArray(data) ? data : {}),
      cards: Array.isArray(cards) ? cards : [],
    };
  },
};
