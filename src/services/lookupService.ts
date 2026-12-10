import { apiClient } from '@/lib/api-client';

export interface LookupGroupPayload {
  code: string;
  name: string;
  description: string;
  is_system: boolean;
  is_active: boolean;
}

export interface LookupValuePayload {
  group: string | number;
  code: string;
  value_display: string;
  value_extra: string;
  sort_order: number;
  is_active: boolean;
}

// In-memory cache & request deduplication for lookup values (5 min TTL)
const lookupCache = new Map<string, { data: any; expiry: number }>();
const inFlightLookupRequests = new Map<string, Promise<any>>();

export const lookupService = {
  clearCache: (group?: string | number) => {
    if (group) {
      lookupCache.delete(`lookup_${String(group).toUpperCase()}`);
    } else {
      lookupCache.clear();
    }
    inFlightLookupRequests.clear();
  },

  getGroups: async (params: any) => {
    const response = await apiClient.get<any>('/api/work-management/lookup-groups/', { params });
    return response;
  },
  createGroup: async (payload: LookupGroupPayload) => {
    const response = await apiClient.post<any>('/api/work-management/lookup-groups/', payload);
    lookupService.clearCache();
    return response;
  },
  updateGroup: async (id: string | number, payload: LookupGroupPayload) => {
    const response = await apiClient.put<any>(`/api/work-management/lookup-groups/${id}/`, payload);
    lookupService.clearCache();
    return response;
  },
  deleteGroup: async (id: string | number) => {
    const response = await apiClient.delete<any>(`/api/work-management/lookup-groups/${id}/`, { params: { id } });
    lookupService.clearCache();
    return response;
  },

  getValues: async (params: any) => {
    const response = await apiClient.get<any>('/api/work-management/lookup-values/', { params });
    return response;
  },
  createValue: async (payload: LookupValuePayload) => {
    const response = await apiClient.post<any>('/api/work-management/lookup-values/', payload);
    lookupService.clearCache(payload.group);
    return response;
  },
  updateValue: async (id: string | number, payload: LookupValuePayload) => {
    const response = await apiClient.put<any>(`/api/work-management/lookup-values/${id}/`, payload);
    lookupService.clearCache(payload.group);
    return response;
  },
  deleteValue: async (id: string | number) => {
    const response = await apiClient.delete<any>(`/api/work-management/lookup-values/${id}/`, { params: { id } });
    lookupService.clearCache();
    return response;
  },

  getByGroup: async (groupIdentifier: string | number, forceRefresh: boolean = false) => {
    const key = `lookup_${String(groupIdentifier).toUpperCase()}`;
    if (forceRefresh) {
      lookupCache.delete(key);
    }
    const cached = lookupCache.get(key);
    if (cached && Date.now() < cached.expiry) {
      return cached.data;
    }
    if (inFlightLookupRequests.has(key)) {
      return inFlightLookupRequests.get(key);
    }

    const promise = apiClient.get<any>(`/api/work-management/lookup-values/by-group/${groupIdentifier}/`)
      .then((data) => {
        lookupCache.set(key, { data, expiry: Date.now() + 5 * 60 * 1000 });
        inFlightLookupRequests.delete(key);
        return data;
      })
      .catch((err) => {
        inFlightLookupRequests.delete(key);
        throw err;
      });

    inFlightLookupRequests.set(key, promise);
    return promise;
  },
};
