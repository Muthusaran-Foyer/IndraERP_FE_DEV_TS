import { create } from 'zustand';
import { approvalService, ApiApprovalRequest } from '@/services/approvals/approvalService';

interface ApprovalStoreState {
  pendingCount: number;
  isLoading: boolean;
  approvalRequests: ApiApprovalRequest[];
  lastFetchedAt: number | null;
  fetchPendingCount: (force?: boolean) => Promise<void>;
  setPendingCount: (count: number) => void;
  decrementPendingCount: () => void;
}

// Clear any stale persisted localStorage data
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('approval-store');
  } catch (e) {
    // Ignore in SSR
  }
}

// In-flight request deduplication to prevent concurrent duplicate network requests
let inFlightFetch: Promise<void> | null = null;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds freshness TTL unless forced

export const useApprovalStore = create<ApprovalStoreState>()((set, get) => ({
  pendingCount: 0,
  isLoading: false,
  approvalRequests: [],
  lastFetchedAt: null,

  fetchPendingCount: async (force = false) => {
    const now = Date.now();
    const last = get().lastFetchedAt;

    // Skip network request if recently fetched within TTL and not explicitly forced
    if (!force && last && now - last < CACHE_TTL_MS) {
      return;
    }

    // Reuse existing in-flight promise if one is already running
    if (inFlightFetch) {
      return inFlightFetch;
    }

    inFlightFetch = (async () => {
      try {
        set({ isLoading: true });
        const { results, count } = await approvalService.getApprovalRequests(
          { status: 'PENDING' },
          { forceRefresh: force }
        );
        // Group by Auto Generated Code so multiple line items for the same document count as 1
        const seenDocKeys = new Set<string>();
        let uniquePendingCount = 0;
        for (const item of results || []) {
          const status = String(item.status || item.target_object_details?.target_status || 'PENDING').toUpperCase();
          if (status === 'PENDING') {
            const docDetails = item.target_object_details || {};
            const code =
              docDetails.auto_code ||
              docDetails.document_code ||
              docDetails.gi_code ||
              docDetails.d_code ||
              docDetails.sh_code ||
              docDetails.otmi_code ||
              docDetails.po_code ||
              docDetails.q_code ||
              docDetails.e_code ||
              docDetails.yep_code ||
              docDetails.it_code ||
              docDetails.so_code ||
              docDetails.offer_code ||
              docDetails.otoi_code ||
              docDetails.dn_code ||
              docDetails.s_code ||
              docDetails.reconciliation_no ||
              docDetails.adjustment_no ||
              docDetails.document_no;

            const isInternal = typeof code === 'string' && (
              code.toLowerCase().includes('object (') ||
              (code.includes('#') && (
                code.toLowerCase().includes('header') ||
                code.toLowerCase().includes('store') ||
                code.toLowerCase().includes('trading') ||
                code.toLowerCase().includes('quotation') ||
                code.toLowerCase().includes('schedule')
              ))
            );

            const docKey = (!isInternal && code)
              ? `${String(code).trim().toUpperCase()}__${item.workflow?.workflow_name || item.workflow_name || ''}`
              : `REQ_${item.id}`;
            if (!seenDocKeys.has(docKey)) {
              seenDocKeys.add(docKey);
              uniquePendingCount++;
            }
          }
        }
        const liveCount = typeof count === 'number' && count > 0 ? count : uniquePendingCount;

        set((state) => {
          if (
            state.pendingCount === liveCount &&
            !state.isLoading &&
            state.approvalRequests.length === (results || []).length
          ) {
            return { lastFetchedAt: Date.now(), isLoading: false };
          }
          return {
            pendingCount: liveCount,
            approvalRequests: results || [],
            isLoading: false,
            lastFetchedAt: Date.now(),
          };
        });
      } catch (e) {
        console.warn('Failed to fetch pending approvals count:', e);
        set({ isLoading: false });
      } finally {
        inFlightFetch = null;
      }
    })();

    return inFlightFetch;
  },

  setPendingCount: (count: number) => {
    const safeCount = Math.max(0, count);
    set((state) => (state.pendingCount === safeCount ? state : { pendingCount: safeCount }));
  },

  decrementPendingCount: () =>
    set((state) => ({ pendingCount: Math.max(0, state.pendingCount - 1) })),
}));
