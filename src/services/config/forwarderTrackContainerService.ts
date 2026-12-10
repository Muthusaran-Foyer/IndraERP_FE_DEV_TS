import { apiClient } from '@/lib/api-client';
import {
  ForwarderTrackContainer,
  ForwarderFilterParams,
  ForwarderKPIResponse,
  ForwarderDropdownItem,
} from '@/types/forwarderTrackContainer';

export const forwarderTrackContainerService = {
  getForwarders: async (
    page: number = 1,
    searchQuery: string = '',
    forceRefresh: boolean = true
  ): Promise<{ results: ForwarderTrackContainer[]; count: number }> => {
    try {
      let data: any;
      const trimmedSearch = searchQuery.trim();

      if (trimmedSearch !== '') {
        data = await apiClient.get<any>(
          '/api/configapp/tblforwardertrackcontainer/search/',
          {
            params: { page, search: trimmedSearch },
            forceRefresh: true,
            skipCache: true,
          }
        );
      } else {
        data = await apiClient.get<any>(
          '/api/configapp/tblforwardertrackcontainer/additional/',
          {
            params: { page },
            forceRefresh: true,
            skipCache: true,
          }
        );
      }

      const results: ForwarderTrackContainer[] = data?.results || (Array.isArray(data) ? data : []);
      const count: number = typeof data?.count === 'number' ? data.count : results.length;

      return { results, count };
    } catch (error) {
      console.error('Error fetching forwarders:', error);
      return { results: [], count: 0 };
    }
  },

  filterForwarders: async (
    params: ForwarderFilterParams,
    forceRefresh: boolean = true
  ): Promise<{ results: ForwarderTrackContainer[]; count: number }> => {
    try {
      const payload: Record<string, any> = {
        page: params.page || 1,
      };

      if (params.from) payload.from = params.from;
      if (params.to) payload.to = params.to;
      if (params.status && params.status !== 'all') payload.status = params.status;
      if (params.code) payload.code = params.code;
      if (params.search) payload.search = params.search;

      const data = await apiClient.post<any>(
        '/api/configapp/tblforwardertrackcontainer/filter/',
        payload,
        { forceRefresh: true, skipCache: true }
      );

      const results: ForwarderTrackContainer[] = data?.results || (Array.isArray(data) ? data : []);
      const count: number = typeof data?.count === 'number' ? data.count : results.length;

      return { results, count };
    } catch (error) {
      console.error('Error filtering forwarders:', error);
      return { results: [], count: 0 };
    }
  },

  getForwarderById: async (id: number | string): Promise<ForwarderTrackContainer | null> => {
    try {
      const data = await apiClient.get<any>('/api/configapp/tblforwardertrackcontainer/', {
        params: { id },
        forceRefresh: true,
        skipCache: true,
      });
      if (Array.isArray(data)) {
        return data[0] || null;
      }
      return data?.results?.[0] || data || null;
    } catch (error) {
      console.error('Error fetching forwarder by id:', error);
      throw error;
    }
  },

  createForwarder: async (data: Partial<ForwarderTrackContainer>): Promise<ForwarderTrackContainer> => {
    apiClient.clearCache();
    const result = await apiClient.post<ForwarderTrackContainer>(
      '/api/configapp/tblforwardertrackcontainer/',
      data,
      { forceRefresh: true }
    );
    apiClient.clearCache();
    return result;
  },

  updateForwarder: async (
    id: number | string,
    data: Partial<ForwarderTrackContainer>
  ): Promise<ForwarderTrackContainer> => {
    apiClient.clearCache();
    const result = await apiClient.put<ForwarderTrackContainer>(
      '/api/configapp/tblforwardertrackcontainer/',
      {
        ...data,
        id,
      },
      { forceRefresh: true }
    );
    apiClient.clearCache();
    return result;
  },

  deleteForwarder: async (id: number | string): Promise<{ message?: string }> => {
    apiClient.clearCache();
    const result = await apiClient.delete<any>('/api/configapp/tblforwardertrackcontainer/', {
      params: { id },
      forceRefresh: true,
    });
    apiClient.clearCache();
    return result;
  },

  getKPIs: async (forceRefresh: boolean = true): Promise<ForwarderKPIResponse> => {
    try {
      const data = await apiClient.get<ForwarderKPIResponse>(
        '/api/configapp/tblforwardertrackcontainer/kpi/',
        { forceRefresh: true, skipCache: true }
      );
      return {
        total_forwarders: data?.total_forwarders || 0,
        active_forwarders: data?.active_forwarders || 0,
        inactive_forwarders: data?.inactive_forwarders || 0,
      };
    } catch (error) {
      console.error('Error fetching forwarder KPIs:', error);
      return {
        total_forwarders: 0,
        active_forwarders: 0,
        inactive_forwarders: 0,
      };
    }
  },

  getDropdown: async (params?: {
    status?: boolean;
    search?: string;
  }): Promise<ForwarderDropdownItem[]> => {
    try {
      const data = await apiClient.get<ForwarderDropdownItem[]>(
        '/api/configapp/tblforwardertrackcontainer/dropdown/',
        { params, forceRefresh: true, skipCache: true }
      );
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error fetching forwarder dropdown:', error);
      return [];
    }
  },

  exportExcel: async (params?: {
    search?: string;
    from?: string;
    to?: string;
  }): Promise<void> => {
    try {
      const response = await fetch(
        `/api/configapp/tblforwardertrackcontainer/export/?${new URLSearchParams(
          (params as any) || {}
        ).toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forwarders_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting forwarders:', error);
      throw error;
    }
  },
};
