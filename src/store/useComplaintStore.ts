import { create } from 'zustand';
import { Complaint, ComplaintFilters, CreateComplaintPayload, UpdateComplaintPayload, ComplaintKPI } from '@/types/complaint';
import { complaintService } from '@/services/complaintService';

interface ComplaintState {
  complaints: Complaint[];
  totalRecords: number;
  loading: boolean;
  page: number;
  pageSize: number;
  filters: ComplaintFilters;
  currentComplaint: Complaint | null;
  kpis: ComplaintKPI | null;

  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setFilters: (filters: Partial<ComplaintFilters>) => void;
  fetchComplaints: (forceKpis?: boolean) => Promise<void>;
  fetchKPIs: (force?: boolean) => Promise<ComplaintKPI | null>;
  fetchComplaintById: (id: string | number) => Promise<Complaint | null>;
  addComplaint: (payload: CreateComplaintPayload) => Promise<Complaint>;
  updateComplaint: (id: string | number, payload: UpdateComplaintPayload) => Promise<Complaint>;
  deleteComplaint: (id: string | number) => Promise<void>;
}

export const useComplaintStore = create<ComplaintState>((set, get) => ({
  complaints: [],
  totalRecords: 0,
  loading: false,
  page: 1,
  pageSize: 10,
  filters: {
    searchQuery: '',
    status: 'all',
    priority: 'all',
    category: 'all',
    complaint_type: 'all',
  },
  currentComplaint: null,
  kpis: null,

  setPage: (page) => {
    if (get().page === page) return;
    set({ page });
    get().fetchComplaints(false);
  },

  setPageSize: (pageSize) => {
    if (get().pageSize === pageSize) return;
    set({ pageSize, page: 1 });
    get().fetchComplaints(false);
  },

  setFilters: (newFilters) => {
    const current = get().filters;
    let hasChanged = false;
    for (const key of Object.keys(newFilters) as (keyof ComplaintFilters)[]) {
      if (current[key] !== newFilters[key]) {
        hasChanged = true;
        break;
      }
    }
    if (!hasChanged) return;

    set((state) => ({
      filters: { ...state.filters, ...newFilters },
      page: 1,
    }));
    get().fetchComplaints(false);
  },

  fetchKPIs: async (force = false) => {
    try {
      const data = await complaintService.getKPIs(force);
      set({ kpis: data });
      return data;
    } catch (err) {
      console.error('Failed to fetch KPIs:', err);
      return null;
    }
  },

  fetchComplaints: async (forceKpis = false) => {
    set({ loading: true });
    const { filters } = get();

    // Only fetch KPIs if not yet fetched or forced
    if (forceKpis || !get().kpis) {
      get().fetchKPIs(forceKpis);
    }

    try {
      const response = await complaintService.getComplaints(get().page, get().pageSize, filters);
      
      // If request was aborted by a newer search/filter action, response is null
      if (response === null) {
        return;
      }

      const rawData = Array.isArray(response)
        ? response
        : (Array.isArray(response?.results)
          ? response.results
          : (Array.isArray(response?.data?.results)
            ? response.data.results
            : (Array.isArray(response?.data)
              ? response.data
              : [])));

      const total = response?.count ?? response?.total ?? response?.data?.count ?? rawData.length;

      set({
        complaints: rawData,
        totalRecords: total,
        loading: false,
      });
    } catch (err) {
      console.error('Failed to fetch complaints from API:', err);
      set({
        complaints: [],
        totalRecords: 0,
        loading: false,
      });
    }
  },

  fetchComplaintById: async (id) => {
    try {
      const res = await complaintService.getComplaintById(id);
      if (res) {
        const item = (res as any)?.data || res;
        set({ currentComplaint: item });
        return item;
      }
    } catch (err) {
      console.error(`Failed to fetch complaint by ID ${id}:`, err);
    }
    set({ currentComplaint: null });
    return null;
  },

  addComplaint: async (payload) => {
    set({ loading: true });
    try {
      const created = await complaintService.createComplaint(payload);
      const item = (created as any)?.data || created;
      complaintService.invalidateAllCaches();
      await get().fetchComplaints(true);
      set({ loading: false });
      return item;
    } catch (err) {
      console.error('Failed to create complaint:', err);
      set({ loading: false });
      throw err;
    }
  },

  updateComplaint: async (id, payload) => {
    set({ loading: true });
    try {
      const updated = await complaintService.updateComplaint(id, payload);
      const item = (updated as any)?.data || updated;
      complaintService.invalidateAllCaches();
      await get().fetchComplaints(true);
      set({ loading: false });
      return item;
    } catch (err) {
      console.error(`Failed to update complaint ${id}:`, err);
      set({ loading: false });
      throw err;
    }
  },

  deleteComplaint: async (id) => {
    set({ loading: true });
    try {
      await complaintService.deleteComplaint(id);
      complaintService.invalidateAllCaches();
      await get().fetchComplaints(true);
      set({ loading: false });
    } catch (err) {
      console.error(`Failed to delete complaint ${id}:`, err);
      set({ loading: false });
      throw err;
    }
  },
}));
