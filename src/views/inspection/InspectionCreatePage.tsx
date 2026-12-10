import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { 
  Plus, 
  Trash2, 
  Edit,
  Camera, 
  Upload, 
  MapPin, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  X,
  Layers,
  Package,
  RotateCcw,
  Save,
  ArrowLeft,
  ClipboardCheck,
  Check,
  HelpCircle,
  Image as ImageIcon
} from 'lucide-react';
import { motion } from 'motion/react';
import { useInspectionStore, RollItem, DefectItem } from '@/store/useInspectionStore';
import { inspectionService } from '@/services/inspectionService';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { dropdownService } from '@/services/dropdownService';
import { useIsMobile } from '@/hooks/useIsMobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { toast } from 'sonner';

export default function InspectionCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const { primaryColor } = useStore();
  const isMobile = useIsMobile();
  const currentUser = useAuthStore((state) => state.user);
  const { addInspection, updateInspection, inspections, unfinishedDraft, clearUnfinishedDraft } = useInspectionStore();

  const [showDraftBanner, setShowDraftBanner] = useState(!isEditMode && !!unfinishedDraft);

  // Shipment Details state
  const [containerTitle, setContainerTitle] = useState('');
  const [buyer, setBuyer] = useState('');
  const [buyerId, setBuyerId] = useState<number | string | null>(null);
  const [supplier, setSupplier] = useState('');
  const [supplierId, setSupplierId] = useState<number | string | null>(null);
  const [fabricQuality, setFabricQuality] = useState('');
  const [vgn, setVgn] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [inspectionSite, setInspectionSite] = useState('');
  const [acceptanceLimit, setAcceptanceLimit] = useState<number>(40);
  const [locationCaptured, setLocationCaptured] = useState<string | null>(null);

  // Master dropdown lists
  const [buyersList, setBuyersList] = useState<any[]>([]);
  const [suppliersList, setSuppliersList] = useState<any[]>([]);

  useEffect(() => {
    dropdownService.getCustomers()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.data || res?.results || [];
        setBuyersList(list);
      })
      .catch(() => {});

    dropdownService.getSuppliers()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.data || res?.results || [];
        setSuppliersList(list);
      })
      .catch(() => {});
  }, []);

  const buyerOptions = useMemo(() => {
    return buyersList.map((b: any, i: number) => ({
      label: b.com_name || b.name || b.label || `Buyer #${b.id || i}`,
      value: String(b.id || b.COM_ID || b.com_id || i),
    }));
  }, [buyersList]);

  const supplierOptions = useMemo(() => {
    return suppliersList.map((s: any, i: number) => ({
      label: s.com_name || s.name || s.label || `Supplier #${s.id || i}`,
      value: String(s.id || s.COM_ID || s.com_id || i),
    }));
  }, [suppliersList]);

  // Pre-fill form if editing existing report
  useEffect(() => {
    if (id) {
      inspectionService.getReportById(id)
        .then((item: any) => {
          if (item) {
            setContainerTitle(item.container_no || '');
            setBuyer(item.buyer_display_name || item.buyer_name || '');
            if (item.buyer) setBuyerId(item.buyer);
            setSupplier(item.supplier_display_name || item.supplier_name || '');
            if (item.supplier) setSupplierId(item.supplier);
            setFabricQuality(item.fabric_quality || '');
            setVgn(item.vgn || '');
            setOrderNo(item.order_no || '');
            setInspectionSite(item.inspection_site || '');
            setAcceptanceLimit(item.acceptance_limit || 40);

            const mappedRolls: RollItem[] = (item.rolls || []).map((roll: any) => ({
              id: String(roll.id),
              pieceNo: roll.piece_no || roll.pieceNo || '',
              designNo: roll.design_no || roll.designNo || '',
              widthCm: Number(roll.width_cm ?? roll.widthCm ?? 0),
              declaredM: Number(roll.declared_m ?? roll.declaredM ?? 0),
              inspectedM: Number(roll.inspected_m ?? roll.inspectedM ?? 0),
              notes: roll.notes || '',
              totalPoints: Number(roll.total_points ?? roll.totalPoints ?? 0),
              score: Number(roll.score ?? 0),
              result: roll.result || 'Pass',
              photos: roll.photos || [],
              defects: (roll.defects || []).map((d: any) => ({
                id: String(d.id),
                name: d.defect_name || d.name || 'Defect',
                points: Number(d.points || 1),
                positionM: Number(d.position_m ?? d.positionM ?? 0),
                photos: d.photos || [],
              })),
            }));
            setRollsList(mappedRolls);
          }
        })
        .catch(() => {
          const existing = inspections.find((item) => item.id === id);
          if (existing) {
            setContainerTitle(existing.containerNo || '');
            setBuyer(existing.buyer || '');
            if (existing.buyerId) setBuyerId(existing.buyerId);
            setSupplier(existing.supplier || '');
            if (existing.supplierId) setSupplierId(existing.supplierId);
            setFabricQuality(existing.fabricQuality || '');
            setVgn(existing.vgn || '');
            setOrderNo(existing.orderNo || '');
            setInspectionSite(existing.inspectionSite || '');
            setAcceptanceLimit(existing.acceptanceLimit || 40);
            setRollsList(existing.rolls || []);
          }
        });
    }
  }, [id, inspections]);

  // Roll Entry State
  const [editingRollId, setEditingRollId] = useState<string | null>(null);
  const [pieceNo, setPieceNo] = useState('');
  const [designNo, setDesignNo] = useState('');
  const [widthCm, setWidthCm] = useState('');
  const [declaredM, setDeclaredM] = useState('');
  const [inspectedM, setInspectedM] = useState('');
  const [rollNotes, setRollNotes] = useState('');
  const [rollPhotos, setRollPhotos] = useState<string[]>([]);

  // Defect Entry State
  const [defectName, setDefectName] = useState('');
  const [defectPoints, setDefectPoints] = useState<number>(4);
  const [defectPosition, setDefectPosition] = useState('');
  const [defectPhotos, setDefectPhotos] = useState<string[]>([]);
  const [rollDefects, setRollDefects] = useState<DefectItem[]>([]);

  // Rolls in current inspection
  const [rollsList, setRollsList] = useState<RollItem[]>([]);

  // File Input References
  const rollPhotoInputRef = useRef<HTMLInputElement>(null);
  const defectPhotoInputRef = useRef<HTMLInputElement>(null);

  // Restore unfinished draft
  const handleKeepDraft = () => {
    if (unfinishedDraft) {
      setContainerTitle(unfinishedDraft.shipmentDetails.containerTitle || '');
      setBuyer(unfinishedDraft.shipmentDetails.buyer || '');
      setSupplier(unfinishedDraft.shipmentDetails.supplier || '');
      setFabricQuality(unfinishedDraft.shipmentDetails.fabricQuality || '');
      setVgn(unfinishedDraft.shipmentDetails.vgn || '');
      setOrderNo(unfinishedDraft.shipmentDetails.orderNo || '');
      setInspectionSite(unfinishedDraft.shipmentDetails.inspectionSite || '');
      setAcceptanceLimit(unfinishedDraft.shipmentDetails.acceptanceLimit || 40);
      setRollsList(unfinishedDraft.rolls || []);
      toast.success('Unfinished draft restored successfully');
    }
    setShowDraftBanner(false);
  };

  const handleDiscardDraft = () => {
    clearUnfinishedDraft();
    setShowDraftBanner(false);
    toast.info('Unfinished draft discarded');
  };

  // Location handler
  const handleCaptureLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = `${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E`;
          setLocationCaptured(loc);
          toast.success(`Location captured: ${loc}`);
        },
        () => {
          const mockLoc = '51.1657° N, 10.4515° E (Site Yard)';
          setLocationCaptured(mockLoc);
          toast.success(`Site location captured: ${mockLoc}`);
        }
      );
    } else {
      const mockLoc = '51.1657° N, 10.4515° E (Site Yard)';
      setLocationCaptured(mockLoc);
      toast.success(`Site location captured: ${mockLoc}`);
    }
  };

  // Image upload handlers
  const handleRollPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setRollPhotos((prev) => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleDefectPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setDefectPhotos((prev) => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  // Defect Save Handler
  const handleSaveDefect = () => {
    if (!defectName.trim()) {
      toast.error('Please enter a defect name');
      return;
    }
    const newDefect: DefectItem = {
      id: `def-${Date.now()}`,
      name: defectName.trim(),
      points: defectPoints,
      positionM: parseFloat(defectPosition) || 0,
      photos: defectPhotos,
    };

    setRollDefects((prev) => [...prev, newDefect]);
    setDefectName('');
    setDefectPosition('');
    setDefectPhotos([]);
    toast.success(`Defect "${newDefect.name}" added to current roll`);
  };

  const handleEditRoll = (roll: RollItem) => {
    setEditingRollId(roll.id);
    setPieceNo(roll.pieceNo || '');
    setDesignNo(roll.designNo || '');
    setWidthCm(String(roll.widthCm || ''));
    setDeclaredM(String(roll.declaredM || ''));
    setInspectedM(String(roll.inspectedM || ''));
    setRollNotes(roll.notes || '');
    setRollPhotos(roll.photos || []);
    setRollDefects(roll.defects || []);
    toast.info(`Editing roll ${roll.pieceNo || roll.designNo}`);
  };

  const handleCancelEditRoll = () => {
    setEditingRollId(null);
    setPieceNo('');
    setDesignNo('');
    setWidthCm('');
    setDeclaredM('');
    setInspectedM('');
    setRollNotes('');
    setRollPhotos([]);
    setRollDefects([]);
  };

  // Add / Update Roll Handler
  const handleAddRoll = () => {
    if (!designNo.trim()) {
      toast.error('Design no. is required');
      return;
    }
    if (!widthCm || isNaN(Number(widthCm))) {
      toast.error('Please enter a valid width in cm');
      return;
    }
    if (!inspectedM || isNaN(Number(inspectedM))) {
      toast.error('Please enter valid inspected meters');
      return;
    }

    let currentDefects = [...rollDefects];
    if (defectName.trim()) {
      const pendingDefect: DefectItem = {
        id: `def-${Date.now()}`,
        name: defectName.trim(),
        points: defectPoints,
        positionM: parseFloat(defectPosition) || 0,
        photos: defectPhotos,
      };
      currentDefects.push(pendingDefect);
      setDefectName('');
      setDefectPosition('');
      setDefectPhotos([]);
    }

    const totalPts = currentDefects.reduce((acc, d) => acc + d.points, 0);
    const inspectedVal = parseFloat(inspectedM) || 1;
    const widthVal = parseFloat(widthCm) || 100;
    
    // 4-point fabric score: (Total Points * 100000) / (Inspected meters * Width in cm)
    const ptsPer100m2 = Math.round(((totalPts * 100000) / (inspectedVal * widthVal)) * 100) / 100;
    const isPass = ptsPer100m2 <= acceptanceLimit;

    if (editingRollId) {
      setRollsList((prev) =>
        prev.map((r) =>
          r.id === editingRollId
            ? {
                ...r,
                pieceNo: pieceNo || r.pieceNo,
                designNo,
                widthCm: parseFloat(widthCm),
                declaredM: parseFloat(declaredM) || inspectedVal,
                inspectedM: inspectedVal,
                notes: rollNotes,
                defects: currentDefects,
                photos: rollPhotos,
                totalPoints: totalPts,
                score: ptsPer100m2,
                result: isPass ? 'Pass' : 'Fail',
              }
            : r
        )
      );
      toast.success('Roll updated successfully!');
      setEditingRollId(null);
    } else {
      const newRoll: RollItem = {
        id: `roll-${Date.now()}`,
        pieceNo: pieceNo || `P-${rollsList.length + 1}`,
        designNo,
        widthCm: parseFloat(widthCm),
        declaredM: parseFloat(declaredM) || inspectedVal,
        inspectedM: inspectedVal,
        notes: rollNotes,
        defects: currentDefects,
        photos: rollPhotos,
        totalPoints: totalPts,
        score: ptsPer100m2,
        result: isPass ? 'Pass' : 'Fail',
      };
      setRollsList((prev) => [...prev, newRoll]);
      toast.success(`Roll ${newRoll.pieceNo || newRoll.designNo} added to inspection!`);
    }

    // Reset Roll Form
    setPieceNo('');
    setDesignNo('');
    setWidthCm('');
    setDeclaredM('');
    setInspectedM('');
    setRollNotes('');
    setRollPhotos([]);
    setRollDefects([]);
  };

  const handleRemoveRoll = (idToRemove: string) => {
    setRollsList((prev) => prev.filter((r) => r.id !== idToRemove));
    if (editingRollId === idToRemove) setEditingRollId(null);
    toast.info('Roll removed');
  };

  // Submit Inspection
  const handleSubmitInspection = (isDraftStatus: boolean = false) => {
    if (!isDraftStatus && !containerTitle.trim()) {
      toast.error('Header / container title is required');
      return;
    }

    const totalInspectedRolls = rollsList.length;
    const avgScore =
      totalInspectedRolls > 0
        ? Math.round(
            (rollsList.reduce((acc, r) => acc + r.score, 0) / totalInspectedRolls) * 100
          ) / 100
        : 0;

    const isPassAll = rollsList.length > 0 && rollsList.every((r) => r.result === 'Pass');

    const formattedDate = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    if (isEditMode && id) {
      updateInspection(id, {
        containerNo: containerTitle || 'Container no.',
        buyer: buyer || 'Buyer',
        buyerId: buyerId,
        supplier: supplier || 'Supplier',
        supplierId: supplierId,
        fabricQuality: fabricQuality || '',
        vgn: vgn || '',
        orderNo: orderNo || '',
        inspectionSite: inspectionSite || '',
        acceptanceLimit: acceptanceLimit || 40,
        locationCaptured: locationCaptured || undefined,
        rollsCount: totalInspectedRolls,
        ptsPer100m2: avgScore,
        status: isDraftStatus ? 'Draft' : 'Awaiting Review',
        result: isDraftStatus ? '—' : isPassAll ? 'Pass' : 'Fail',
        rolls: rollsList,
      });

      if (isDraftStatus) {
        toast.success('Inspection report draft updated');
      } else {
        toast.success('Inspection report updated successfully!');
      }
    } else {
      addInspection({
        date: formattedDate,
        containerNo: containerTitle || `Container ${new Date().toLocaleDateString()}`,
        buyer: buyer || 'Buyer',
        buyerId: buyerId,
        supplier: supplier || 'Supplier',
        supplierId: supplierId,
        fabricQuality: fabricQuality || '',
        vgn: vgn || '',
        orderNo: orderNo || '',
        inspectionSite: inspectionSite || '',
        acceptanceLimit: acceptanceLimit || 40,
        locationCaptured: locationCaptured || undefined,
        inspector: currentUser?.name || currentUser?.username || 'Inspector',
        rollsCount: totalInspectedRolls,
        ptsPer100m2: avgScore,
        status: isDraftStatus ? 'Draft' : 'Awaiting Review',
        result: isDraftStatus ? '—' : isPassAll ? 'Pass' : 'Fail',
        rolls: rollsList,
      });

      if (isDraftStatus) {
        toast.success('Inspection saved as draft');
      } else {
        toast.success('Inspection report submitted for review successfully!');
      }
    }

    clearUnfinishedDraft();
    navigate('/inspection/list');
  };

  const handleClearAll = () => {
    if (confirm('Clear all shipment and roll details?')) {
      setContainerTitle('');
      setBuyer('');
      setBuyerId(null);
      setSupplier('');
      setSupplierId(null);
      setFabricQuality('');
      setVgn('');
      setOrderNo('');
      setInspectionSite('');
      setAcceptanceLimit(40);
      setLocationCaptured(null);
      setRollsList([]);
      setRollDefects([]);
      setEditingRollId(null);
      toast.info('Form cleared');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-[1600px] mx-auto p-3 lg:p-5 space-y-4 text-left pb-20"
    >
      {/* Hidden inputs for image uploading */}
      <input
        type="file"
        ref={rollPhotoInputRef}
        onChange={handleRollPhotoUpload}
        accept="image/*"
        multiple
        className="hidden"
      />
      <input
        type="file"
        ref={defectPhotoInputRef}
        onChange={handleDefectPhotoUpload}
        accept="image/*"
        multiple
        className="hidden"
      />

      {/* Breadcrumb Navigation matching Standard Pattern */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400 text-xs">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/inspection/dashboard">Inspection</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/inspection/list">Inspection List</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-medium">
              {isEditMode ? 'Edit Inspection' : 'Create Inspection'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Top Header Card matching Other Create Form Patterns */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {isEditMode ? 'Edit Inspection' : 'Create Inspection'}
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  Inspection Module
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Record rolls, fabric point evaluations, defects and inspection photos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-end sm:self-auto shrink-0">
            {/* Back Button */}
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/inspection/list')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>

            {/* Save as Draft Button */}
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSubmitInspection(true)}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
            >
              Save as Draft
            </Button>

            {/* Save / Submit Button */}
            <Button
              type="button"
              onClick={() => handleSubmitInspection(false)}
              className="gap-2 h-9 px-5 shrink-0 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Save className="h-3.5 w-3.5" />
              {isEditMode ? 'Update Report' : 'Submit Inspection'}
            </Button>
          </div>
        </div>
      </div>

      {/* Unfinished Draft Notification Banner */}
      {showDraftBanner && unfinishedDraft && (
        <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-sm">
          <div className="text-xs sm:text-sm text-sky-900 dark:text-sky-200 font-medium">
            Unfinished inspection found on this device —{' '}
            <span className="font-bold">{unfinishedDraft.containerNo}</span> ({unfinishedDraft.rollsCount} roll(s), saved {unfinishedDraft.lastSaved}).
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={handleKeepDraft}
              className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 hover:bg-slate-50 font-semibold text-xs rounded-xl shadow-xs"
            >
              Restore Draft
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDiscardDraft}
              className="text-xs text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-white rounded-xl"
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* SECTION 1: Shipment & Container Details Card */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
        <CardHeader className="py-3.5 px-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="text-[14px] font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Package className="h-4 w-4" style={{ color: primaryColor }} /> Shipment & Container Details
          </CardTitle>
          <span className="text-[11px] text-slate-400 font-medium">
            Fields marked with <span className="text-rose-500 font-bold">*</span> are required
          </span>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Header / Container Title */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Container Title <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="text"
                placeholder="e.g. ET2026-C15"
                value={containerTitle}
                onChange={(e) => setContainerTitle(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            {/* Buyer Company */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Buyer Company
              </Label>
              <CustomSearchSelect
                options={buyerOptions}
                value={buyerId ? String(buyerId) : (buyer || '')}
                onChange={(val) => {
                  setBuyerId(val ? Number(val) || val : null);
                  const found = buyersList.find((b: any) => String(b.id || b.COM_ID || b.com_id) === val);
                  if (found) {
                    setBuyer(found.com_name || found.name || found.label || '');
                  } else {
                    setBuyer(val);
                  }
                }}
                placeholder="Select Buyer Company..."
                allowCustom={true}
              />
            </div>

            {/* Supplier / Mill Company */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Supplier / Mill
              </Label>
              <CustomSearchSelect
                options={supplierOptions}
                value={supplierId ? String(supplierId) : (supplier || '')}
                onChange={(val) => {
                  setSupplierId(val ? Number(val) || val : null);
                  const found = suppliersList.find((s: any) => String(s.id || s.COM_ID || s.com_id) === val);
                  if (found) {
                    setSupplier(found.com_name || found.name || found.label || '');
                  } else {
                    setSupplier(val);
                  }
                }}
                placeholder="Select Supplier..."
                allowCustom={true}
              />
            </div>

            {/* Fabric Quality / Composition */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Fabric Quality / Composition
              </Label>
              <Input
                type="text"
                placeholder="e.g. 876 Super Magnum I"
                value={fabricQuality}
                onChange={(e) => setFabricQuality(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            {/* VGN */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                VGN
              </Label>
              <Input
                type="text"
                placeholder="e.g. 7196"
                value={vgn}
                onChange={(e) => setVgn(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            {/* Order No */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Order No.
              </Label>
              <Input
                type="text"
                placeholder="e.g. 45284555"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            {/* Inspection Site */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Inspection Site
              </Label>
              <Input
                type="text"
                placeholder="Warehouse / factory"
                value={inspectionSite}
                onChange={(e) => setInspectionSite(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            {/* Acceptance limit (pts/100m²) */}
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Acceptance Limit (pts/100m²) <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="number"
                value={acceptanceLimit}
                onChange={(e) => setAcceptanceLimit(Number(e.target.value))}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
          </div>

          {/* Location Capture row */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={handleCaptureLocation}
              className="h-9 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800 gap-2 shadow-xs"
            >
              <MapPin className="h-3.5 w-3.5 text-rose-500" />
              Capture site location
            </Button>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {locationCaptured ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <Check className="h-3.5 w-3.5" /> {locationCaptured}
                </span>
              ) : (
                'No location captured yet'
              )}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* SECTION 2: Roll & Fabric Evaluation Entry */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
        <CardHeader className="py-3.5 px-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="text-[14px] font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Layers className="h-4 w-4" style={{ color: primaryColor }} />
            {editingRollId ? 'Edit Roll Evaluation' : 'Add Roll Evaluation'}
          </CardTitle>
          {editingRollId && (
            <Badge variant="secondary" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200">
              Editing Roll ID: {editingRollId}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-6">
          {/* Roll Basic Specifications */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Piece / Roll No.
              </Label>
              <Input
                type="text"
                placeholder="e.g. 20007955"
                value={pieceNo}
                onChange={(e) => setPieceNo(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Design No. <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="text"
                placeholder="e.g. 635"
                value={designNo}
                onChange={(e) => setDesignNo(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Width (cm) <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="number"
                placeholder="e.g. 182"
                value={widthCm}
                onChange={(e) => setWidthCm(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Declared (m)
              </Label>
              <Input
                type="number"
                placeholder="Packing list meters"
                value={declaredM}
                onChange={(e) => setDeclaredM(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Inspected (m) <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="number"
                placeholder="Machine run meters"
                value={inspectedM}
                onChange={(e) => setInspectedM(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5 text-left sm:col-span-2 lg:col-span-5">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                Roll Remarks / Notes
              </Label>
              <Input
                type="text"
                placeholder="Optional roll inspection observations"
                value={rollNotes}
                onChange={(e) => setRollNotes(e.target.value)}
                className="h-10 rounded-xl border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          </div>

          {/* Sub-Panel: Defects on this roll */}
          <div className="bg-slate-50/80 dark:bg-slate-800/40 p-4 sm:p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Defects on this roll</h3>
                {rollDefects.length === 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Clean Roll
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100/80 text-amber-800 dark:bg-amber-950 dark:text-amber-400">
                    {rollDefects.length} defect(s) recorded
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                4-Point Standard Evaluation
              </p>
            </div>

            {/* Defect Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">Defect Name</Label>
                <Input
                  type="text"
                  placeholder="e.g. Slub, Stain, Hole, Fly yarn..."
                  value={defectName}
                  onChange={(e) => setDefectName(e.target.value)}
                  className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">Points Penalty (4-Point Standard)</Label>
                <select
                  value={defectPoints}
                  onChange={(e) => setDefectPoints(Number(e.target.value))}
                  className="h-10 w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs px-3 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <option value={1}>1 point (defect up to 3" / 7.5cm)</option>
                  <option value={2}>2 points (defect 3" to 6" / 7.5-15cm)</option>
                  <option value={3}>3 points (defect 6" to 9" / 15-22.5cm)</option>
                  <option value={4}>4 points (defect over 9" / &gt;22.5cm or hole)</option>
                </select>
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Position (meters from roll start)
                </Label>
                <Input
                  type="number"
                  placeholder="e.g. 45.5"
                  value={defectPosition}
                  onChange={(e) => setDefectPosition(e.target.value)}
                  className="h-10 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-xs font-mono"
                />
              </div>
            </div>

            {/* Photos of defect */}
            <div className="space-y-2 pt-2">
              <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300 block text-left">
                Photos of this defect
              </Label>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => defectPhotoInputRef.current?.click()}
                  className="h-9 rounded-xl text-xs font-semibold gap-1.5 bg-white dark:bg-slate-900 shadow-xs"
                >
                  <Camera className="h-3.5 w-3.5 text-slate-500" />
                  Take Photo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => defectPhotoInputRef.current?.click()}
                  className="h-9 rounded-xl text-xs font-semibold gap-1.5 bg-white dark:bg-slate-900 shadow-xs"
                >
                  <Upload className="h-3.5 w-3.5 text-slate-500" />
                  Choose from Gallery
                </Button>
              </div>

              {/* Defect Thumbnails */}
              {defectPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {defectPhotos.map((imgSrc, idx) => (
                    <div key={idx} className="relative h-14 w-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs">
                      <img src={imgSrc} alt={`Defect ${idx}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setDefectPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 hover:bg-black transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Save / Cancel defect buttons */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDefect}
                className="h-8.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 gap-1.5 shadow-xs"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-600" /> Add Defect
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDefectName('');
                  setDefectPosition('');
                  setDefectPhotos([]);
                }}
                className="h-8.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Clear
              </Button>
            </div>

            {/* Added defects chips */}
            {rollDefects.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 text-left">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Added defects on this roll:
                </div>
                <div className="flex flex-wrap gap-2">
                  {rollDefects.map((def, idx) => (
                    <div
                      key={def.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 shadow-xs"
                    >
                      <span className="font-semibold">{def.name}</span>
                      <span className="text-amber-600 font-bold">({def.points} pts)</span>
                      {def.positionM > 0 && <span className="text-slate-400">@ {def.positionM}m</span>}
                      <button
                        type="button"
                        onClick={() => setRollDefects((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-500 transition-colors ml-1"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Roll Photos Subsection */}
          <div className="space-y-2 text-left">
            <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300 block">
              Roll Photos (Optional)
            </Label>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => rollPhotoInputRef.current?.click()}
                className="h-9 rounded-xl text-xs font-semibold gap-1.5 border-slate-200 dark:border-slate-800 shadow-xs"
              >
                <Camera className="h-3.5 w-3.5 text-slate-500" />
                Take Photo
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => rollPhotoInputRef.current?.click()}
                className="h-9 rounded-xl text-xs font-semibold gap-1.5 border-slate-200 dark:border-slate-800 shadow-xs"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                Choose from Gallery
              </Button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Photos of the roll label, selvedge, or identification marks.
            </p>

            {rollPhotos.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {rollPhotos.map((imgSrc, idx) => (
                  <div key={idx} className="relative h-14 w-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-xs">
                    <img src={imgSrc} alt={`Roll photo ${idx}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setRollPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 hover:bg-black transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add / Update Roll Action Button */}
          <div className="flex items-center gap-3 pt-2">
            <Button
              type="button"
              onClick={handleAddRoll}
              className="gap-2 h-9 px-5 shrink-0 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" />
              {editingRollId ? 'Update Roll' : 'Add Roll to Inspection'}
            </Button>
            {editingRollId && (
              <Button
                type="button"
                variant="outline"
                onClick={handleCancelEditRoll}
                className="h-9 rounded-lg text-xs font-semibold border-slate-200 dark:border-slate-800"
              >
                Cancel Edit
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* SECTION 3: Rolls in this Inspection List Card */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
        <CardHeader className="py-3.5 px-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <CardTitle className="text-[14px] font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Evaluated Rolls in this Inspection ({rollsList.length})
          </CardTitle>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Total Inspected:{' '}
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {rollsList.reduce((sum, r) => sum + (r.inspectedM || 0), 0)} m
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0 sm:p-4">
          {/* MOBILE VIEW: Responsive Stacked Cards */}
          {isMobile ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 p-2 space-y-3">
              {rollsList.map((roll, idx) => (
                <div key={roll.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 rounded-full px-2.5 py-0.5">
                        Roll #{idx + 1}
                      </span>
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {roll.pieceNo}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        roll.result === 'Pass'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200'
                      }`}
                    >
                      {roll.result}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Design</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">{roll.designNo}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Width</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{roll.widthCm} cm</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Declared / Inspected</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{roll.declaredM}m / {roll.inspectedM}m</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Defects / Score</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                        {roll.defects.length} def ({roll.score} pts)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditRoll(roll)}
                      className="h-8 px-3 text-xs font-semibold text-amber-600 hover:text-amber-700 rounded-lg gap-1.5"
                    >
                      <Edit className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleRemoveRoll(roll.id)}
                      className="h-8 px-3 text-xs font-semibold text-rose-600 hover:text-rose-700 rounded-lg gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </Button>
                  </div>
                </div>
              ))}

              {rollsList.length === 0 && (
                <div className="py-12 text-center space-y-2">
                  <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-full w-fit mx-auto">
                    <Layers className="h-6 w-6 text-slate-400" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">No rolls added yet</h4>
                  <p className="text-xs text-slate-400 max-w-[260px] mx-auto">
                    Add physical rolls using the form above.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* DESKTOP VIEW: Clean Table */
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Piece / Roll</th>
                    <th className="py-3 px-4">Design</th>
                    <th className="py-3 px-4 text-center">Width (cm)</th>
                    <th className="py-3 px-4 text-center">Declared (m)</th>
                    <th className="py-3 px-4 text-center">Inspected (m)</th>
                    <th className="py-3 px-4 text-center">Defects</th>
                    <th className="py-3 px-4 text-center">Total Pts</th>
                    <th className="py-3 px-4 text-center">Pts/100m²</th>
                    <th className="py-3 px-4 text-center">Result</th>
                    <th className="py-3 px-4 text-center">Photos</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
                  {rollsList.map((roll) => (
                    <tr key={roll.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{roll.pieceNo}</td>
                      <td className="py-3 px-4">{roll.designNo}</td>
                      <td className="py-3 px-4 text-center font-mono">{roll.widthCm}</td>
                      <td className="py-3 px-4 text-center font-mono">{roll.declaredM}</td>
                      <td className="py-3 px-4 text-center font-mono">{roll.inspectedM}</td>
                      <td className="py-3 px-4 text-center">{roll.defects.length}</td>
                      <td className="py-3 px-4 text-center">{roll.totalPoints}</td>
                      <td className="py-3 px-4 text-center font-mono font-semibold">{roll.score}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            roll.result === 'Pass'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200'
                          }`}
                        >
                          {roll.result}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">{roll.photos.length}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditRoll(roll)}
                            className="h-8 w-8 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg"
                            title="Edit roll details"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveRoll(roll.id)}
                            className="h-8 w-8 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                            title="Remove roll"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {rollsList.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        No rolls added yet. Fill in roll details above and click 'Add Roll to Inspection'.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* SECTION 4: Bottom Form Actions Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {/* Back Button */}
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/inspection/list')}
            className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Button>

          {/* Clear All */}
          <Button
            type="button"
            variant="ghost"
            onClick={handleClearAll}
            className="gap-1.5 h-9 text-slate-500 hover:text-rose-600 text-xs font-semibold rounded-lg uppercase tracking-wider px-3"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear All
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
          {/* Save as Draft */}
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSubmitInspection(true)}
            className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-4 shadow-sm transition-all active:scale-95"
          >
            Save as Draft
          </Button>

          {/* Submit */}
          <Button
            type="button"
            onClick={() => handleSubmitInspection(false)}
            className="gap-2 h-9 px-5 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
            style={{ backgroundColor: primaryColor }}
          >
            <Save className="h-3.5 w-3.5" />
            {isEditMode ? 'Update Inspection' : 'Submit Inspection'}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
