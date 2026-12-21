import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useComplaintStore } from '@/store/useComplaintStore';
import { ComplaintType, ComplaintCategory, ComplaintPriority, ComplaintStatus, UpdateComplaintPayload, ComplaintAttachment } from '@/types/complaint';
import { dropdownService } from '@/services/dropdownService';
import { complaintService } from '@/services/complaintService';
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
import { AlertTriangle, ArrowLeft, Save, ShieldCheck, FileCheck2, Clock, CheckCircle2, Paperclip, Upload, Trash2, FileImage, FileText, File, Loader2, Building2, Store } from 'lucide-react';
import { toast } from 'sonner';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';

export default function ComplaintEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { fetchComplaintById, updateComplaint } = useComplaintStore();

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  // Dropdown Lists State
  const [customers, setCustomers] = useState<{ value: string | number; label: string }[]>([]);
  const [suppliers, setSuppliers] = useState<{ value: string | number; label: string }[]>([]);
  const [shipments, setShipments] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);

  // Selected Form State
  const [customer, setCustomer] = useState<string | number>('');
  const [supplier, setSupplier] = useState<string | number>('');
  const [complaintType, setComplaintType] = useState<ComplaintType>('Trading');

  const [selectedShipment, setSelectedShipment] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<string>('');
  const [selectedSchedule, setSelectedSchedule] = useState<string>('');
  const [selectedOrderCode, setSelectedOrderCode] = useState<string>('');
  const [selectedScheduleCode, setSelectedScheduleCode] = useState<string>('');

  const [category, setCategory] = useState<ComplaintCategory>('Quality');
  const [priority, setPriority] = useState<ComplaintPriority>('High');
  const [status, setStatus] = useState<ComplaintStatus>('Open');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  // Investigation & Resolution
  const [supplierReply, setSupplierReply] = useState<string>('');
  const [rootCause, setRootCause] = useState<string>('');
  const [correctiveAction, setCorrectiveAction] = useState<string>('');
  const [closedDate, setClosedDate] = useState<string>('');
  const [ticketResponsiblePerson, setTicketResponsiblePerson] = useState<string>('');
  const [reportingManager, setReportingManager] = useState<string>('');
  const [users, setUsers] = useState<{ value: string; label: string }[]>([]);
  const [remarks, setRemarks] = useState<string>('');
  const [attachments, setAttachments] = useState<ComplaintAttachment[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load Dropdown Options (Customers & Suppliers)
  useEffect(() => {
    async function loadDropdowns() {
      try {
        const [custRes, suppRes, usersRes] = await Promise.all([
          dropdownService.getCustomers(),
          dropdownService.getSuppliers(),
          dropdownService.getSalesPersons(),
        ]);

        const custData = custRes?.data || custRes?.results || (Array.isArray(custRes) ? custRes : []);
        if (Array.isArray(custData)) {
          setCustomers(custData.map((c: any) => ({
            value: c.value !== undefined ? c.value : (c.id !== undefined ? c.id : c.com_id),
            label: c.label || c.com_name || c.name || `Customer #${c.value || c.id}`,
          })));
        }

        const suppData = suppRes?.data || suppRes?.results || (Array.isArray(suppRes) ? suppRes : []);
        if (Array.isArray(suppData)) {
          setSuppliers(suppData.map((s: any) => ({
            value: s.value !== undefined ? s.value : (s.id !== undefined ? s.id : s.com_id),
            label: s.label || s.com_name || s.name || `Supplier #${s.value || s.id}`,
          })));
        }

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
      } catch (err) {
        console.warn('Failed to load customers/suppliers dropdown options:', err);
      }
    }

    loadDropdowns();
  }, []);

  // Fetch Complaint Data on Mount from GET /api/complaints/{id}/
  useEffect(() => {
    async function loadData() {
      if (!id) return;
      setFetching(true);

      const mapValueOrDash = (val: any) => {
        if (val === null || val === undefined || val === '' || String(val) === 'null' || String(val) === 'undefined') {
          return '-';
        }
        return String(val);
      };

      const extractRefId = (ref: any) => {
        if (ref === null || ref === undefined || ref === '' || ref === 'null' || ref === 'undefined') {
          return '-';
        }
        if (typeof ref === 'object') {
          const val = ref.id ?? ref.order_no ?? ref.co_code ?? ref.schedule_no ?? ref.sch_code ?? ref.shipment_no ?? ref.shp_code ?? ref.code ?? ref.name;
          return mapValueOrDash(val);
        }
        return mapValueOrDash(ref);
      };

      const data = await fetchComplaintById(id);
      if (data) {
        const cType = data.complaint_type || '-';
        setComplaintType(cType as any);

        const custVal = typeof data.customer === 'object'
          ? (data.customer?.id ?? data.customer?.com_name ?? data.customer?.name ?? '-')
          : mapValueOrDash(data.customer);

        const suppVal = typeof data.supplier === 'object'
          ? (data.supplier?.id ?? data.supplier?.com_name ?? data.supplier?.name ?? '-')
          : mapValueOrDash(data.supplier);

        setCustomer(custVal);
        setSupplier(suppVal);

        setCategory(data.category || '-');
        setPriority(data.priority || '-');
        setStatus(data.status || '-');

        setSubject(mapValueOrDash(data.subject));
        setDescription(mapValueOrDash(data.description));

        setSupplierReply(mapValueOrDash(data.supplier_reply));
        setRootCause(mapValueOrDash(data.root_cause));
        setCorrectiveAction(mapValueOrDash(data.corrective_action));

        let formattedClosedDate = '-';
        if (data.closed_date) {
          const dStr = String(data.closed_date).split('T')[0];
          formattedClosedDate = dStr && dStr !== 'null' && dStr !== 'undefined' ? dStr : '-';
        }
        setClosedDate(formattedClosedDate);

        setRemarks(mapValueOrDash(data.remarks));
        setAttachments(Array.isArray(data.complaintattachment) ? data.complaintattachment : []);

        const respRaw = typeof data.ticket_responsible_person === 'object' && data.ticket_responsible_person !== null
          ? data.ticket_responsible_person.id
          : data.ticket_responsible_person;
        const mgrRaw = typeof data.reporting_manager === 'object' && data.reporting_manager !== null
          ? data.reporting_manager.id
          : data.reporting_manager;
        setTicketResponsiblePerson(respRaw !== undefined && respRaw !== null && String(respRaw) !== 'null' ? String(respRaw) : '');
        setReportingManager(mgrRaw !== undefined && mgrRaw !== null && String(mgrRaw) !== 'null' ? String(mgrRaw) : '');

        // Map Order, Schedule, Shipment directly from API response based on module type
        let ordVal = '-';
        let schVal = '-';
        let shpVal = '-';
        let ordCode = '';
        let schCode = '';

        if (cType === 'Agency') {
          ordVal = extractRefId(data.agency_order);
          schVal = extractRefId(data.agency_schedule);
          shpVal = extractRefId(data.agency_shipment);
          ordCode = (data.agency_order as any)?.so_code || (data.agency_order as any)?.order_no || '';
          schCode = (data.agency_schedule as any)?.sh_code || (data.agency_schedule as any)?.schedule_no || '';
        } else if (cType === 'Trading') {
          ordVal = extractRefId(data.trading_order);
          schVal = extractRefId(data.trading_schedule);
          shpVal = extractRefId(data.trading_shipment);
          ordCode = (data.trading_order as any)?.so_code || (data.trading_order as any)?.order_no || '';
          schCode = (data.trading_schedule as any)?.sh_code || (data.trading_schedule as any)?.schedule_no || '';
        } else if (cType === 'Store') {
          ordVal = extractRefId(data.store_order);
          schVal = extractRefId(data.store_schedule);
          shpVal = extractRefId(data.store_shipment);
          ordCode = (data.store_order as any)?.so_code || (data.store_order as any)?.order_no || '';
          schCode = (data.store_schedule as any)?.sh_code || (data.store_schedule as any)?.schedule_no || '';
        }

        setSelectedOrder(ordVal);
        setSelectedSchedule(schVal);
        setSelectedShipment(shpVal);
        setSelectedOrderCode(ordCode);
        setSelectedScheduleCode(schCode);
      } else {
        toast.error('Complaint not found');
        navigate('/complaints');
      }
      setFetching(false);
    }

    loadData();
  }, [id]);

  // Fetch shipments, orders, and schedules when customer or complaintType changes
  useEffect(() => {
    async function fetchRelatedDropdowns() {
      if (!customer) {
        setShipments([]);
        setOrders([]);
        setSchedules([]);
        return;
      }

      try {
        const selectedCustObj = customers.find(c => String(c.value) === String(customer));
        const customerIdToPass = selectedCustObj?.value !== undefined ? selectedCustObj.value : customer;

        const [shipmentData, orderData, scheduleData] = await Promise.all([
          complaintService.getDropdownShipments(complaintType, customerIdToPass),
          complaintService.getDropdownOrders(complaintType, customerIdToPass),
          complaintService.getDropdownSchedules(complaintType, customerIdToPass),
        ]);

        if (Array.isArray(shipmentData)) setShipments(shipmentData);
        if (Array.isArray(orderData)) setOrders(orderData);
        if (Array.isArray(scheduleData)) setSchedules(scheduleData);
      } catch (err) {
        console.warn('Failed to load related shipments/orders/schedules dropdowns:', err);
      }
    }

    fetchRelatedDropdowns();
  }, [complaintType, customer, customers]);

  // Handle Shipment selection to autofill Order No & Schedule No
  const handleShipmentChange = async (shipmentVal: string) => {
    setSelectedShipment(shipmentVal);
    if (!shipmentVal || shipmentVal === '-' || shipmentVal === 'null') {
      setSelectedOrder('');
      setSelectedSchedule('');
      setSelectedOrderCode('');
      setSelectedScheduleCode('');
      return;
    }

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
            const rawOrdCode = (item.order_code && String(item.order_code).trim() !== '' && String(item.order_code) !== 'null') ? String(item.order_code) : (item.order_no && String(item.order_no).trim() !== '' && String(item.order_no) !== 'null' ? String(item.order_no) : '');
            const ordCode = rawOrdCode || '-';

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

            const rawSchCode = (item.schedule_code && String(item.schedule_code).trim() !== '' && String(item.schedule_code) !== 'null') ? String(item.schedule_code) : (item.schedule_no && String(item.schedule_no).trim() !== '' && String(item.schedule_no) !== 'null' ? String(item.schedule_no) : '');
            const schCode = rawSchCode || '-';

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
          const alreadySelected = newOrders.some((o: any) => String(o.order_id || o.id || o.value) === String(selectedOrder));
          if (!alreadySelected) {
            const firstValidOrd = newOrders.find((o: any) => o.value && o.value !== '-' && o.value !== 'null');
            if (firstValidOrd) {
              const selOrd = String(firstValidOrd.value || firstValidOrd.order_id || firstValidOrd.id);
              setSelectedOrder(selOrd);
              setSelectedOrderCode(String(firstValidOrd.order_code || firstValidOrd.label || firstValidOrd.order_no || selOrd));
            }
          } else {
            const matchOrd = newOrders.find((o: any) => String(o.order_id || o.id || o.value) === String(selectedOrder));
            if (matchOrd) {
              setSelectedOrderCode(String(matchOrd.order_code || matchOrd.label || matchOrd.order_no || selectedOrder));
            }
          }
        }

        if (newSchedules.length > 0) {
          setSchedules(newSchedules);
          const alreadySelectedSch = newSchedules.some((s: any) => String(s.schedule_id || s.id || s.value) === String(selectedSchedule));
          if (!alreadySelectedSch) {
            const firstValidSch = newSchedules.find((s: any) => s.value && s.value !== '-' && s.value !== 'null');
            if (firstValidSch) {
              const selSch = String(firstValidSch.value || firstValidSch.schedule_id || firstValidSch.id);
              setSelectedSchedule(selSch);
              setSelectedScheduleCode(String(firstValidSch.schedule_code || firstValidSch.label || firstValidSch.schedule_no || selSch));
            }
          } else {
            const matchSch = newSchedules.find((s: any) => String(s.schedule_id || s.id || s.value) === String(selectedSchedule));
            if (matchSch) {
              setSelectedScheduleCode(String(matchSch.schedule_code || matchSch.label || matchSch.schedule_no || selectedSchedule));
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

  // Handle Status change
  const handleStatusChange = (newStatus: ComplaintStatus) => {
    setStatus(newStatus);
    if ((newStatus === 'Closed' || newStatus === 'Settled') && !closedDate) {
      setClosedDate(new Date().toISOString().split('T')[0]);
    }
  };

  // Upload attachment using /media/upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingFiles(true);
    const toastId = toast.loading(`Uploading ${files.length} file(s)...`);

    try {
      const fileList = Array.from(files);
      const uploadedAttachments: ComplaintAttachment[] = [];

      for (const file of fileList) {
        try {
          const mediaData = await mediaService.uploadFile(file, 'complaints');
          uploadedAttachments.push({
            id: mediaData.id || `uploaded-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            file_name: file.name,
            file_url: mediaService.getMediaUrl(mediaData.url),
            file: mediaData.url,
            file_type: file.type || mediaData.media_type,
            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          });
        } catch (singleErr: any) {
          console.error(`Failed to upload ${file.name}:`, singleErr);
          toast.error(`Failed to upload ${file.name}: ${singleErr.message || 'Server error'}`);
        }
      }

      if (uploadedAttachments.length > 0) {
        setAttachments((prev) => [...prev, ...uploadedAttachments]);
        toast.success(`Media uploaded successfully.`, { id: toastId });
      } else {
        toast.dismiss(toastId);
      }
    } catch (error: any) {
      toast.error(error.message || 'File upload failed', { id: toastId });
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (idToRemove: string | number) => {
    setAttachments((prev) => prev.filter((a) => a.id !== idToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    const newErrors: Record<string, string> = {};
    if (!customer) newErrors.customer = 'Customer is required';
    if (!supplier) newErrors.supplier = 'Supplier is required';
    if (!subject || !subject.trim()) newErrors.subject = 'Subject / Title is required';
    if (!description || !description.trim()) newErrors.description = 'Description is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});

    setLoading(true);

    try {
      const toPk = (val: any) => {
        if (val === undefined || val === null || val === '') return null;
        const num = Number(val);
        return isNaN(num) ? val : num;
      };

      const formattedClosedDate = closedDate && String(closedDate).trim() !== '' ? String(closedDate).split('T')[0] : null;

      const attachmentIds = attachments
        .map((att: any) => {
          const raw = att?.id ?? att;
          if (raw === undefined || raw === null) return null;
          const num = Number(raw);
          return !isNaN(num) && num > 0 ? num : raw;
        })
        .filter((idVal: any) => idVal !== null && idVal !== '' && !String(idVal).startsWith('uploaded-'));

      const payload: UpdateComplaintPayload = {
        customer: toPk(customer)!,
        supplier: toPk(supplier)!,
        complaint_type: complaintType,
        category,
        priority,
        status,
        subject,
        description,
        supplier_reply: supplierReply,
        root_cause: rootCause,
        corrective_action: correctiveAction,
        closed_date: formattedClosedDate as any,
        remarks,
        ticket_responsible_person: toPk(ticketResponsiblePerson),
        reporting_manager: toPk(reportingManager),
        complaintattachment: attachmentIds as any,
      };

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

      await updateComplaint(id, payload);
      toast.success('Complaint updated successfully!');
      navigate('/complaints');
    } catch (error: any) {
      toast.error(error.message || 'Failed to update complaint');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="p-12 text-center text-slate-500">
        <div className="w-8 h-8 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        Loading complaint details...
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 w-full animate-in fade-in duration-300">
      {/* Breadcrumbs & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Breadcrumb className="mb-2">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/complaints">Complaints</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-semibold text-slate-800 dark:text-slate-100">
                  Edit
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-rose-600" />
            Edit Complaint
          </h1>
        </div>

        <Button
          variant="outline"
          onClick={() => navigate('/complaints')}
          className="gap-2 border-slate-300 dark:border-slate-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Complaints
        </Button>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-6">
        {/* Customer & Supplier Selection */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Building2 className="w-5 h-5 text-rose-600" />
              Parties Selection
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Dropdown */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <CustomSearchSelect
                options={customers.map((c: any) => ({ label: c.label, value: String(c.value) }))}
                value={String(customer || '')}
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
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                Supplier Name <span className="text-rose-500">*</span>
              </label>
              <CustomSearchSelect
                options={suppliers.map((s: any) => ({ label: s.label, value: String(s.value) }))}
                value={String(supplier || '')}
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

        {/* Complaint Type Selection */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Store className="w-5 h-5 text-rose-600" />
              Complaint Type & Reference Documents
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                Complaint Type <span className="text-rose-500">*</span>
              </label>
              <div className="flex gap-4">
                {(['Trading', 'Store'] as ComplaintType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setComplaintType(type);
                      setSelectedShipment('');
                      setSelectedOrder('');
                      setSelectedSchedule('');
                    }}
                    className={`flex-1 py-2.5 px-4 rounded-lg font-medium text-sm border transition-all ${complaintType === type
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Shipment Selection */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  {complaintType} Shipment No
                </label>
                <CustomSearchSelect
                  options={shipments.map((shp: any, idx: number) => {
                    const code = shp.shipment_code || shp.shipment_no || shp.shp_code || shp.shp_no || shp.code || shp.label || String(shp.shipment_id || shp.id || `shp-${idx}`);
                    const rawVal = shp.value ?? shp.id ?? shp.shipment_id ?? shp.shipment_code ?? shp.shipment_no;
                    const val = (rawVal !== undefined && rawVal !== null && String(rawVal) !== 'null' && String(rawVal) !== '-') ? String(rawVal) : String(code);
                    return { label: String(code), value: String(val) };
                  })}
                  value={selectedShipment}
                  onChange={(val) => handleShipmentChange(val)}
                  placeholder="Select Existing Shipment"
                />
              </div>

              {/* Order Display (Auto-populated from Shipment, Non-dropdown, No cursor) */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  {complaintType} Order No
                </label>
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
              </div>

              {/* Schedule Display (Auto-populated from Shipment, Non-dropdown, No cursor) */}
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2 uppercase">
                  {complaintType} Schedule No
                </label>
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
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Status, Priority & Category Selection */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <ShieldCheck className="w-5 h-5 text-rose-600" />
              Complaint Status & Priority Control
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Status */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                CURRENT STATUS <span className="text-rose-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => handleStatusChange(e.target.value as ComplaintStatus)}
                className="w-full px-3 py-2 text-sm font-semibold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              >
                <option value="Open">Open</option>
                <option value="Under Investigation">Under Investigation</option>
                <option value="Supplier Responded">Supplier Responded</option>
                <option value="Settled">Settled</option>
                <option value="Closed">Closed</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            {/* Priority */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                PRIORITY LEVEL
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

            {/* Category */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                CATEGORY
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
          </CardContent>
        </Card>

        {/* Complaint Core Details */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Complaint Subject & Description
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                SUBJECT / TITLE <span className="text-rose-500">*</span>
              </label>
              <Input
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

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                DESCRIPTION <span className="text-rose-500">*</span>
              </label>
              <Textarea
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
          </CardContent>
        </Card>

        {/* Investigation & Supplier Response */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <FileCheck2 className="w-5 h-5 text-emerald-600" />
              Investigation, Supplier Reply & Resolution
            </CardTitle>
            <CardDescription>
              Record supplier responses, root cause findings, corrective action plans, and resolution date.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                SUPPLIER REPLY / FEEDBACK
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  ROOT CAUSE ANALYSIS
                </label>
                <Textarea
                  placeholder="Identify root cause of the quality defect or discrepancy..."
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  rows={3}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  CORRECTIVE & PREVENTIVE ACTION (CAPA)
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  CLOSED / SETTLED DATE
                </label>
                <Input
                  type="date"
                  value={closedDate}
                  onChange={(e) => setClosedDate(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  REMARKS & INTERNAL NOTES
                </label>
                <Textarea
                  placeholder="Internal remarks..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={2}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attachment Upload Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Paperclip className="w-5 h-5 text-blue-600" />
              Attachments & Supporting Media
            </CardTitle>
            <CardDescription>
              Upload supporting images, inspection reports, or documents.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors relative">
              <input
                type="file"
                multiple
                onChange={handleFileUpload}
                disabled={uploadingFiles}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              <div className="flex flex-col items-center justify-center space-y-2">
                {uploadingFiles ? (
                  <Loader2 className="w-8 h-8 text-rose-600 animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 text-slate-400" />
                )}
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {uploadingFiles ? 'Uploading files...' : 'Click or Drag files to upload'}
                </div>
                <p className="text-xs text-slate-400">PNG, JPG, PDF up to 10MB each</p>
              </div>
            </div>

            {/* Attachments List */}
            {attachments.length > 0 && (
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Attached Files ({attachments.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {attachments.map((att: any) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        {(att.mime_type || att.file_type)?.startsWith('image/') || att.media_type === 'IMAGE' ? (
                          <FileImage className="w-5 h-5 text-blue-500 shrink-0" />
                        ) : (
                          <FileText className="w-5 h-5 text-rose-500 shrink-0" />
                        )}
                        <div className="truncate">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                            {att.original_name || att.file_name || att.file || 'Attached file'}
                          </p>
                          <span className="text-[10px] text-slate-400">
                            {typeof att.size === 'number'
                              ? (att.size < 1024 * 1024 ? `${(att.size / 1024).toFixed(1)} KB` : `${(att.size / (1024 * 1024)).toFixed(2)} MB`)
                              : (att.size || 'Attachment')}
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveAttachment(att.id)}
                        className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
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
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="bg-rose-600 hover:bg-rose-700 text-white font-medium gap-2 min-w-[140px]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
