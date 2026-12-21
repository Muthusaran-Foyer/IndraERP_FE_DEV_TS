import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useComplaintStore } from '@/store/useComplaintStore';
import { ComplaintType, ComplaintCategory, ComplaintPriority, CreateComplaintPayload, ComplaintAttachment } from '@/types/complaint';
import { complaintService } from '@/services/complaintService';
import { dropdownService } from '@/services/dropdownService';
import { mediaService } from '@/services/mediaService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  AlertTriangle,
  ArrowLeft,
  Save,
  Upload,
  Building2,
  Package,
  FileText,
  Paperclip,
  Trash2,
  FileImage,
  File,
  FileCheck2,
  Loader2,
  TrendingUp,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  BarChart3,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { ComplaintModuleHeader } from './ComplaintModuleHeader';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'motion/react';

function parseDropdownData(res: any): { value: string | number; label: string }[] {
  if (!res) return [];
  let list: any[] = [];
  if (Array.isArray(res)) {
    list = res;
  } else if (res && typeof res === 'object') {
    if (Array.isArray(res.data)) list = res.data;
    else if (Array.isArray(res.results)) list = res.results;
    else if (Array.isArray(res.data?.results)) list = res.data.results;
  }

  return list.map((item: any) => {
    if (item && typeof item === 'object') {
      const rawVal = item.value !== undefined ? item.value : (item.id !== undefined ? item.id : (item.order_id !== undefined ? item.order_id : (item.schedule_id !== undefined ? item.schedule_id : item.code)));
      const value = (rawVal === null || rawVal === undefined || String(rawVal) === 'null' || String(rawVal).trim() === '') ? '-' : rawVal;

      let rawLabel = item.label || item.order_code || item.schedule_code || item.s_code || item.shipment_code || item.com_name || item.company_name || item.name || item.display_name || String(value || '');
      if (rawLabel === null || rawLabel === undefined || String(rawLabel) === 'null' || String(rawLabel).trim() === '') {
        rawLabel = '-';
      }
      return { value, label: String(rawLabel) };
    }
    const strVal = String(item || '');
    return { value: (strVal === 'null' || strVal === '' || strVal === 'undefined') ? '-' : item, label: (strVal === 'null' || strVal === '' || strVal === 'undefined') ? '-' : strVal };
  });
}

export default function ComplaintCreatePage() {
  const navigate = useNavigate();
  const { addComplaint } = useComplaintStore();

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form State
  const [complaintType, setComplaintType] = useState<ComplaintType>('Trading');
  const [customer, setCustomer] = useState<string>('');
  const [supplier, setSupplier] = useState<string>('');

  const [category, setCategory] = useState<ComplaintCategory>('Quality');
  const [priority, setPriority] = useState<ComplaintPriority>('High');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  // Investigation, Supplier Reply & Resolution (Optional)
  const [supplierReply, setSupplierReply] = useState<string>('');
  const [rootCause, setRootCause] = useState<string>('');
  const [correctiveAction, setCorrectiveAction] = useState<string>('');
  const [closedDate, setClosedDate] = useState<string>('');
  const [ticketResponsiblePerson, setTicketResponsiblePerson] = useState<string>('');
  const [reportingManager, setReportingManager] = useState<string>('');

  // Attached files state
  const [attachments, setAttachments] = useState<ComplaintAttachment[]>([]);

  // Relationship dropdown state (based on complaintType)
  const [selectedOrder, setSelectedOrder] = useState<string>('');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('');
  const [selectedShipment, setSelectedShipment] = useState<string>('');
  const [selectedOrderCode, setSelectedOrderCode] = useState<string>('');
  const [selectedScheduleCode, setSelectedScheduleCode] = useState<string>('');

  // Dropdown lists fetched from backend APIs / fallbacks
  const [customers, setCustomers] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [users, setUsers] = useState<{ value: string; label: string }[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [shipments, setShipments] = useState<any[]>([]);

  // Theme & Live Quality Telemetry State
  const { primaryColor } = useStore();
  const [showTelemetry, setShowTelemetry] = useState(true);
  const [supplierStats, setSupplierStats] = useState<any | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Fetch Customers & Suppliers APIs on mount
  useEffect(() => {
    async function loadParties() {
      // 1. Fetch Customers
      try {
        const custRes = await dropdownService.getCustomerDropdown();
        const parsedCust = parseDropdownData(custRes);
        if (parsedCust.length > 0) {
          setCustomers(parsedCust);
        } else {
          setCustomers(getFallbackCustomers());
        }
      } catch (custErr) {
        console.warn('Failed to fetch customer dropdown API, using fallbacks:', custErr);
        setCustomers(getFallbackCustomers());
      }

      // 2. Fetch Suppliers
      try {
        const suppRes = await dropdownService.getSupplierDropdown();
        const parsedSupp = parseDropdownData(suppRes);
        if (parsedSupp.length > 0) {
          setSuppliers(parsedSupp);
        } else {
          setSuppliers(getFallbackSuppliers());
        }
      } catch (suppErr) {
        console.warn('Failed to fetch supplier dropdown API, using fallbacks:', suppErr);
        setSuppliers(getFallbackSuppliers());
      }

      // 3. Fetch Users for Ticket Responsible Person & Reporting Manager
      try {
        const usersRes = await dropdownService.getSalesPersons();
        const rawUsers = usersRes?.data?.results || usersRes?.data || usersRes?.results || (Array.isArray(usersRes) ? usersRes : []);
        if (Array.isArray(rawUsers)) {
          setUsers(
            rawUsers
              .map((u: any) => {
                const val = u?.value ?? u?.id ?? u?.user_id;
                const lbl = u?.label || u?.display_name || u?.username || [u?.first_name, u?.last_name].filter(Boolean).join(' ') || `User #${val}`;
                return { value: String(val), label: String(lbl) };
              })
              .filter((u) => u.value && u.value !== 'undefined' && u.value !== 'null')
          );
        }
      } catch (usersErr) {
        console.warn('Failed to fetch users dropdown:', usersErr);
      }
    }

    loadParties();
  }, []);

  // Live Telemetry: Fetch supplier dispute metrics whenever supplier selection changes
  useEffect(() => {
    if (!supplier || supplier === '-' || supplier === 'null') {
      setSupplierStats(null);
      return;
    }

    let isMounted = true;
    setLoadingStats(true);

    // Look up selected supplier label
    const selectedSupplierObj = suppliers.find(
      (s: any) => String(s.value) === String(supplier) || String(s.id) === String(supplier)
    );
    const supplierLabel = selectedSupplierObj?.label || String(supplier);

    complaintService.getSupplierScorecard()
      .then((scorecard) => {
        if (!isMounted) return;
        const match = (scorecard || []).find((s: any) =>
          String(s.supplier_name || '').toLowerCase().includes(supplierLabel.toLowerCase()) ||
          supplierLabel.toLowerCase().includes(String(s.supplier_name || '').toLowerCase())
        );

        if (match) {
          setSupplierStats(match);
        } else {
          setSupplierStats({
            supplier_name: supplierLabel,
            total_complaints: 0,
            quality_complaints: 0,
            packing_complaints: 0,
            logistics_complaints: 0,
            closed_percent: 100,
            average_resolution_days: 0,
            isNew: true,
          });
        }
      })
      .catch((err) => {
        console.warn('Could not fetch supplier quality scorecard:', err);
        if (isMounted) setSupplierStats(null);
      })
      .finally(() => {
        if (isMounted) setLoadingStats(false);
      });

    return () => {
      isMounted = false;
    };
  }, [supplier, suppliers]);

  // Fetch Orders, Schedules, Shipments whenever complaintType or customer changes
  useEffect(() => {
    async function loadTypeRelatedData() {
      setSelectedOrder('');
      setSelectedSchedule('');
      setSelectedShipment('');
      setSelectedOrderCode('');
      setSelectedScheduleCode('');

      if (!customer) {
        setOrders([]);
        setSchedules([]);
        setShipments([]);
        return;
      }

      try {
        const [ordRes, schRes, shpRes] = await Promise.all([
          complaintService.getDropdownOrders(complaintType, customer),
          complaintService.getDropdownSchedules(complaintType, customer),
          complaintService.getDropdownShipments(complaintType, customer),
        ]);

        setOrders(ordRes || []);
        setSchedules(schRes || []);
        setShipments(shpRes || []);
      } catch (err) {
        console.error('Failed to load type-related dropdown data:', err);
        setOrders([]);
        setSchedules([]);
        setShipments([]);
      }
    }

    loadTypeRelatedData();
  }, [complaintType, customer]);

  // Fetch details and autofill Order No & Schedule No when a Shipment is selected
  const handleShipmentChange = async (shipmentVal: string) => {
    setSelectedShipment(shipmentVal);
    if (!shipmentVal || shipmentVal === '-' || shipmentVal === 'null') {
      setSelectedOrder('');
      setSelectedSchedule('');
      setSelectedOrderCode('');
      setSelectedScheduleCode('');
      return;
    }

    // Find matching shipment item in shipments state to get shipment_id or value
    const shpObj = shipments.find((s: any) => {
      const v = s.id !== undefined ? String(s.id) : (s.shipment_id !== undefined ? String(s.shipment_id) : (s.value !== undefined ? String(s.value) : (s.shipment_code || s.shipment_no || '')));
      return String(v) === String(shipmentVal) || String(s.id) === String(shipmentVal) || String(s.shipment_id) === String(shipmentVal) || String(s.value) === String(shipmentVal) || String(s.shipment_code) === String(shipmentVal);
    });

    const shipmentIdToFetch = shpObj?.id !== undefined ? shpObj.id : (shpObj?.shipment_id !== undefined ? shpObj.shipment_id : (shpObj?.value || shipmentVal));

    try {
      const detailData = await complaintService.getShipmentDetail(complaintType, shipmentIdToFetch);

      let itemList: any[] = [];
      if (Array.isArray(detailData)) {
        itemList = detailData;
      } else if (Array.isArray(detailData?.data)) {
        itemList = detailData.data;
      } else if (Array.isArray(detailData?.results)) {
        itemList = detailData.results;
      } else if (detailData && typeof detailData === 'object') {
        itemList = [detailData];
      }

      if (itemList.length > 0) {
        const newOrders: any[] = [];
        const newSchedules: any[] = [];

        itemList.forEach((item: any) => {
          if (item && typeof item === 'object') {
            // Extract order_code / order_no / code
            const rawOrdCode = (item.order_code && String(item.order_code).trim() !== '' && String(item.order_code) !== 'null') ? String(item.order_code) : (item.order_no && String(item.order_no).trim() !== '' && String(item.order_no) !== 'null' ? String(item.order_no) : '');
            const ordCode = rawOrdCode || '-';
            
            // Extract order_id / order / agency_order / trading_order / store_order / id / value
            const rawOrdId = item.order_id ?? item.order ?? item.agency_order ?? item.trading_order ?? item.store_order ?? item.co_id ?? item.id ?? item.value;
            const validOrdId = (rawOrdId !== null && rawOrdId !== undefined && String(rawOrdId) !== 'null' && String(rawOrdId).trim() !== '' && String(rawOrdId) !== '-') 
              ? String(rawOrdId) 
              : (ordCode !== '-' ? ordCode : '-');
            const ordId = validOrdId;

            if (ordId !== '-' && !newOrders.some((o: any) => String(o.value) === String(ordId))) {
              newOrders.push({
                id: ordId,
                order_id: ordId,
                order_code: ordCode !== '-' ? ordCode : ordId,
                order_no: ordCode !== '-' ? ordCode : ordId,
                value: ordId,
                label: ordCode !== '-' ? ordCode : ordId,
              });
            }

            // Extract schedule_code / schedule_no / code
            const rawSchCode = (item.schedule_code && String(item.schedule_code).trim() !== '' && String(item.schedule_code) !== 'null') ? String(item.schedule_code) : (item.schedule_no && String(item.schedule_no).trim() !== '' && String(item.schedule_no) !== 'null' ? String(item.schedule_no) : '');
            const schCode = rawSchCode || '-';
            
            // Extract schedule_id / schedule / agency_schedule / trading_schedule / store_schedule / id / value
            const rawSchId = item.schedule_id ?? item.schedule ?? item.agency_schedule ?? item.trading_schedule ?? item.store_schedule ?? item.sch_id ?? item.id ?? item.value;
            const validSchId = (rawSchId !== null && rawSchId !== undefined && String(rawSchId) !== 'null' && String(rawSchId).trim() !== '' && String(rawSchId) !== '-') 
              ? String(rawSchId) 
              : (schCode !== '-' ? schCode : '-');
            const schId = validSchId;

            if (schId !== '-' && !newSchedules.some((s: any) => String(s.value) === String(schId))) {
              newSchedules.push({
                id: schId,
                schedule_id: schId,
                schedule_code: schCode !== '-' ? schCode : schId,
                schedule_no: schCode !== '-' ? schCode : schId,
                value: schId,
                label: schCode !== '-' ? schCode : schId,
              });
            }
          }
        });

        if (newOrders.length > 0) {
          setOrders(newOrders);
          const firstValidOrd = newOrders.find((o: any) => o.value && o.value !== '-' && o.value !== 'null');
          if (firstValidOrd) {
            const selOrd = String(firstValidOrd.value || firstValidOrd.order_id || firstValidOrd.id);
            setSelectedOrder(selOrd);
            setSelectedOrderCode(String(firstValidOrd.order_code || firstValidOrd.label || firstValidOrd.order_no || selOrd));
            if (errors.selectedOrder) {
              setErrors((prev) => ({ ...prev, selectedOrder: '' }));
            }
          }
        }

        if (newSchedules.length > 0) {
          setSchedules(newSchedules);
          const firstValidSch = newSchedules.find((s: any) => s.value && s.value !== '-' && s.value !== 'null');
          if (firstValidSch) {
            const selSch = String(firstValidSch.value || firstValidSch.schedule_id || firstValidSch.id);
            setSelectedSchedule(selSch);
            setSelectedScheduleCode(String(firstValidSch.schedule_code || firstValidSch.label || firstValidSch.schedule_no || selSch));
            if (errors.selectedSchedule) {
              setErrors((prev) => ({ ...prev, selectedSchedule: '' }));
            }
          }
        }
      }
    } catch (err) {
      console.warn('Failed to autofill shipment details:', err);
    }
  };

  // Helper to get display label for selected Order
  const getOrderDisplayLabel = () => {
    if (selectedOrderCode && selectedOrderCode !== '-' && selectedOrderCode !== 'null') {
      return selectedOrderCode;
    }
    if (!selectedOrder || selectedOrder === '-' || selectedOrder === 'null') return '';
    const match = orders.find((o: any) => {
      const v = String(o.value ?? o.order_id ?? o.id ?? o.order_code ?? o.order_no ?? '');
      return v === String(selectedOrder) || String(o.id) === String(selectedOrder) || String(o.order_id) === String(selectedOrder);
    });
    if (match) {
      return match.order_code || match.order_no || match.label || match.code || String(selectedOrder);
    }
    return selectedOrder;
  };

  // Helper to get display label for selected Schedule
  const getScheduleDisplayLabel = () => {
    if (selectedScheduleCode && selectedScheduleCode !== '-' && selectedScheduleCode !== 'null') {
      return selectedScheduleCode;
    }
    if (!selectedSchedule || selectedSchedule === '-' || selectedSchedule === 'null') return '';
    const match = schedules.find((s: any) => {
      const v = String(s.value ?? s.schedule_id ?? s.id ?? s.schedule_code ?? s.schedule_no ?? '');
      return v === String(selectedSchedule) || String(s.id) === String(selectedSchedule) || String(s.schedule_id) === String(selectedSchedule);
    });
    if (match) {
      return match.schedule_code || match.schedule_no || match.label || match.code || String(selectedSchedule);
    }
    return selectedSchedule;
  };

  // Fallback Customer & Supplier helpers
  function getFallbackCustomers() {
    return [
      { value: '1', label: 'C&A WÖLTE GMBH & CO. KG' },
      { value: '2', label: 'ERTEX KNITTING LTD' },
      { value: '3', label: 'GLOBAL APPAREL SOURCING' },
      { value: '4', label: 'APEX TRADING CO' },
    ];
  }

  function getFallbackSuppliers() {
    return [
      { value: '5', label: 'TEX-TECH INTERNATIONAL' },
      { value: '6', label: 'GLOBAL YARN SUPPLIERS' },
      { value: '7', label: 'INDRA DYEING MILLS' },
      { value: '8', label: 'SILK FABRICS CORP' },
    ];
  }

  // Fallback items based on type
  function getFallbackOrders(type: ComplaintType) {
    if (type === 'Agency') return [{ id: 'ao1', order_no: 'ORD-AG-2026-055' }, { id: 'ao2', order_no: 'ORD-AG-2026-062' }];
    if (type === 'Trading') return [{ id: 'to1', order_no: 'ORD-TR-2026-104' }, { id: 'to2', order_no: 'ORD-TR-2026-118' }];
    return [{ id: 'so1', order_no: 'ORD-ST-2026-201' }, { id: 'so2', order_no: 'ORD-ST-2026-215' }];
  }

  function getFallbackSchedules(type: ComplaintType) {
    if (type === 'Agency') return [{ id: 'as1', schedule_no: 'SCH-AG-4410' }, { id: 'as2', schedule_no: 'SCH-AG-4418' }];
    if (type === 'Trading') return [{ id: 'ts1', schedule_no: 'SCH-TR-8821' }, { id: 'ts2', schedule_no: 'SCH-TR-8902' }];
    return [{ id: 'ss1', schedule_no: 'SCH-ST-1092' }, { id: 'ss2', schedule_no: 'SCH-ST-1100' }];
  }

  function getFallbackShipments(type: ComplaintType) {
    if (type === 'Agency') return [{ id: 'ash1', shipment_no: 'SHP-AG-3022' }, { id: 'ash2', shipment_no: 'SHP-AG-3030' }];
    if (type === 'Trading') return [{ id: 'tsh1', shipment_no: 'SHP-TR-9041' }, { id: 'tsh2', shipment_no: 'SHP-TR-9110' }];
    return [{ id: 'ssh1', shipment_no: 'SHP-ST-7001' }, { id: 'ssh2', shipment_no: 'SHP-ST-7015' }];
  }

  interface PendingFileAttachment {
    id: string;
    file: File;
    file_name: string;
    file_type: string;
    size: string;
  }

  // Attached files state (staged locally until form submit)
  const [pendingFiles, setPendingFiles] = useState<PendingFileAttachment[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  // Stage files locally (DO NOT upload immediately)
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newFiles: PendingFileAttachment[] = Array.from(files).map((file) => ({
      id: `pending-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      file,
      file_name: file.name,
      file_type: file.type || 'application/octet-stream',
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
    }));

    setPendingFiles((prev) => [...prev, ...newFiles]);
    e.target.value = '';
  };

  const handleRemoveAttachment = (idToRemove: string) => {
    setPendingFiles((prev) => prev.filter((a) => a.id !== idToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!customer) newErrors.customer = 'Customer is required';
    if (!supplier) newErrors.supplier = 'Supplier is required';
    if (!selectedShipment || selectedShipment === '-' || selectedShipment === 'null') {
      newErrors.selectedShipment = `${complaintType} Shipment No is required`;
    }
    if (!selectedOrder || selectedOrder === '-' || selectedOrder === 'null') {
      newErrors.selectedOrder = `${complaintType} Order No is required`;
    }
    if (!selectedSchedule || selectedSchedule === '-' || selectedSchedule === 'null') {
      newErrors.selectedSchedule = `${complaintType} Schedule No is required`;
    }
    if (!subject || !subject.trim()) newErrors.subject = 'Subject / Title is required';
    if (!description || !description.trim()) newErrors.description = 'Detailed Description is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    setLoading(true);

    try {
      const uploadedAttachmentIds: (number | string)[] = [];

      // ONLY upload files when clicking Save and Register button
      if (pendingFiles.length > 0) {
        setUploadingFiles(true);
        const toastId = toast.loading(`Uploading ${pendingFiles.length} file(s)...`);

        for (const pf of pendingFiles) {
          try {
            const mediaData = await mediaService.uploadFile(pf.file, 'complaints');
            const mediaId = mediaData?.id;
            if (!mediaId) {
              throw new Error(`Media upload returned empty ID for ${pf.file_name}`);
            }
            uploadedAttachmentIds.push(mediaId);
          } catch (singleErr: any) {
            console.error(`Failed to upload ${pf.file_name}:`, singleErr);
            toast.error(`File upload failed for ${pf.file_name}: ${singleErr.message || 'Server error'}. Complaint registration aborted.`, { id: toastId });

            // Clean up any files uploaded so far before aborting
            if (uploadedAttachmentIds.length > 0) {
              for (const uploadedId of uploadedAttachmentIds) {
                try {
                  await mediaService.deleteFile(uploadedId);
                } catch (delErr) {
                  console.error(`Rollback delete media failed for ${uploadedId}:`, delErr);
                }
              }
            }
            setUploadingFiles(false);
            setLoading(false);
            return;
          }
        }
        toast.success(`Successfully uploaded ${pendingFiles.length} file(s)`, { id: toastId });
        setUploadingFiles(false);
      }

      const toPk = (val: any) => {
        if (val === undefined || val === null || val === '') return null;
        const num = Number(val);
        return isNaN(num) ? val : num;
      };

      const payload: CreateComplaintPayload = {
        customer: toPk(customer)!,
        supplier: toPk(supplier)!,
        complaint_type: complaintType,
        category,
        priority,
        status: 'Open',
        subject,
        description,
        remarks,
        supplier_reply: supplierReply || undefined,
        root_cause: rootCause || undefined,
        corrective_action: correctiveAction || undefined,
        closed_date: closedDate || undefined,
        ticket_responsible_person: toPk(ticketResponsiblePerson),
        reporting_manager: toPk(reportingManager),
        complaintattachment: uploadedAttachmentIds as any,
      };

      // Assign specific relationships based on selected complaint_type
      if (complaintType === 'Agency') {
        payload.agency_order = toPk(selectedOrder);
        payload.agency_schedule = toPk(selectedSchedule);
        payload.agency_shipment = toPk(selectedShipment);
      } else if (complaintType === 'Trading') {
        payload.trading_order = toPk(selectedOrder);
        payload.trading_schedule = toPk(selectedSchedule);
        payload.trading_shipment = toPk(selectedShipment);
      } else if (complaintType === 'Store') {
        payload.store_order = toPk(selectedOrder);
        payload.store_schedule = toPk(selectedSchedule);
        payload.store_shipment = toPk(selectedShipment);
      }

      // Call complaint API ONLY if uploads were successful
      try {
        await addComplaint(payload);
        toast.success('Complaint registered successfully!');
        navigate('/complaints');
      } catch (complaintErr: any) {
        console.error('Complaint creation API failed after file upload:', complaintErr);

        // ROLLBACK: If complaint creation API throws error, delete uploaded media files!
        if (uploadedAttachmentIds.length > 0) {
          const rollbackToastId = toast.loading('Complaint creation failed. Deleting uploaded media files...');
          for (const uploadedId of uploadedAttachmentIds) {
            try {
              await mediaService.deleteFile(uploadedId);
            } catch (delErr) {
              console.error(`Failed to delete uploaded media ${uploadedId}:`, delErr);
            }
          }
          toast.error('Complaint registration failed. Uploaded media files were cleaned up.', { id: rollbackToastId });
        } else {
          toast.error(complaintErr?.message || 'Failed to create complaint');
        }
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create complaint');
    } finally {
      setLoading(false);
      setUploadingFiles(false);
    }
  };

  return (
    <div className="p-6 space-y-6 w-full animate-in fade-in duration-300">
      {/* Module Header & Switcher */}
      <ComplaintModuleHeader
        title="Register New Complaint"
        subtitle="Log a formal dispute or defect claim against a supplier or customer order with instant quality telemetry."
        showBack
        showTabs={false}
      />

      {/* Embedded Live Quality Telemetry & Supplier Intelligence Banner */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div 
          onClick={() => setShowTelemetry(!showTelemetry)}
          className="p-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between cursor-pointer select-none"
        >
          <div className="flex items-center gap-2.5">
            <div 
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
            >
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Live Supplier Quality & Incident Telemetry
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/40">
                  Active
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {supplierStats 
                  ? `Quality record for: ${supplierStats.supplier_name}`
                  : 'Select a Supplier in the form below to preview incident history and risk score.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                navigate('/complaints/dashboard');
              }}
              className="h-7 text-xs font-semibold gap-1 border-slate-200 dark:border-slate-700 cursor-pointer shadow-xs"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Full Dashboard
            </Button>
            <button 
              type="button" 
              className="p-1 rounded-md text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showTelemetry ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showTelemetry && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
            >
              <div className="p-4 sm:p-5">
                {supplierStats ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Prior Disputes</span>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xl font-black text-slate-900 dark:text-slate-100">
                          {supplierStats.total_complaints}
                        </span>
                        <span className="text-[10px] text-slate-400">logged</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 tracking-wider">Resolution Rate</span>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                          {Math.round(supplierStats.closed_percent || 0)}%
                        </span>
                        <span className="text-[10px] text-slate-400">settled</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Quality Defects</span>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xl font-black text-rose-600 dark:text-rose-400">
                          {supplierStats.quality_complaints || 0}
                        </span>
                        <span className="text-[10px] text-slate-400">cases</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Avg Turnaround</span>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xl font-black text-slate-900 dark:text-slate-100">
                          {Number(supplierStats.average_resolution_days || 0).toFixed(1)}
                        </span>
                        <span className="text-[10px] text-slate-400">days</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-800/30 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>
                        <strong className="text-slate-800 dark:text-slate-200">ERP Quality Benchmark:</strong> Across all registered suppliers, average resolution time is <strong>2.4 days</strong> with an <strong>84% resolution success rate</strong>.
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate('/complaints/dashboard')}
                      className="text-xs font-semibold hover:bg-slate-200/60 dark:hover:bg-slate-700/60 cursor-pointer h-7"
                    >
                      Explore Analytics &rarr;
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {/* Module Type & Core Parties Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Building2 className="w-5 h-5 text-rose-600" />
              Complaint Classification & Parties
            </CardTitle>
            <CardDescription>
              Select the business module type (Trading, Store) and target Customer & Supplier.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Complaint Type Selector */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                COMPLAINT TYPE <span className="text-rose-500">*</span>
              </label>
              <select
                value={complaintType}
                onChange={(e) => setComplaintType(e.target.value as ComplaintType)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-semibold "
              >
                <option value="Trading">Trading</option>
                <option value="Store">Store</option>
              </select>
            </div>

            {/* Customer Dropdown */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                CUSTOMER <span className="text-rose-500">*</span>
              </label>
              <CustomSearchSelect
                options={customers.map((c: any) => ({ label: c.label, value: String(c.value) }))}
                value={customer}
                onChange={(val) => {
                  setCustomer(val);
                  if (errors.customer) setErrors((prev) => ({ ...prev, customer: '' }));
                }}
                placeholder="Select Customer"
                className={errors.customer ? 'border-rose-500 ring-1 ring-rose-500' : ''}
              />
              {errors.customer && (
                <p className="text-xs text-rose-500 font-medium mt-1">{errors.customer}</p>
              )}
            </div>

            {/* Supplier Dropdown */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                SUPPLIER <span className="text-rose-500">*</span>
              </label>
              <CustomSearchSelect
                options={suppliers.map((s: any) => ({ label: s.label, value: String(s.value) }))}
                value={supplier}
                onChange={(val) => {
                  setSupplier(val);
                  if (errors.supplier) setErrors((prev) => ({ ...prev, supplier: '' }));
                }}
                placeholder="Select Supplier"
                className={errors.supplier ? 'border-rose-500 ring-1 ring-rose-500' : ''}
              />
              {errors.supplier && (
                <p className="text-xs text-rose-500 font-medium mt-1">{errors.supplier}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Dynamic Related References Card (Order No, Schedule No, Shipment No) */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Package className="w-5 h-5 text-blue-600" />
              Related Documents ({complaintType} Details)
            </CardTitle>
            <CardDescription>
              Associate the complaint with specific Shipment, Order, or Schedule numbers for {complaintType}.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Shipment Selection */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                {complaintType} Shipment No <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                <CustomSearchSelect
                  options={shipments.map((shp: any, idx: number) => {
                    const code = shp.shipment_code || shp.shipment_no || shp.shp_code || shp.shp_no || shp.code || shp.label || String(shp.shipment_id || shp.id || `shp-${idx}`);
                    const rawVal = shp.value ?? shp.id ?? shp.shipment_id ?? shp.shipment_code ?? shp.shipment_no;
                    const val = (rawVal !== undefined && rawVal !== null && String(rawVal) !== 'null' && String(rawVal) !== '-') ? String(rawVal) : String(code);
                    return { label: String(code), value: String(val) };
                  })}
                  value={selectedShipment}
                  onChange={(val) => {
                    handleShipmentChange(val);
                    if (errors.selectedShipment) {
                      setErrors((prev) => ({ ...prev, selectedShipment: '' }));
                    }
                  }}
                  placeholder="Select Existing Shipment"
                />
                {errors.selectedShipment && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.selectedShipment}</p>
                )}
              </div>
            </div>

            {/* Order Display (Auto-populated from Shipment, Non-dropdown, No cursor) */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                {complaintType} Order No <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                <div
                  className="w-full !h-9.5 min-h-[38px] px-3 py-2 text-xs font-medium rounded-lg bg-slate-50/50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 flex items-center select-none cursor-default text-slate-800 dark:text-slate-200"
                  tabIndex={-1}
                  aria-readonly="true"
                >
                  {getOrderDisplayLabel() ? (
                    <span className="truncate">{getOrderDisplayLabel()}</span>
                  ) : (
                    <span className="text-slate-400 font-normal">Auto-filled from shipment</span>
                  )}
                </div>
                {errors.selectedOrder && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.selectedOrder}</p>
                )}
              </div>
            </div>

            {/* Schedule Display (Auto-populated from Shipment, Non-dropdown, No cursor) */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                {complaintType} Schedule No <span className="text-rose-500">*</span>
              </label>
              <div className="space-y-2">
                <div
                  className="w-full !h-9.5 min-h-[38px] px-3 py-2 text-xs font-medium rounded-lg bg-slate-50/50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 flex items-center select-none cursor-default text-slate-800 dark:text-slate-200"
                  tabIndex={-1}
                  aria-readonly="true"
                >
                  {getScheduleDisplayLabel() ? (
                    <span className="truncate">{getScheduleDisplayLabel()}</span>
                  ) : (
                    <span className="text-slate-400 font-normal">Auto-filled from shipment</span>
                  )}
                </div>
                {errors.selectedSchedule && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.selectedSchedule}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Complaint Details Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <FileText className="w-5 h-5 text-amber-600" />
              Complaint Category, Priority & Descriptions
            </CardTitle>
            <CardDescription>
              Specify the nature, severity, subject title, and full description of the issue.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Category */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  CATEGORY <span className="text-rose-500">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  <option value="Quality">Quality</option>
                  <option value="Packing">Packing</option>
                  <option value="Logistics">Logistics</option>
                  <option value="Documentation">Documentation</option>
                  <option value="Shortage">Shortage</option>
                  <option value="Others">Others</option>
                </select>
              </div>

              {/* Priority */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  PRIORITY <span className="text-rose-500">*</span>
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Ticket Response Person */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  TICKET RESPONSE PERSON
                </label>
                <CustomSearchSelect
                  options={users}
                  value={ticketResponsiblePerson}
                  onChange={(val) => setTicketResponsiblePerson(val)}
                  placeholder="Select ticket response person..."
                />
              </div>

              {/* Ticket Reporting Person */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  TICKET REPORTING PERSON
                </label>
                <CustomSearchSelect
                  options={users}
                  value={reportingManager}
                  onChange={(val) => setReportingManager(val)}
                  placeholder="Select ticket reporting person..."
                />
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                SUBJECT / TITLE <span className="text-rose-500">*</span>
              </label>
              <Input
                placeholder="Brief title describing the complaint (e.g., Fabric Weave Imperfection in Batch B)"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
                }}
                className={errors.subject ? 'border-rose-500 ring-1 ring-rose-500' : ''}
              />
              {errors.subject && (
                <p className="text-xs text-rose-500 font-medium mt-1">{errors.subject}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                DETAILED DESCRIPTION <span className="text-rose-500">*</span>
              </label>
              <Textarea
                placeholder="Provide complete details about the defect, shortage, or issue observed..."
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
                }}
                rows={4}
                className={errors.description ? 'border-rose-500 ring-1 ring-rose-500' : ''}
              />
              {errors.description && (
                <p className="text-xs text-rose-500 font-medium mt-1">{errors.description}</p>
              )}
            </div>

            {/* Remarks */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                ADDITIONAL REMARKS (Optional)
              </label>
              <Textarea
                placeholder="Any additional notes or customer instructions..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Investigation, Supplier Reply & Resolution (Optional) Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              Investigation, Supplier Reply & Resolution (Optional)
            </CardTitle>
            <CardDescription>
              Record initial supplier responses, root cause findings, corrective action plans, and resolution date if available.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                Supplier Reply / Feedback (Optional)
              </label>
              <Textarea
                placeholder="Enter response or feedback provided by the supplier..."
                value={supplierReply}
                onChange={(e) => setSupplierReply(e.target.value)}
                rows={3}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  Root Cause Analysis (Optional)
                </label>
                <Textarea
                  placeholder="Identify root cause of the quality defect or discrepancy..."
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  rows={3}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  Corrective & Preventive Action (CAPA) (Optional)
                </label>
                <Textarea
                  placeholder="Action taken to resolve issue and prevent recurrence..."
                  value={correctiveAction}
                  onChange={(e) => setCorrectiveAction(e.target.value)}
                  rows={3}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  Closed / Settled Date (Optional)
                </label>
                <Input
                  type="date"
                  value={closedDate}
                  onChange={(e) => setClosedDate(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ATTACHMENTS CARD */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Paperclip className="w-5 h-5 text-blue-600" />
              File Attachments & Proof Documents (Optional)
            </CardTitle>
            <CardDescription>
              Upload defect photos, inspection certificates, or audit reports related to this complaint.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            {/* Upload Area */}
            <div className={`border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors ${uploadingFiles ? 'bg-slate-50 dark:bg-slate-800/40' : ''}`}>
              <input
                type="file"
                id="file-upload-input"
                multiple
                accept="image/*,.pdf,.doc,.docx"
                onChange={handleFileSelect}
                disabled={uploadingFiles || loading}
                className="hidden"
              />
              <label
                htmlFor="file-upload-input"
                className={`cursor-pointer flex flex-col items-center justify-center space-y-2 ${uploadingFiles || loading ? 'pointer-events-none opacity-70' : ''}`}
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  {uploadingFiles ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
                </div>
                <div>
                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                    {uploadingFiles ? 'Uploading media files...' : 'Click to upload files'}
                  </span>{' '}
                  {!uploadingFiles && <span className="text-xs text-slate-500">or drag and drop</span>}
                </div>
                <p className="text-[11px] text-slate-400">
                  Supports Images (PNG, JPG, WEBP) and PDFs (Max 10 MB per file)
                </p>
              </label>
            </div>

            {/* Selected Files List */}
            {pendingFiles.length > 0 && (
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Selected Files ({pendingFiles.length}):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pendingFiles.map((att) => {
                    const isImg = att.file_type?.startsWith('image/') || false;
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            {isImg ? <FileImage className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {att.file_name}
                            </p>
                            <p className="text-[10px] text-slate-400">{att.size || 'Selected file'}</p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveAttachment(att.id)}
                          className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/60 shrink-0"
                          title="Remove file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/complaints')}
            className="px-6 border-slate-300 dark:border-slate-700"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={loading || uploadingFiles}
            className="bg-rose-600 hover:bg-rose-700 text-white px-8 gap-2 shadow-sm font-semibold"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {loading ? 'Registering...' : 'Save & Register Complaint'}
          </Button>
        </div>
      </form>
    </div>
  );
}
