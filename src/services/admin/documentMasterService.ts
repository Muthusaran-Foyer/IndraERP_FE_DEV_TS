import { apiClient } from '@/lib/api-client';

export interface ApiDocument {
  id?: number;
  autogen_formgroup?: string | null;
  autogen_formname: string | null;
  autogen_type?: string | null;
  autogen_prefix: string | null;
  autogen_suffix?: string | null;
  doc_length?: number | null;
  autogen_startno: string | null;
  autogen_endno?: string | null;
  last_generated_no?: string | null;
  next_number_preview?: string | null;
  workflow_status: number;
  com_key?: number;
}

export interface PaginatedApiDocs {
  count: number;
  next: string | null;
  previous: string | null;
  results: ApiDocument[];
}

/**
 * Frontend Live Preview Helper (Client-side Formula)
 * Simulates real-time typing preview before backend submission
 */
export function computeDocumentPreview(
  prefix: string = '',
  totalLength: number = 9,
  lastGeneratedNo?: string | null,
  startNo: string = '1'
): string {
  const cleanPrefix = (prefix || '').trim();
  const padWidth = Math.max(1, totalLength - cleanPrefix.length);

  let nextNum = 1;
  if (lastGeneratedNo && lastGeneratedNo.trim()) {
    const raw = lastGeneratedNo.trim();
    let numStr = '';
    if (cleanPrefix && raw.startsWith(cleanPrefix)) {
      numStr = raw.slice(cleanPrefix.length);
    } else {
      const match = raw.match(/\d+$/);
      numStr = match ? match[0] : '0';
    }
    nextNum = (parseInt(numStr, 10) || 0) + 1;
  } else {
    nextNum = parseInt(startNo || '1', 10) || 1;
  }

  const paddedSeq = String(nextNum).padStart(padWidth, '0');
  return `${cleanPrefix}${paddedSeq}`;
}

export const documentMasterService = {
  getDocumentSetup: async (
    page: number = 1,
    searchQuery: string = '',
    groupFilter: string = 'All',
    entriesPerPage: number = 10
  ): Promise<{ results: ApiDocument[]; count: number }> => {
    // 1. Try modern tbldocumentmastercrud endpoint
    try {
      const res: any = await apiClient.get('/api/adminapp/tbldocumentmastercrud/');
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.results || res?.data || []);
      if (Array.isArray(list) && list.length > 0) {
        let filtered = list;
        if (groupFilter !== 'All') {
          filtered = filtered.filter((d: any) =>
            (d.autogen_formgroup || '').toLowerCase() === groupFilter.toLowerCase()
          );
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          filtered = filtered.filter((d: any) =>
            (d.autogen_formname || '').toLowerCase().includes(q) ||
            (d.autogen_prefix || '').toLowerCase().includes(q) ||
            (d.autogen_formgroup || '').toLowerCase().includes(q) ||
            (d.last_generated_no || '').toLowerCase().includes(q)
          );
        }
        return {
          results: filtered,
          count: filtered.length
        };
      }
    } catch {}

    // 2. Fallbacks to legacy tbldocumentmaster endpoints
    const isClientSide = searchQuery !== '' || groupFilter !== 'All' || entriesPerPage !== 10;
    if (isClientSide) {
      let data: any;
      if (searchQuery !== '') {
        try {
          data = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/search/', {
            params: { search: searchQuery, page }
          });
        } catch {
          data = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/');
        }
      } else if (groupFilter !== 'All') {
        try {
          data = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/filter/', {
            params: { page, autogen_formgroup: groupFilter, formgroup: groupFilter }
          });
        } catch {
          data = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/');
        }
      } else {
        data = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/');
      }

      const results = Array.isArray(data) ? data : (data?.results || []);
      const count = Array.isArray(data) ? data.length : (data?.count || results.length);
      return { results, count };
    } else {
      try {
        const response = await apiClient.get<PaginatedApiDocs>('/api/adminapp/tbldocumentmaster/additional/', {
          params: { page }
        });
        return {
          results: response.results,
          count: response.count
        };
      } catch {
        const fallback = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/');
        const results = Array.isArray(fallback) ? fallback : (fallback?.results || []);
        return { results, count: results.length };
      }
    }
  },

  getDocumentSetupById: async (id: number | string): Promise<ApiDocument> => {
    // 1. Try tbldocumentmastercrud/?id=<ID>
    try {
      const response: any = await apiClient.get('/api/adminapp/tbldocumentmastercrud/', {
        params: { id }
      });
      const data = response?.data !== undefined ? response.data : response;
      const doc = Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);
      if (doc && (doc.id || doc.autogen_formname)) return doc;
    } catch {}

    // 2. Try tbldocumentmastercrud/<ID>/
    try {
      const res: any = await apiClient.get(`/api/adminapp/tbldocumentmastercrud/${id}/`);
      const doc = res?.data || res;
      if (doc && (doc.id || doc.autogen_formname)) return doc;
    } catch {}

    // 3. Try legacy tbldocumentmaster endpoints
    try {
      const response = await apiClient.get<any>(`/api/adminapp/tbldocumentmaster/${id}/`);
      return response?.data || response;
    } catch {
      const filterRes = await apiClient.get<any>(`/api/adminapp/tbldocumentmaster/filter/`, {
        params: { id }
      });
      const results = Array.isArray(filterRes) ? filterRes : (filterRes?.results || filterRes?.data || []);
      if (results.length > 0) return results[0];

      const allDocs = await apiClient.get<any>('/api/adminapp/tbldocumentmaster/');
      const allList = Array.isArray(allDocs) ? allDocs : (allDocs?.results || allDocs?.data || []);
      const matched = allList.find((d: any) => String(d.id) === String(id));
      if (matched) return matched;
      throw new Error('Document setup not found');
    }
  },

  createDocumentSetup: async (data: Partial<ApiDocument>): Promise<ApiDocument> => {
    const payload = {
      autogen_formname: data.autogen_formname,
      autogen_type: data.autogen_type || 'Auto',
      autogen_prefix: (data.autogen_prefix || '').trim().toUpperCase(),
      autogen_suffix: data.autogen_suffix || '',
      doc_length: Number(data.doc_length || 9),
      autogen_startno: String(data.autogen_startno || '1'),
      last_generated_no: data.last_generated_no?.trim() ? data.last_generated_no.trim() : null,
      workflow_status: data.workflow_status !== undefined ? Number(data.workflow_status) : 1,
      com_key: data.com_key || 1,
      ...(data.autogen_formgroup ? { autogen_formgroup: data.autogen_formgroup } : {})
    };

    try {
      return await apiClient.post<ApiDocument>('/api/adminapp/tbldocumentmastercrud/', payload);
    } catch {
      return await apiClient.post<ApiDocument>('/api/adminapp/tbldocumentmaster/', payload);
    }
  },

  updateDocumentSetup: async (id: number | string, data: Partial<ApiDocument>): Promise<ApiDocument> => {
    const payload = {
      id: Number(id),
      autogen_formname: data.autogen_formname,
      autogen_type: data.autogen_type || 'Auto',
      autogen_prefix: (data.autogen_prefix || '').trim().toUpperCase(),
      autogen_suffix: data.autogen_suffix || '',
      doc_length: Number(data.doc_length || 9),
      autogen_startno: String(data.autogen_startno || '1'),
      last_generated_no: data.last_generated_no?.trim() ? data.last_generated_no.trim() : null,
      workflow_status: data.workflow_status !== undefined ? Number(data.workflow_status) : 1,
      com_key: data.com_key || 1,
      ...(data.autogen_formgroup ? { autogen_formgroup: data.autogen_formgroup } : {})
    };

    try {
      return await apiClient.put<ApiDocument>('/api/adminapp/tbldocumentmastercrud/', payload);
    } catch {
      try {
        return await apiClient.put<ApiDocument>(`/api/adminapp/tbldocumentmastercrud/${id}/`, payload);
      } catch {
        return await apiClient.put<ApiDocument>('/api/adminapp/tbldocumentmaster/', payload);
      }
    }
  },

  deleteDocumentSetup: async (id: number | string): Promise<any> => {
    try {
      return await apiClient.delete('/api/adminapp/tbldocumentmastercrud/', {
        params: { id }
      });
    } catch {
      return await apiClient.delete(`/api/adminapp/tbldocumentmastercrud/${id}/`);
    }
  },

  getNextDocumentNumber: async (formNameOrModel: string): Promise<string> => {
    try {
      const res: any = await apiClient.get('/api/adminapp/tbldocumentmaster/preview/', {
        params: { form_name: formNameOrModel }
      });
      const data = res?.data !== undefined ? res.data : res;
      if (data?.code) return String(data.code).trim();
      if (typeof data === 'string' && data.trim()) return data.trim();
    } catch (e) {
      console.warn("Direct preview endpoint failed, falling back to document setup query:", e);
    }

    try {
      // Fallback: Query document master and compute preview locally
      const { results } = await documentMasterService.getDocumentSetup(1, formNameOrModel, 'All', 50);
      const matched = results.find(d => 
        (d.autogen_formname || '').toLowerCase() === formNameOrModel.toLowerCase() ||
        (d.autogen_prefix || '').toLowerCase() === formNameOrModel.toLowerCase()
      ) || results[0];

      if (matched) {
        return computeDocumentPreview(
          matched.autogen_prefix || '',
          matched.doc_length || 9,
          matched.last_generated_no,
          matched.autogen_startno || '1'
        );
      }
    } catch (e) {
      console.error("Fallback document preview failed:", e);
    }

    return '';
  }
};
