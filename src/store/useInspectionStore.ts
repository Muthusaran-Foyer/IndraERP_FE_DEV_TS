import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { inspectionService } from '@/services/inspectionService';

export interface DefectItem {
  id: string;
  name: string;
  points: number; // 1, 2, 3, 4 points
  positionM: number;
  photos: string[];
}

export interface RollItem {
  id: string;
  pieceNo: string;
  designNo: string;
  widthCm: number;
  declaredM: number;
  inspectedM: number;
  notes?: string;
  defects: DefectItem[];
  photos: string[];
  totalPoints: number;
  score: number;
  result: 'Pass' | 'Fail';
}

export interface InspectionRecord {
  id: string;
  inspectionNo?: string;
  date: string;
  containerNo: string;
  buyer: string;
  buyerId?: number | string | null;
  supplier: string;
  supplierId?: number | string | null;
  fabricQuality: string;
  vgn: string;
  orderNo: string;
  inspectionSite: string;
  acceptanceLimit: number; // default 40
  locationCaptured?: string;
  inspector: string;
  rollsCount: number;
  ptsPer100m2: number;
  notes?: string;
  status: 'Draft' | 'Approved' | 'Awaiting Review' | 'Rejected';
  result: 'Pass' | 'Fail' | '—';
  rolls: RollItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UnfinishedDraft {
  containerNo: string;
  rollsCount: number;
  lastSaved: string;
  shipmentDetails: {
    containerTitle: string;
    buyer: string;
    buyerId?: number | string | null;
    supplier: string;
    supplierId?: number | string | null;
    fabricQuality: string;
    vgn: string;
    orderNo: string;
    inspectionSite: string;
    acceptanceLimit: number;
    locationCaptured?: string;
  };
  rolls: RollItem[];
}

interface InspectionStoreState {
  inspections: InspectionRecord[];
  unfinishedDraft: UnfinishedDraft | null;
  isLoading: boolean;
  page: number;
  pageSize: number;
  totalRecords: number;

  // Actions
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  fetchInspectionsFromApi: (params?: Record<string, any>) => Promise<void>;
  addInspection: (inspection: Omit<InspectionRecord, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateInspection: (id: string, data: Partial<InspectionRecord>) => Promise<void>;
  deleteInspection: (id: string) => Promise<void>;
  saveUnfinishedDraft: (draft: UnfinishedDraft) => void;
  clearUnfinishedDraft: () => void;
  getKpis: () => {
    total: number;
    finalised: number;
    passed: number;
    failed: number;
    awaitingReview: number;
    drafts: number;
    passRatePercent: number;
  };
}

const INITIAL_INSPECTIONS: InspectionRecord[] = [
  {
    id: 'insp-1',
    inspectionNo: 'INSP-2026-0001',
    date: '30 Sept 2026, 13:05',
    containerNo: 'Container no 59',
    buyer: 'New Buyer',
    supplier: 'Eurotextiles Mill',
    fabricQuality: '876 Super Magnum I',
    vgn: '7196',
    orderNo: '45284555',
    inspectionSite: 'Warehouse / factory',
    acceptanceLimit: 40,
    inspector: 'Yugesh Gopu',
    rollsCount: 13,
    ptsPer100m2: 0.37,
    notes: '—',
    status: 'Draft',
    result: '—',
    rolls: [],
    createdAt: '2026-09-30T13:05:00Z',
    updatedAt: '2026-09-30T13:05:00Z',
  },
  {
    id: 'insp-2',
    inspectionNo: 'INSP-2026-0002',
    date: '29 Sept 2026, 13:02',
    containerNo: 'Container no 58Actual',
    buyer: 'New buyer',
    supplier: 'Eurotextiles Mill',
    fabricQuality: '876 Super Magnum I',
    vgn: '7195',
    orderNo: '45284554',
    inspectionSite: 'Warehouse / factory',
    acceptanceLimit: 40,
    inspector: 'Yugesh Gopu',
    rollsCount: 13,
    ptsPer100m2: 0.47,
    notes: '—',
    status: 'Draft',
    result: '—',
    rolls: [],
    createdAt: '2026-09-29T13:02:00Z',
    updatedAt: '2026-09-29T13:02:00Z',
  },
  {
    id: 'insp-3',
    inspectionNo: 'INSP-2026-0003',
    date: '28 Sept 2026, 15:49',
    containerNo: 'Container no 60 stuff 10-10-26',
    buyer: 'New Buyer',
    supplier: 'Eurotextiles Mill',
    fabricQuality: '902 Linen Cotton Blend',
    vgn: '7190',
    orderNo: '45284550',
    inspectionSite: 'Main Facility',
    acceptanceLimit: 40,
    inspector: 'Yugesh Gopu',
    rollsCount: 4,
    ptsPer100m2: 0.44,
    notes: '—',
    status: 'Draft',
    result: '—',
    rolls: [],
    createdAt: '2026-09-28T15:49:00Z',
    updatedAt: '2026-09-28T15:49:00Z',
  },
  {
    id: 'insp-4',
    inspectionNo: 'INSP-2026-0004',
    date: '23 Sept 2026, 10:09',
    containerNo: 'Container no. 56',
    buyer: 'New buyer',
    supplier: 'TexStyles GmbH',
    fabricQuality: 'Classic Denim 12oz',
    vgn: '7188',
    orderNo: '45284542',
    inspectionSite: 'Warehouse A',
    acceptanceLimit: 40,
    inspector: 'Dhanancheziyan',
    rollsCount: 12,
    ptsPer100m2: 0.36,
    notes: 'Approved after inspection review',
    status: 'Approved',
    result: 'Pass',
    rolls: [],
    createdAt: '2026-09-23T10:09:00Z',
    updatedAt: '2026-09-23T10:09:00Z',
  },
  {
    id: 'insp-5',
    inspectionNo: 'INSP-2026-0005',
    date: '22 Sept 2026, 13:32',
    containerNo: 'Container no. 58',
    buyer: 'New buyer',
    supplier: 'Silk & Wool Fabrics',
    fabricQuality: 'Pure Silk Satin 19mm',
    vgn: '7185',
    orderNo: '45284539',
    inspectionSite: 'Warehouse / factory',
    acceptanceLimit: 40,
    inspector: 'Dhanancheziyan',
    rollsCount: 10,
    ptsPer100m2: 0.13,
    notes: '—',
    status: 'Draft',
    result: '—',
    rolls: [],
    createdAt: '2026-09-22T13:32:00Z',
    updatedAt: '2026-09-22T13:32:00Z',
  },
  {
    id: 'insp-6',
    inspectionNo: 'INSP-2026-0006',
    date: '22 Sept 2026, 12:51',
    containerNo: 'CONTAINER NO 60',
    buyer: 'New buyer -10-10 stuff',
    supplier: 'Global Weaves',
    fabricQuality: 'Cotton Twill 240gsm',
    vgn: '7184',
    orderNo: '45284538',
    inspectionSite: 'Port Terminal Yard',
    acceptanceLimit: 40,
    inspector: 'Dhanancheziyan',
    rollsCount: 11,
    ptsPer100m2: 0.20,
    notes: '—',
    status: 'Draft',
    result: '—',
    rolls: [],
    createdAt: '2026-09-22T12:51:00Z',
    updatedAt: '2026-09-22T12:51:00Z',
  },
  {
    id: 'insp-7',
    inspectionNo: 'INSP-2026-0007',
    date: '21 Sept 2026, 16:09',
    containerNo: 'Container no. 55',
    buyer: 'New buyer',
    supplier: 'Impacteer Weaving',
    fabricQuality: 'Organic Cotton Canvas',
    vgn: '7180',
    orderNo: '45284530',
    inspectionSite: 'Warehouse / factory',
    acceptanceLimit: 40,
    inspector: 'Dhanancheziyan',
    rollsCount: 4,
    ptsPer100m2: 0.19,
    notes: '—',
    status: 'Awaiting Review',
    result: 'Pass',
    rolls: [],
    createdAt: '2026-09-21T16:09:00Z',
    updatedAt: '2026-09-21T16:09:00Z',
  }
];

const INITIAL_UNFINISHED_DRAFT: UnfinishedDraft = {
  containerNo: 'Container no 59',
  rollsCount: 13,
  lastSaved: '08 Oct 2026, 15:47',
  shipmentDetails: {
    containerTitle: 'Container no 59',
    buyer: 'New Buyer',
    supplier: 'Eurotextiles Mill',
    fabricQuality: '876 Super Magnum I',
    vgn: '7196',
    orderNo: '45284555',
    inspectionSite: 'Warehouse / factory',
    acceptanceLimit: 40,
    locationCaptured: undefined,
  },
  rolls: []
};

export const useInspectionStore = create<InspectionStoreState>()(
  persist(
    (set, get) => ({
      inspections: INITIAL_INSPECTIONS,
      unfinishedDraft: INITIAL_UNFINISHED_DRAFT,
      isLoading: false,
      page: 1,
      pageSize: 10,
      totalRecords: INITIAL_INSPECTIONS.length,

      setPage: (page: number) => {
        set({ page });
        get().fetchInspectionsFromApi({ page });
      },

      setPageSize: (pageSize: number) => {
        set({ pageSize, page: 1 });
        get().fetchInspectionsFromApi({ page: 1, page_size: pageSize });
      },

      fetchInspectionsFromApi: async (params?: Record<string, any>) => {
        set({ isLoading: true });
        const currentPage = params?.page ?? get().page;
        const currentPageSize = params?.page_size ?? params?.pageSize ?? get().pageSize;
        try {
          const queryParams: Record<string, any> = {
            page: currentPage,
            page_size: currentPageSize,
            ...(params || {})
          };
          delete queryParams.pageSize;
          const data: any = await inspectionService.getReports(queryParams);
          const rawList = Array.isArray(data)
            ? data
            : (Array.isArray(data?.results)
                ? data.results
                : (Array.isArray(data?.data?.results)
                    ? data.data.results
                    : (Array.isArray(data?.data) ? data.data : [])));

          const total = data?.count ?? data?.data?.count ?? (rawList.length > 0 ? rawList.length : INITIAL_INSPECTIONS.length);

          if (rawList.length > 0) {
            const mapped: InspectionRecord[] = rawList.map((item: any) => ({
              id: String(item.id),
              inspectionNo: item.inspection_no || `INSP-${item.id}`,
              date: item.created_at ? new Date(item.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently',
              containerNo: item.container_no,
              buyer: item.buyer_display_name || item.buyer_name || (typeof item.buyer === 'object' && item.buyer?.com_name) || 'Buyer',
              buyerId: typeof item.buyer === 'object' ? item.buyer?.id : item.buyer,
              supplier: item.supplier_display_name || item.supplier_name || (typeof item.supplier === 'object' && item.supplier?.com_name) || 'Supplier',
              supplierId: typeof item.supplier === 'object' ? item.supplier?.id : item.supplier,
              fabricQuality: item.fabric_quality || '',
              vgn: item.vgn || '',
              orderNo: item.order_no || '',
              inspectionSite: item.inspection_site || '',
              acceptanceLimit: item.acceptance_limit || 40,
              locationCaptured: item.location_captured,
              inspector: item.inspector_name_display || item.inspector_name || (typeof item.inspector === 'object' && (item.inspector?.username || item.inspector?.first_name)) || 'Inspector',
              rollsCount: item.rolls_count || (item.rolls ? item.rolls.length : 0),
              ptsPer100m2: item.pts_per_100m2 || 0,
              notes: item.notes || '—',
              status: item.status || 'Draft',
              result: item.result || '—',
              rolls: (item.rolls || []).map((roll: any) => ({
                id: String(roll.id || `roll-${Math.random()}`),
                pieceNo: roll.pieceNo || roll.piece_no || '',
                designNo: roll.designNo || roll.design_no || '',
                widthCm: Number(roll.widthCm ?? roll.width_cm ?? 0),
                declaredM: Number(roll.declaredM ?? roll.declared_m ?? 0),
                inspectedM: Number(roll.inspectedM ?? roll.inspected_m ?? 0),
                notes: roll.notes || '',
                totalPoints: Number(roll.totalPoints ?? roll.total_points ?? 0),
                score: Number(roll.score ?? 0),
                result: roll.result || 'Pass',
                photos: roll.photos || [],
                defects: (roll.defects || []).map((d: any) => ({
                  id: String(d.id || `def-${Math.random()}`),
                  name: d.name || d.defect_name || 'Defect',
                  points: Number(d.points || 1),
                  positionM: Number(d.positionM ?? d.position_m ?? 0),
                  photos: d.photos || [],
                })),
              })),
              createdAt: item.created_at || new Date().toISOString(),
              updatedAt: item.updated_at || new Date().toISOString(),
            }));
            set({ inspections: mapped, totalRecords: total, page: currentPage, pageSize: currentPageSize });
          } else {
            // Client fallback list with pagination
            let filtered = INITIAL_INSPECTIONS;
            if (params?.search) {
              const q = params.search.toLowerCase();
              filtered = filtered.filter(item =>
                item.containerNo.toLowerCase().includes(q) ||
                item.orderNo.toLowerCase().includes(q) ||
                item.buyer.toLowerCase().includes(q) ||
                item.inspector.toLowerCase().includes(q) ||
                item.supplier.toLowerCase().includes(q)
              );
            }
            if (params?.status && params.status !== 'all') {
              filtered = filtered.filter(item => item.status.toLowerCase() === params.status.toLowerCase());
            }
            const start = (currentPage - 1) * currentPageSize;
            const paged = filtered.slice(start, start + currentPageSize);
            set({ inspections: paged, totalRecords: filtered.length, page: currentPage, pageSize: currentPageSize });
          }
        } catch (err) {
          console.warn("Could not fetch inspections from backend API, using client store state.");
          let filtered = INITIAL_INSPECTIONS;
          if (params?.search) {
            const q = params.search.toLowerCase();
            filtered = filtered.filter(item =>
              item.containerNo.toLowerCase().includes(q) ||
              item.orderNo.toLowerCase().includes(q) ||
              item.buyer.toLowerCase().includes(q) ||
              item.inspector.toLowerCase().includes(q) ||
              item.supplier.toLowerCase().includes(q)
            );
          }
          if (params?.status && params.status !== 'all') {
            filtered = filtered.filter(item => item.status.toLowerCase() === params.status.toLowerCase());
          }
          const start = (currentPage - 1) * currentPageSize;
          const paged = filtered.slice(start, start + currentPageSize);
          set({ inspections: paged, totalRecords: filtered.length, page: currentPage, pageSize: currentPageSize });
        } finally {
          set({ isLoading: false });
        }
      },

      addInspection: async (data) => {
        const nextId = `insp-${Date.now()}`;
        const autoNo = `INSP-${new Date().getFullYear()}-${String(get().inspections.length + 1).padStart(4, '0')}`;
        
        const newRecord: InspectionRecord = {
          ...data,
          id: nextId,
          inspectionNo: data.inspectionNo || autoNo,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          inspections: [newRecord, ...state.inspections],
        }));

        // Send payload to backend API
        try {
          const formattedRolls = (data.rolls || []).map((roll: any) => ({
            piece_no: roll.pieceNo || roll.piece_no || '',
            design_no: roll.designNo || roll.design_no || '',
            width_cm: Number(roll.widthCm ?? roll.width_cm ?? 0),
            declared_m: Number(roll.declaredM ?? roll.declared_m ?? 0),
            inspected_m: Number(roll.inspectedM ?? roll.inspected_m ?? 0),
            notes: roll.notes || '',
            total_points: Number(roll.totalPoints ?? roll.total_points ?? 0),
            score: Number(roll.score ?? 0),
            result: roll.result || 'Pass',
            defects: (roll.defects || []).map((d: any) => ({
              defect_name: d.name || d.defect_name || 'Defect',
              points: Number(d.points || 1),
              position_m: Number(d.positionM ?? d.position_m ?? 0),
            }))
          }));

          const res = await inspectionService.createReport({
            container_no: data.containerNo,
            buyer: typeof data.buyerId === 'number' ? (data.buyerId as any) : undefined,
            buyer_name: data.buyer,
            supplier: typeof data.supplierId === 'number' ? (data.supplierId as any) : undefined,
            supplier_name: data.supplier,
            fabric_quality: data.fabricQuality,
            vgn: data.vgn,
            order_no: data.orderNo,
            inspection_site: data.inspectionSite,
            acceptance_limit: data.acceptanceLimit,
            location_captured: data.locationCaptured,
            inspector_name: data.inspector,
            status: data.status,
            result: data.result,
            notes: data.notes,
            rolls: formattedRolls,
          });

          if (res && res.id) {
            set((state) => ({
              inspections: state.inspections.map((item) =>
                item.id === nextId
                  ? {
                      ...item,
                      id: String(res.id),
                      inspectionNo: res.inspection_no || item.inspectionNo,
                      rolls: (res.rolls || []).map((roll: any) => ({
                        id: String(roll.id),
                        pieceNo: roll.piece_no || '',
                        designNo: roll.design_no || '',
                        widthCm: Number(roll.width_cm || 0),
                        declaredM: Number(roll.declared_m || 0),
                        inspectedM: Number(roll.inspected_m || 0),
                        notes: roll.notes || '',
                        totalPoints: Number(roll.total_points || 0),
                        score: Number(roll.score || 0),
                        result: roll.result || 'Pass',
                        defects: (roll.defects || []).map((d: any) => ({
                          id: String(d.id),
                          name: d.defect_name || 'Defect',
                          points: Number(d.points || 1),
                          positionM: Number(d.position_m || 0),
                          photos: [],
                        })),
                        photos: [],
                      })),
                    }
                  : item
              ),
            }));
          }
        } catch (err) {
          console.warn("Saved to local store state (API sync deferred).", err);
        }
      },

      updateInspection: async (id, data) => {
        set((state) => ({
          inspections: state.inspections.map((item) =>
            item.id === id
              ? { ...item, ...data, updatedAt: new Date().toISOString() }
              : item
          ),
        }));

        try {
          const numId = parseInt(id.replace(/\D/g, ''), 10);
          if (!isNaN(numId)) {
            const updatePayload: Record<string, any> = {};
            if (data.status) updatePayload.status = data.status;
            if (data.result) updatePayload.result = data.result;
            if (data.notes) updatePayload.notes = data.notes;
            if (data.containerNo) updatePayload.container_no = data.containerNo;
            if (data.buyer) updatePayload.buyer_name = data.buyer;
            if (data.supplier) updatePayload.supplier_name = data.supplier;
            if (data.fabricQuality) updatePayload.fabric_quality = data.fabricQuality;
            if (data.vgn) updatePayload.vgn = data.vgn;
            if (data.orderNo) updatePayload.order_no = data.orderNo;
            if (data.inspectionSite) updatePayload.inspection_site = data.inspectionSite;
            if (data.acceptanceLimit) updatePayload.acceptance_limit = data.acceptanceLimit;
            if (data.inspector) updatePayload.inspector_name = data.inspector;

            if (data.rolls) {
              updatePayload.rolls = data.rolls.map((roll: any) => ({
                id: roll.id && !String(roll.id).startsWith('roll-') ? Number(roll.id) : undefined,
                piece_no: roll.pieceNo || roll.piece_no || '',
                design_no: roll.designNo || roll.design_no || '',
                width_cm: Number(roll.widthCm ?? roll.width_cm ?? 0),
                declared_m: Number(roll.declaredM ?? roll.declared_m ?? 0),
                inspected_m: Number(roll.inspectedM ?? roll.inspected_m ?? 0),
                notes: roll.notes || '',
                total_points: Number(roll.totalPoints ?? roll.total_points ?? 0),
                score: Number(roll.score ?? 0),
                result: roll.result || 'Pass',
                defects: (roll.defects || []).map((d: any) => ({
                  id: d.id && !String(d.id).startsWith('def-') ? Number(d.id) : undefined,
                  defect_name: d.name || d.defect_name || 'Defect',
                  points: Number(d.points || 1),
                  position_m: Number(d.positionM ?? d.position_m ?? 0),
                }))
              }));
            }

            await inspectionService.updateReport(numId, updatePayload);
          }
        } catch (err) {
          console.warn("Updated local store state.", err);
        }
      },

      deleteInspection: async (id) => {
        set((state) => ({
          inspections: state.inspections.filter((item) => item.id !== id),
        }));

        try {
          const numId = parseInt(id.replace(/\D/g, ''), 10);
          if (!isNaN(numId)) {
            await inspectionService.deleteReport(numId);
          }
        } catch (err) {
          console.warn("Deleted from local store state.");
        }
      },

      saveUnfinishedDraft: (draft) => {
        set({ unfinishedDraft: draft });
      },

      clearUnfinishedDraft: () => {
        set({ unfinishedDraft: null });
      },

      getKpis: () => {
        const { inspections } = get();
        const total = inspections.length;
        const finalised = inspections.filter(
          (i) => i.status === 'Approved' || i.status === 'Rejected'
        ).length;
        const passed = inspections.filter((i) => i.result === 'Pass').length;
        const failed = inspections.filter((i) => i.result === 'Fail').length;
        const awaitingReview = inspections.filter(
          (i) => i.status === 'Awaiting Review'
        ).length;
        const drafts = inspections.filter((i) => i.status === 'Draft').length;

        const evaluatedCount = passed + failed;
        const passRatePercent = evaluatedCount > 0 ? Math.round((passed / evaluatedCount) * 100) : 100;

        return {
          total,
          finalised,
          passed,
          failed,
          awaitingReview,
          drafts,
          passRatePercent,
        };
      },
    }),
    {
      name: 'indra-inspection-store',
    }
  )
);
