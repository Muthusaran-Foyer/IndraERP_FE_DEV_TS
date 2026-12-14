import { apiClient } from '@/lib/api-client';
import { 
  Complaint, 
  ComplaintFilters, 
  CreateComplaintPayload, 
  UpdateComplaintPayload, 
  ComplaintKPI,
  ComplaintDashboardStats 
} from '@/types/complaint';

// Helper to format Date objects as YYYY-MM-DD using local time (avoids UTC date-shift issues)
function formatLocalDate(d: Date | string): string {
  if (!d) return '';
  if (typeof d === 'string') return d.split('T')[0];
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Resilient API requester: attempts /api/complaint_managementapp/complaints/ first (backend registered prefix)
// and falls back to /api/complaints/ if not found (or vice-versa).
const complaintApi = {
  get: async <T = any>(subPath: string, options?: any): Promise<T> => {
    const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const primary = `/api/complaint_managementapp/complaints${cleanSub}`;
    try {
      return await apiClient.get<T>(primary, options);
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 405) {
        const fallback = `/api/complaints${cleanSub}`;
        return await apiClient.get<T>(fallback, options);
      }
      throw err;
    }
  },
  post: async <T = any>(subPath: string, body?: any, options?: any): Promise<T> => {
    const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const primary = `/api/complaint_managementapp/complaints${cleanSub}`;
    try {
      return await apiClient.post<T>(primary, body, options);
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 405) {
        const fallback = `/api/complaints${cleanSub}`;
        return await apiClient.post<T>(fallback, body, options);
      }
      throw err;
    }
  },
  patch: async <T = any>(subPath: string, body?: any, options?: any): Promise<T> => {
    const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const primary = `/api/complaint_managementapp/complaints${cleanSub}`;
    try {
      return await apiClient.patch<T>(primary, body, options);
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 405) {
        const fallback = `/api/complaints${cleanSub}`;
        return await apiClient.patch<T>(fallback, body, options);
      }
      throw err;
    }
  },
  delete: async <T = any>(subPath: string, options?: any): Promise<T> => {
    const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const primary = `/api/complaint_managementapp/complaints${cleanSub}`;
    try {
      return await apiClient.delete<T>(primary, options);
    } catch (err: any) {
      if (err?.status === 404 || err?.status === 405) {
        const fallback = `/api/complaints${cleanSub}`;
        return await apiClient.delete<T>(fallback, options);
      }
      throw err;
    }
  },
};

// In-memory cache structures to minimize network streaming
let kpiCache: { data: ComplaintKPI; expiry: number } | null = null;
let kpiInFlightPromise: Promise<ComplaintKPI> | null = null;

const dashboardCache = new Map<string, { data: ComplaintDashboardStats; expiry: number }>();
const dashboardInFlight = new Map<string, Promise<ComplaintDashboardStats>>();

let scorecardCache: { data: any[]; expiry: number } | null = null;
let scorecardInFlight: Promise<any[]> | null = null;

let activeComplaintsController: AbortController | null = null;

export const complaintService = {
  // Cache invalidation helpers
  invalidateKpis: () => {
    kpiCache = null;
  },
  invalidateDashboard: () => {
    dashboardCache.clear();
  },
  invalidateScorecard: () => {
    scorecardCache = null;
  },
  invalidateAllCaches: () => {
    kpiCache = null;
    dashboardCache.clear();
    scorecardCache = null;
  },

  getKPIs: async (force = false): Promise<ComplaintKPI> => {
    // 1. Check in-memory cache (valid for 60s)
    if (!force && kpiCache && Date.now() < kpiCache.expiry) {
      return kpiCache.data;
    }

    // 2. Deduplicate simultaneous in-flight requests
    if (kpiInFlightPromise) {
      return kpiInFlightPromise;
    }

    kpiInFlightPromise = (async () => {
      try {
        const response: any = await complaintApi.get('/kpi/');
        const result = response?.data || response;
        const data: ComplaintKPI = {
          total_complaints: Number(result?.total_complaints || 0),
          open: Number(result?.open || 0),
          under_investigation: Number(result?.under_investigation || 0),
          settled_closed: Number(result?.settled_closed || 0),
        };
        kpiCache = { data, expiry: Date.now() + 60 * 1000 };
        return data;
      } catch (error) {
        console.error('Failed to fetch complaint KPIs:', error);
        throw error;
      } finally {
        kpiInFlightPromise = null;
      }
    })();

    return kpiInFlightPromise;
  },

  getComplaints: async (page = 1, pageSize = 10, filters: ComplaintFilters = {}): Promise<any> => {
    // Abort previous in-flight search / pagination request to avoid stale responses & network contention
    if (activeComplaintsController) {
      activeComplaintsController.abort();
    }
    activeComplaintsController = new AbortController();

    try {
      const params: Record<string, any> = {
        page,
        page_size: pageSize,
      };

      if (filters.searchQuery) params.search = filters.searchQuery.trim();
      if (filters.status && filters.status !== 'all') params.status = filters.status;
      if (filters.priority && filters.priority !== 'all') params.priority = filters.priority;
      if (filters.category && filters.category !== 'all') params.category = filters.category;
      if (filters.complaint_type && filters.complaint_type !== 'all') params.complaint_type = filters.complaint_type;
      if (filters.customer && filters.customer !== 'all') params.customer = filters.customer;
      if (filters.supplier && filters.supplier !== 'all') params.supplier = filters.supplier;
      if (filters.dateFrom) {
        params.date_from = formatLocalDate(filters.dateFrom);
      }
      if (filters.dateTo) {
        params.date_to = formatLocalDate(filters.dateTo);
      }

      const subPath =
        filters.assignment_view === 'assigned_to_me'
          ? '/ticket-responsible-person/'
          : filters.assignment_view === 'assigned_by_me'
            ? '/reporting-manager/'
            : '/';

      const response = await complaintApi.get<any>(subPath, { 
        params,
        signal: activeComplaintsController.signal 
      });
      return response;
    } catch (error: any) {
      if (error?.name === 'AbortError' || error?.message?.includes('aborted')) {
        // Silently ignore aborted requests
        return null;
      }
      console.error('Failed to fetch complaints from API:', error);
      throw error;
    } finally {
      activeComplaintsController = null;
    }
  },

  exportComplaints: async (filters: ComplaintFilters = {}, complaintId?: string | number): Promise<Blob> => {
    const params: Record<string, any> = {};

    if (complaintId) {
      params.ids = String(complaintId);
    }
    if (filters.searchQuery) params.search = filters.searchQuery.trim();
    if (filters.status && filters.status !== 'all') params.status = filters.status;
    if (filters.priority && filters.priority !== 'all') params.priority = filters.priority;
    if (filters.category && filters.category !== 'all') params.category = filters.category;
    if (filters.complaint_type && filters.complaint_type !== 'all') params.complaint_type = filters.complaint_type;
    if (filters.customer && filters.customer !== 'all') params.customer = filters.customer;
    if (filters.supplier && filters.supplier !== 'all') params.supplier = filters.supplier;
    if (filters.dateFrom) {
      params.date_from = formatLocalDate(filters.dateFrom);
    }
    if (filters.dateTo) {
      params.date_to = formatLocalDate(filters.dateTo);
    }

    try {
      const response = await complaintApi.get<Blob>('/export/', {
        params,
        responseType: 'blob',
        skipCache: true
      });
      return response;
    } catch (error) {
      console.warn('Backend export endpoint failed, falling back to client CSV generation:', error);

      let list: Complaint[] = [];
      if (complaintId) {
        try {
          const single = await complaintService.getComplaintById(complaintId);
          if (single) list = [single];
        } catch {
          // fallback to getComplaints
        }
      }

      if (list.length === 0) {
        const allResponse = await complaintService.getComplaints(1, 10000, filters);
        list = Array.isArray(allResponse) 
          ? allResponse 
          : allResponse?.results || allResponse?.data?.results || allResponse?.data || [];
        if (complaintId) {
          list = list.filter(c => String(c.id) === String(complaintId));
        }
      }
      
      const escapeVal = (val: any) => {
        if (val === null || val === undefined) return '""';
        let str = String(val).replace(/"/g, '""');
        // Prevent CSV injection for leading formula triggers
        if (/^[=+@-]$/.test(str.charAt(0))) {
          str = `'${str}`;
        }
        return `"${str}"`;
      };

      const headers = [
        'Complaint Date',
        'Complaint No',
        'Customer Name',
        'Customer Code',
        'Supplier Name',
        'Supplier Code',
        'Complaint Type',
        'Order No',
        'Schedule No',
        'Shipment No',
        'Category',
        'Priority',
        'Status',
        'Subject',
        'Description',
        'Supplier Reply',
        'Root Cause',
        'Corrective Action',
        'Closed Date',
        'Remarks',
        'Attachments Count',
        'Attachment Files',
        'Created By',
        'Created At',
        'Updated At'
      ];

      const getCompanyStr = (c: any) => {
        if (!c) return '-';
        if (typeof c === 'string') return c;
        return c.com_name || c.com_displayname || c.name || String(c.id || '-');
      };

      const getCompanyCode = (c: any) => {
        if (!c || typeof c !== 'object') return '-';
        return c.com_code || c.code || '-';
      };

      const getCode = (c: any, field: string, prefix: string) => {
        if (!c) return '-';
        const val = typeof c === 'object' ? (c[field] || c.code || c.label || '') : String(c);
        if (!val || val === '-') return '-';
        return String(val).toUpperCase().startsWith(prefix) ? String(val).toUpperCase() : `${prefix}${val}`;
      };

      const rows = list.map(c => {
        const orderObj = c.complaint_type === 'Agency' ? c.agency_order : (c.complaint_type === 'Store' ? c.store_order : c.trading_order);
        const scheduleObj = c.complaint_type === 'Agency' ? c.agency_schedule : (c.complaint_type === 'Store' ? c.store_schedule : c.trading_schedule);
        const shipmentObj = c.complaint_type === 'Agency' ? c.agency_shipment : (c.complaint_type === 'Store' ? c.store_shipment : c.trading_shipment);

        const attachments = c.complaintattachment || [];
        const fileNames = attachments
          .map((a: any) => a.file_name || (typeof a.file === 'string' ? a.file.split('/').pop() : ''))
          .filter(Boolean)
          .join('; ');

        return [
          c.complaint_date || '-',
          c.complaint_no || '-',
          getCompanyStr(c.customer),
          getCompanyCode(c.customer),
          getCompanyStr(c.supplier),
          getCompanyCode(c.supplier),
          c.complaint_type || '-',
          getCode(orderObj || c.trading_order || c.agency_order || c.store_order, 'so_code', 'ORD'),
          getCode(scheduleObj || c.trading_schedule || c.agency_schedule || c.store_schedule, 'sh_code', 'SCH'),
          getCode(shipmentObj || c.trading_shipment || c.agency_shipment || c.store_shipment, c.complaint_type === 'Store' ? 'd_code' : 's_code', 'SHP'),
          c.category || '-',
          c.priority || '-',
          c.status || '-',
          c.subject || '',
          c.description || '',
          c.supplier_reply || '',
          c.root_cause || '',
          c.corrective_action || '',
          c.closed_date || '',
          c.remarks || '',
          attachments.length,
          fileNames || '-',
          c.created_by_name || (typeof c.created_by === 'object' ? (c.created_by?.first_name || c.created_by?.username) : '-') || '-',
          c.created_at || '-',
          c.updated_at || '-',
        ];
      });

      const csvString = '\uFEFF' + [
        headers.map(escapeVal).join(','),
        ...rows.map(row => row.map(escapeVal).join(','))
      ].join('\r\n');

      return new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    }
  },

  exportCSV: async (filters: ComplaintFilters = {}, complaintId?: string | number): Promise<Blob> => {
    return complaintService.exportComplaints(filters, complaintId);
  },

  getComplaintById: async (id: string | number): Promise<Complaint> => {
    try {
      const response: any = await complaintApi.get<any>(`/${id}/`);
      return response?.data || response;
    } catch (error) {
      console.error(`Failed to fetch complaint ${id}:`, error);
      throw error;
    }
  },

  createComplaint: async (data: CreateComplaintPayload): Promise<Complaint> => {
    try {
      const response: any = await complaintApi.post<any>('/', data);
      complaintService.invalidateAllCaches();
      return response?.data || response;
    } catch (error) {
      console.error('Failed to create complaint:', error);
      throw error;
    }
  },

  updateComplaint: async (id: string | number, data: UpdateComplaintPayload): Promise<Complaint> => {
    try {
      const response: any = await complaintApi.patch<any>(`/${id}/`, data);
      complaintService.invalidateAllCaches();
      return response?.data || response;
    } catch (error) {
      console.error(`Failed to update complaint ${id}:`, error);
      throw error;
    }
  },

  deleteComplaint: async (id: string | number): Promise<void> => {
    try {
      await complaintApi.delete(`/${id}/`);
      complaintService.invalidateAllCaches();
    } catch (error) {
      console.error(`Failed to delete complaint ${id}:`, error);
      throw error;
    }
  },

  // Dropdowns for Order, Schedule, Shipment based on module type and customer ID
  getDropdownOrders: async (type: 'Agency' | 'Trading' | 'Store', customerId?: string | number): Promise<any[]> => {
    try {
      const endpoint = type === 'Store'
        ? '/api/storeapp/dropdown/orders/'
        : '/api/tradingapp/dropdown/customer-trading-orders/';
      const params: Record<string, any> = {
        module_type: type,
      };
      if (customerId) params.customer_id = customerId;
      const res: any = await apiClient.get(endpoint, { params });
      return res?.data || res?.results || (Array.isArray(res) ? res : []);
    } catch (error) {
      console.warn(`Failed to fetch ${type} orders dropdown`, error);
      return [];
    }
  },

  getDropdownSchedules: async (type: 'Agency' | 'Trading' | 'Store', customerId?: string | number): Promise<any[]> => {
    try {
      const endpoint = type === 'Store'
        ? '/api/storeapp/dropdown/schedules/'
        : '/api/tradingapp/dropdown/order-schedules/';
      const params: Record<string, any> = {
        module_type: type,
      };
      if (customerId) params.customer_id = customerId;
      const res: any = await apiClient.get(endpoint, { params });
      return res?.data || res?.results || (Array.isArray(res) ? res : []);
    } catch (error) {
      console.warn(`Failed to fetch ${type} schedules dropdown`, error);
      return [];
    }
  },

  getDropdownShipments: async (type: 'Agency' | 'Trading' | 'Store', customerId?: string | number): Promise<any[]> => {
    if (!customerId) return [];
    try {
      const endpoint = type === 'Store'
        ? '/api/storeapp/dropdown/shipments/'
        : '/api/tradingapp/dropdown/order-shipments/';
      const res: any = await apiClient.get(endpoint, {
        params: {
          customer_id: customerId,
          module_type: type,
        }
      });
      return res?.data || res?.results || (Array.isArray(res) ? res : []);
    } catch (error) {
      console.warn(`Failed to fetch ${type} shipments dropdown`, error);
      return [];
    }
  },

  getShipmentDetail: async (type: 'Agency' | 'Trading' | 'Store', shipmentId: string | number): Promise<any> => {
    try {
      const endpoint = type === 'Store'
        ? '/api/storeapp/tbldespatchheaderstore/'
        : '/api/tradingapp/tblshipmentheadertrading/';
      const response: any = await apiClient.get(endpoint, {
        params: {
          module_type: type,
          shipment_id: shipmentId,
          id: shipmentId,
        },
      });
      return response?.data || response;
    } catch (error) {
      console.warn(`Failed to fetch ${type} shipment detail for shipment_id=${shipmentId}`, error);
      return null;
    }
  },

  getDashboardStats: async (filters: ComplaintFilters = {}, force = false): Promise<ComplaintDashboardStats> => {
    const params: Record<string, any> = {};

    if (filters.searchQuery) params.search = filters.searchQuery.trim();
    if (filters.status && filters.status !== 'all') params.status = filters.status;
    if (filters.priority && filters.priority !== 'all') params.priority = filters.priority;
    if (filters.category && filters.category !== 'all') params.category = filters.category;
    if (filters.complaint_type && filters.complaint_type !== 'all') params.complaint_type = filters.complaint_type;
    if (filters.customer && filters.customer !== 'all') params.customer = filters.customer;
    if (filters.supplier && filters.supplier !== 'all') params.supplier = filters.supplier;
    if (filters.dateFrom) {
      params.date_from = formatLocalDate(filters.dateFrom);
    }
    if (filters.dateTo) {
      params.date_to = formatLocalDate(filters.dateTo);
    }

    // Cache key based on serialized parameters
    const cacheKey = JSON.stringify(params);

    // 1. Check in-memory cache (60s TTL)
    if (!force) {
      const cached = dashboardCache.get(cacheKey);
      if (cached && Date.now() < cached.expiry) {
        return cached.data;
      }
    }

    // 2. Deduplicate simultaneous in-flight requests
    if (dashboardInFlight.has(cacheKey)) {
      return dashboardInFlight.get(cacheKey)!;
    }

    const fetchPromise = (async () => {
      try {
        const response: any = await complaintApi.get<any>('/dashboard-stats/', { params });
        const raw = response?.data?.kpis ? response.data : (response?.kpis ? response : response?.data || response);
        if (!raw || !raw.kpis) {
          throw new Error('Invalid or incomplete dashboard-stats response');
        }
        const data: ComplaintDashboardStats = {
          kpis: {
            total: Number(raw?.kpis?.total || 0),
            open: Number(raw?.kpis?.open || 0),
            in_progress: Number(raw?.kpis?.in_progress || 0),
            resolved: Number(raw?.kpis?.resolved || 0),
            rejected: Number(raw?.kpis?.rejected || 0),
            resolution_rate: Number(raw?.kpis?.resolution_rate || 0),
            avg_resolution_days: Number(raw?.kpis?.avg_resolution_days || 0),
            critical: Number(raw?.kpis?.critical || 0),
            high: Number(raw?.kpis?.high || 0),
            medium: Number(raw?.kpis?.medium || 0),
            low: Number(raw?.kpis?.low || 0),
          },
          category_distribution: Array.isArray(raw?.category_distribution) ? raw.category_distribution : [],
          priority_distribution: Array.isArray(raw?.priority_distribution) ? raw.priority_distribution : [],
          module_distribution: Array.isArray(raw?.module_distribution) ? raw.module_distribution : [
            { name: 'Trading', count: 0 },
            { name: 'Agency', count: 0 },
            { name: 'Store', count: 0 },
          ],
          monthly_trend: Array.isArray(raw?.monthly_trend) ? raw.monthly_trend : [],
          recent_complaints: Array.isArray(raw?.recent_complaints) ? raw.recent_complaints : [],
          top_customers: Array.isArray(raw?.top_customers) ? raw.top_customers : [],
          top_suppliers: Array.isArray(raw?.top_suppliers) ? raw.top_suppliers : [],
        };
        dashboardCache.set(cacheKey, { data, expiry: Date.now() + 60 * 1000 });
        return data;
      } catch (error) {
        console.warn('Backend dashboard-stats endpoint not directly serving, aggregating client-side telemetry:', error);
        try {
          const [allResponse, scorecardList] = await Promise.all([
            complaintService.getComplaints(1, 10000, filters),
            complaintService.getSupplierScorecard(force).catch(() => []),
          ]);
          const list: Complaint[] = Array.isArray(allResponse) 
            ? allResponse 
            : allResponse?.data?.results || allResponse?.results || allResponse?.data || [];
          const data = complaintService.computeClientDashboardMetrics(list, scorecardList);
          dashboardCache.set(cacheKey, { data, expiry: Date.now() + 60 * 1000 });
          return data;
        } catch (innerError) {
          console.error('Failed to compute client dashboard metrics:', innerError);
          return complaintService.computeClientDashboardMetrics([]);
        }
      } finally {
        dashboardInFlight.delete(cacheKey);
      }
    })();

    dashboardInFlight.set(cacheKey, fetchPromise);
    return fetchPromise;
  },

  computeClientDashboardMetrics: (list: Complaint[], scorecardList: any[] = []): ComplaintDashboardStats => {
    const total = list.length;
    const openCount = list.filter(c => c.status === 'Open').length;
    const inProgressCount = list.filter(c => c.status === 'Under Investigation' || c.status === 'Supplier Responded').length;
    const resolvedCount = list.filter(c => c.status === 'Settled' || c.status === 'Closed' || (c.status as string) === 'Resolved').length;
    const rejectedCount = list.filter(c => c.status === 'Rejected').length;

    const critical = list.filter(c => c.priority === 'Critical').length;
    const high = list.filter(c => c.priority === 'High').length;
    const medium = list.filter(c => c.priority === 'Medium').length;
    const low = list.filter(c => c.priority === 'Low').length;

    const resolutionRate = total > 0 ? Number(((resolvedCount / total) * 100).toFixed(1)) : 0;

    const durations: number[] = [];
    list.forEach(c => {
      if (c.closed_date && c.complaint_date) {
        const d1 = new Date(c.complaint_date);
        const d2 = new Date(c.closed_date);
        const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24));
        if (diff >= 0) durations.push(diff);
      }
    });
    const avgDays = durations.length > 0 ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1)) : 0;

    // Category breakdown
    const catMap: Record<string, number> = {};
    list.forEach(c => {
      const cat = c.category || 'Other';
      catMap[cat] = (catMap[cat] || 0) + 1;
    });
    const categoryDistribution = Object.entries(catMap).map(([cat, count]) => ({
      category: cat,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
    })).sort((a, b) => b.count - a.count);

    // Monthly trend (last 6 calendar months in local time)
    const now = new Date();
    const months: { label: string; year: number; month: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        label: d.toLocaleString('en-US', { month: 'short' }),
        year: d.getFullYear(),
        month: d.getMonth(),
      });
    }

    const monthlyTrend = months.map(m => {
      const matching = list.filter(c => {
        if (!c.complaint_date) return false;
        const parts = String(c.complaint_date).split('-');
        if (parts.length >= 2) {
          const y = parseInt(parts[0], 10);
          const mo = parseInt(parts[1], 10) - 1;
          return y === m.year && mo === m.month;
        }
        const cd = new Date(c.complaint_date);
        return cd.getFullYear() === m.year && cd.getMonth() === m.month;
      });

      const mResolved = matching.filter(c => c.status === 'Settled' || c.status === 'Closed' || (c.status as string) === 'Resolved').length;
      const mOpen = matching.filter(c => c.status === 'Open').length;

      return {
        month: m.label,
        total: matching.length,
        resolved: mResolved,
        open: mOpen,
      };
    });

    // Module distribution
    const tradingCount = list.filter(c => c.complaint_type === 'Trading').length;
    const agencyCount = list.filter(c => c.complaint_type === 'Agency').length;
    const storeCount = list.filter(c => c.complaint_type === 'Store').length;

    // Top suppliers
    const suppMap: Record<string, { id: any; name: string; code: string; count: number; resolved: number }> = {};
    list.forEach(c => {
      if (c.supplier) {
        const sName = typeof c.supplier === 'object' ? (c.supplier.com_name || c.supplier.com_displayname || c.supplier.name || 'Supplier') : String(c.supplier);
        const sId = typeof c.supplier === 'object' ? c.supplier.id : c.supplier;
        const sCode = typeof c.supplier === 'object' ? ((c.supplier as any).com_code || '-') : '-';
        if (!suppMap[sName]) suppMap[sName] = { id: sId, name: sName, code: sCode, count: 0, resolved: 0 };
        suppMap[sName].count++;
        if (c.status === 'Settled' || c.status === 'Closed' || (c.status as string) === 'Resolved') suppMap[sName].resolved++;
      }
    });

    let topSuppliers = Object.values(suppMap).map(s => ({
      id: s.id,
      name: s.name,
      code: s.code,
      count: s.count,
      resolution_rate: s.count > 0 ? Number(((s.resolved / s.count) * 100).toFixed(1)) : 0,
    })).sort((a, b) => b.count - a.count).slice(0, 5);

    // If no suppliers in filtered list, fallback to scorecard if available
    if (topSuppliers.length === 0 && Array.isArray(scorecardList) && scorecardList.length > 0) {
      topSuppliers = scorecardList.slice(0, 5).map((sc: any, idx: number) => ({
        id: sc.id || idx,
        name: sc.supplier_name || `Supplier #${idx + 1}`,
        code: sc.supplier_code || '-',
        count: Number(sc.total_complaints || 0),
        resolution_rate: Number(sc.closed_percent || 0),
      }));
    }

    // Top customers
    const custMap: Record<string, { id: any; name: string; code: string; count: number }> = {};
    list.forEach(c => {
      if (c.customer) {
        const cName = typeof c.customer === 'object' ? (c.customer.com_name || c.customer.com_displayname || c.customer.name || 'Customer') : String(c.customer);
        const cId = typeof c.customer === 'object' ? c.customer.id : c.customer;
        const cCode = typeof c.customer === 'object' ? ((c.customer as any).com_code || '-') : '-';
        if (!custMap[cName]) custMap[cName] = { id: cId, name: cName, code: cCode, count: 0 };
        custMap[cName].count++;
      }
    });
    const topCustomers = Object.values(custMap).map(c => ({
      id: c.id,
      name: c.name,
      code: c.code,
      count: c.count,
    })).sort((a, b) => b.count - a.count).slice(0, 5);

    // Recent complaints stream (up to 8 complaints)
    const recentComplaints = list
      .slice(0, 8)
      .map(rc => {
        let customerName = '-';
        if (rc.customer) {
          customerName = typeof rc.customer === 'object' ? (rc.customer.com_name || rc.customer.com_displayname || rc.customer.name || '-') : String(rc.customer);
        }
        let supplierName = '-';
        if (rc.supplier) {
          supplierName = typeof rc.supplier === 'object' ? (rc.supplier.com_name || rc.supplier.com_displayname || rc.supplier.name || '-') : String(rc.supplier);
        }
        return {
          id: rc.id,
          complaint_no: rc.complaint_no || `CMP-${rc.id}`,
          complaint_date: rc.complaint_date || '-',
          customer_name: customerName,
          supplier_name: supplierName,
          complaint_type: rc.complaint_type || '-',
          category: rc.category || 'Quality',
          priority: rc.priority || 'Medium',
          status: rc.status || 'Open',
          subject: rc.subject || '',
        };
      });

    return {
      kpis: {
        total,
        open: openCount,
        in_progress: inProgressCount,
        resolved: resolvedCount,
        rejected: rejectedCount,
        resolution_rate: resolutionRate,
        avg_resolution_days: avgDays,
        critical,
        high,
        medium,
        low,
      },
      monthly_trend: monthlyTrend,
      category_distribution: categoryDistribution,
      priority_distribution: [
        { priority: 'Critical', count: critical, color: '#ef4444' },
        { priority: 'High', count: high, color: '#f59e0b' },
        { priority: 'Medium', count: medium, color: '#3b82f6' },
        { priority: 'Low', count: low, color: '#64748b' },
      ],
      module_distribution: [
        { name: 'Trading', count: tradingCount },
        { name: 'Agency', count: agencyCount },
        { name: 'Store', count: storeCount },
      ],
      top_suppliers: topSuppliers,
      top_customers: topCustomers,
      recent_complaints: recentComplaints,
    };
  },

  getSupplierScorecard: async (force = false): Promise<any[]> => {
    // 1. Check in-memory cache (2 min TTL)
    if (!force && scorecardCache && Date.now() < scorecardCache.expiry) {
      return scorecardCache.data;
    }

    // 2. Deduplicate simultaneous in-flight requests
    if (scorecardInFlight) {
      return scorecardInFlight;
    }

    scorecardInFlight = (async () => {
      try {
        const response = await complaintApi.get<any>('/supplier-scorecard/');
        const data = Array.isArray(response?.data) ? response.data : (Array.isArray(response) ? response : []);
        scorecardCache = { data, expiry: Date.now() + 120 * 1000 };
        return data;
      } catch (error) {
        console.warn('Failed to fetch supplier scorecard from API:', error);
        return [];
      } finally {
        scorecardInFlight = null;
      }
    })();

    return scorecardInFlight;
  },
};

