import { apiClient } from '@/lib/api-client';

export interface ApiUser {
  id: number;
  username: string;
  password?: string;
  email: string | null;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  designation: string | null;
  user_phone?: string | null;
  is_active?: boolean;
  role?: number;
  user_code?: string | null;
  organization_id?: number | null;
  password_update_date?: string | null;
  user_street?: string | null;
  user_city?: string | null;
  user_state?: string | null;
  user_zip?: string | null;
  user_country?: string | null;
  user_mobile?: string | null;
  user_fax?: string | null;
  user_remarks?: string | null;
  mac_address?: string | null;
  mac_authentication?: boolean;
  machine_name?: string | null;
  ipaddress?: string | null;
  salesperson?: string | null;
  com_key?: number | null;
  user_module?: string | null;
  code?: string | null;
  no_price?: boolean;
  user_appmode?: string | null;
  user_theme?: string | null;
  user_notification_tone?: string | null;
}

export interface PaginatedApiUsers {
  count: number;
  next: string | null;
  previous: string | null;
  results: ApiUser[];
}

// Request deduplication & in-memory caching to eliminate redundant /user/ calls
const inFlightRequests = new Map<string, Promise<any>>();
const cacheStore = new Map<string, { data: any; expiry: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes cache

function getCachedOrFetch<T>(key: string, fetcher: () => Promise<T>, ttl: number = CACHE_TTL_MS): Promise<T> {
  const cached = cacheStore.get(key);
  if (cached && Date.now() < cached.expiry) {
    return Promise.resolve(cached.data as T);
  }

  const inFlight = inFlightRequests.get(key);
  if (inFlight) {
    return inFlight as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      cacheStore.set(key, { data: result, expiry: Date.now() + ttl });
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export const userService = {
  clearUserCache: () => {
    cacheStore.clear();
    inFlightRequests.clear();
  },

  getUsers: async (
    page: number,
    searchQuery: string,
    statusFilter: string,
    entriesPerPage: number
  ): Promise<{ results: ApiUser[]; count: number }> => {
    const cacheKey = `users_${page}_${searchQuery}_${statusFilter}_${entriesPerPage}`;

    return getCachedOrFetch(cacheKey, async () => {
      // Determine whether to use client-side or server-side mode
      const isClientSide = searchQuery !== '' || statusFilter !== 'All' || entriesPerPage !== 10;

      if (isClientSide) {
        let results: ApiUser[] = [];
        if (searchQuery !== '') {
          // Fetch matching search results from backend (no pagination on backend)
          const response = await apiClient.get<any>('/api/auth/user/search/', {
            params: { search: searchQuery }
          });
          results = response?.data || response?.results || (Array.isArray(response) ? response : []);
        } else {
          // Fetch all users to filter/paginate client-side
          const response = await apiClient.get<any>('/api/auth/user/');
          results = response?.data || response?.results || (Array.isArray(response) ? response : []);
        }
        return { results, count: results.length };
      } else {
        // Default view: fetch paginated from backend
        const response = await apiClient.get<any>('/api/auth/user/additional/', {
          params: { page, page_size: entriesPerPage }
        });
        const results = response?.results || response?.data?.results || response?.data || (Array.isArray(response) ? response : []);
        return {
          results,
          count: response?.count || response?.data?.count || results.length || 0
        };
      }
    });
  },

  getUserById: async (id: string | number): Promise<ApiUser> => {
    if (!id || id === 'undefined' || id === 'null') {
      return null as any;
    }
    const cacheKey = `user_id_${id}`;
    return getCachedOrFetch(cacheKey, async () => {
      try {
        const response = await apiClient.get<any>('/api/auth/user/', {
          params: { id }
        });
        if (response && response.success && response.data) {
          return response.data;
        } else if (response && response.data) {
          return response.data; // fallback if success flag is missing
        } else if (response && response.id) {
          return response; // fallback if it returns directly
        }
        return null as any;
      } catch (err) {
        console.warn(`Failed to fetch user by id ${id}:`, err);
        return null as any;
      }
    });
  },

  createUser: async (payload: any): Promise<any> => {
    userService.clearUserCache();
    const response = await apiClient.post<any>('/api/auth/user/', payload);
    return response;
  },

  updateUser: async (payload: any): Promise<any> => {
    userService.clearUserCache();
    const response = await apiClient.put<any>('/api/auth/user/', payload);
    return response;
  }
};
