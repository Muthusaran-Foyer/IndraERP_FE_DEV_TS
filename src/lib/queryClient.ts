import { QueryClient, MutationCache } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 15 minutes fresh threshold for general data (huge network stream reduction)
      staleTime: 1000 * 60 * 15,
      // Keep in cache memory for 15 minutes so returning to views is instant and refreshed cleanly
      gcTime: 1000 * 60 * 15,
      refetchOnWindowFocus: false,
      // Refetch on mount when a query is stale or invalidated (e.g., after create/edit/delete on another page).
      // Fresh cached queries within staleTime are still served instantly with no network call.
      refetchOnMount: true,
      refetchOnReconnect: false,
      retry: 1,
    },
    mutations: {
      onSuccess: () => {
        // Automatically reload/invalidate queries when any useMutation succeeds
        queryClient.invalidateQueries();
      },
    },
  },
  mutationCache: new MutationCache({
    onSuccess: () => {
      // Automatically reload/invalidate active and cached queries on any mutation
      queryClient.invalidateQueries();
    },
  }),
});

// Helper options for static/master data lookups (1 hour cache, 2 hours in memory)
export const MASTER_DATA_QUERY_OPTIONS = {
  staleTime: 1000 * 60 * 60, // 1 Hour
  gcTime: 1000 * 60 * 120,   // 2 Hours
  refetchOnWindowFocus: false,
};

// Helper options for live operational data (always fresh)
export const LIVE_DATA_QUERY_OPTIONS = {
  staleTime: 0,
  refetchOnMount: 'always' as const,
};
