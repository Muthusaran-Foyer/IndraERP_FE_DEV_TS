import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useComplaintStore } from '@/store/useComplaintStore';
import { Complaint, ComplaintAttachment } from '@/types/complaint';
import { mediaService } from '@/services/mediaService';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  Edit,
  Building2,
  Package,
  FileText,
  CheckCircle2,
  FileCheck2,
  Calendar,
  Paperclip,
  FileImage,
  File,
  Eye,
  Image as ImageIcon,
  Download,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { complaintService } from '@/services/complaintService';

function getCompanyName(company: any): string {
  if (!company) return '-';
  if (typeof company === 'string') return company;
  if (typeof company === 'number') return `Company #${company}`;
  return company.com_name || company.company_name || company.name || String(company.id || '-');
}

function formatOrderNo(raw: any): string {
  if (!raw && raw !== 0) return '-';
  let str = '';
  if (typeof raw === 'object') {
    str = raw.order_code || raw.order_no || raw.co_code || raw.co_no || raw.code || raw.label || String(raw.order_id || raw.id || '');
  } else {
    str = String(raw).trim();
  }
  if (!str || str === '-') return '-';
  if (/^ORD/i.test(str)) return str.toUpperCase();
  return `ORD${str}`;
}

function formatScheduleNo(raw: any): string {
  if (!raw && raw !== 0) return '-';
  let str = '';
  if (typeof raw === 'object') {
    str = raw.schedule_code || raw.schedule_no || raw.sch_code || raw.sch_no || raw.code || raw.label || String(raw.schedule_id || raw.id || '');
  } else {
    str = String(raw).trim();
  }
  if (!str || str === '-') return '-';
  if (/^SCH/i.test(str)) return str.toUpperCase();
  return `SCH${str}`;
}

function formatShipmentNo(raw: any): string {
  if (!raw && raw !== 0) return '-';
  let str = '';
  if (typeof raw === 'object') {
    str = raw.shipment_code || raw.shipment_no || raw.shp_code || raw.shp_no || raw.code || raw.label || String(raw.shipment_id || raw.id || '');
  } else {
    str = String(raw).trim();
  }
  if (!str || str === '-') return '-';
  if (/^SHP/i.test(str)) return str.toUpperCase();
  return `SHP${str}`;
}

function getOrderNo(complaint: Complaint): string {
  let target: any = null;
  if (complaint.complaint_type === 'Agency') target = complaint.agency_order;
  else if (complaint.complaint_type === 'Trading') target = complaint.trading_order;
  else if (complaint.complaint_type === 'Store') target = complaint.store_order;
  else target = (complaint as any).order || (complaint as any).trading_order || (complaint as any).agency_order || (complaint as any).store_order;
  return formatOrderNo(target);
}

function getScheduleNo(complaint: Complaint): string {
  let target: any = null;
  if (complaint.complaint_type === 'Agency') target = complaint.agency_schedule;
  else if (complaint.complaint_type === 'Trading') target = complaint.trading_schedule;
  else if (complaint.complaint_type === 'Store') target = complaint.store_schedule;
  else target = (complaint as any).schedule || (complaint as any).trading_schedule || (complaint as any).agency_schedule || (complaint as any).store_schedule;
  return formatScheduleNo(target);
}

function getShipmentNo(complaint: Complaint): string {
  let target: any = null;
  if (complaint.complaint_type === 'Agency') target = complaint.agency_shipment;
  else if (complaint.complaint_type === 'Trading') target = complaint.trading_shipment;
  else if (complaint.complaint_type === 'Store') target = complaint.store_shipment;
  else target = (complaint as any).shipment || (complaint as any).trading_shipment || (complaint as any).agency_shipment || (complaint as any).store_shipment;
  return formatShipmentNo(target);
}

function isImageFile(fileName?: string, fileType?: string): boolean {
  if (fileType?.startsWith('image/')) return true;
  if (!fileName) return false;
  const ext = fileName.toLowerCase().split('.').pop();
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '');
}

export default function ComplaintOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { fetchComplaintById } = useComplaintStore();

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);

  // In-app modal preview state
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportCSV = async () => {
    if (!complaint || isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading(`Exporting ${complaint.complaint_no} to CSV...`);
    try {
      const blob = await complaintService.exportComplaints({}, complaint.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fileCode = complaint.complaint_no || complaint.id;
      link.download = `complaint_${fileCode}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Complaint ${complaint.complaint_no} exported successfully!`, { id: toastId });
    } catch (error: any) {
      console.error('Failed to export complaint CSV:', error);
      toast.error(error?.message || 'Failed to export complaint to CSV', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    async function loadData() {
      if (!id) return;
      setLoading(true);
      const data = await fetchComplaintById(id);
      setComplaint(data);
      setLoading(false);
    }
    loadData();
  }, [id]);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500">
        <div className="w-8 h-8 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        Loading complaint overview...
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="p-12 text-center text-slate-500">
        <p className="text-lg font-semibold">Complaint record not found.</p>
        <Button onClick={() => navigate('/complaints')} className="mt-4">
          Back to Complaints
        </Button>
      </div>
    );
  }

  const priorityColors: Record<string, string> = {
    Critical: 'bg-rose-100 text-rose-800 border-rose-300',
    High: 'bg-amber-100 text-amber-800 border-amber-300',
    Medium: 'bg-blue-100 text-blue-800 border-blue-300',
    Low: 'bg-slate-100 text-slate-700 border-slate-300',
  };

  const attachments: any[] = complaint.complaintattachment || (complaint as any).attachments || (complaint as any).complaint_attachments || [];

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto animate-in fade-in duration-300">
      {/* Top Breadcrumb & Header */}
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
                  {complaint.complaint_no}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
              {complaint.complaint_no}
            </h1>
            <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${priorityColors[complaint.priority] || priorityColors.Low}`}>
              {complaint.priority} Priority
            </span>
            <Badge variant="secondary">{complaint.complaint_type} Module</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleExportCSV}
            disabled={isExporting}
            className="gap-2 border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {isExporting ? 'Exporting...' : 'Export CSV'}
          </Button>
          <Button
            onClick={() => navigate(`/complaints/edit/${complaint.id}`)}
            className="bg-rose-600 hover:bg-rose-700 text-white gap-2 font-semibold cursor-pointer"
          >
            <Edit className="w-4 h-4" />
            Edit Complaint
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/complaints')}
            className="gap-2 border-slate-300 dark:border-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>
      </div>

      {/* Primary Info Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Parties Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Building2 className="w-5 h-5 text-rose-600" />
              Customer & Supplier
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4 text-sm">
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase block">Customer Name</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-base">
                {getCompanyName(complaint.customer)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-400 uppercase block">Supplier Name</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-base">
                {getCompanyName(complaint.supplier)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* References Card */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Package className="w-5 h-5 text-blue-600" />
              Related Documents ({complaint.complaint_type})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-3 text-sm">
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-500 font-medium">Shipment No:</span>
              <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                {getShipmentNo(complaint)}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 font-medium">Order No:</span>
              <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                {getOrderNo(complaint)}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-500 font-medium">Schedule No:</span>
              <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                {getScheduleNo(complaint)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Complaint Issue Content */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <CardTitle className="text-lg font-semibold flex items-center justify-between text-slate-800 dark:text-slate-100">
            <span className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              {complaint.subject}
            </span>
            <Badge variant="outline" className="text-xs">Category: {complaint.category}</Badge>
          </CardTitle>
          <CardDescription className="flex items-center gap-2 text-xs text-slate-400">
            <Calendar className="w-3.5 h-3.5" />
            Registered Date: {complaint.complaint_date || '-'}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div>
            <h4 className="text-xs font-semibold text-slate-400 uppercase mb-2">Description</h4>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800">
              {complaint.description}
            </p>
          </div>

          {complaint.remarks && (
            <div>
              <h4 className="text-xs font-semibold text-slate-400 uppercase mb-1">Remarks</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 italic">
                "{complaint.remarks}"
              </p>
            </div>
          )}
        </CardContent>
      </Card>



      {/* Investigation & Resolution Overview */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <CardTitle className="text-lg font-semibold flex items-center gap-2 text-slate-800 dark:text-slate-100">
            <FileCheck2 className="w-5 h-5 text-emerald-600" />
            Investigation & Resolution Status
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-6 text-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase block mb-1">Supplier Reply</span>
              <p className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg text-slate-800 dark:text-slate-200 text-xs min-h-[60px]">
                {complaint.supplier_reply || 'No supplier response recorded yet.'}
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-400 uppercase block mb-1">Root Cause Analysis</span>
              <p className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg text-slate-800 dark:text-slate-200 text-xs min-h-[60px]">
                {complaint.root_cause || 'Root cause under investigation.'}
              </p>
            </div>
          </div>

          <div>
            <span className="text-xs font-semibold text-slate-400 uppercase block mb-1">Corrective & Preventive Action (CAPA)</span>
            <p className="bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-lg text-emerald-900 dark:text-emerald-300 text-xs border border-emerald-200/60 dark:border-emerald-900">
              {complaint.corrective_action || 'Corrective action plan pending.'}
            </p>
          </div>

          {complaint.closed_date && (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
              Complaint Closed / Settled on: {complaint.closed_date}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attachments Section in Overview */}
      <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
        <CardHeader className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <CardTitle className="text-lg font-semibold flex items-center justify-between text-slate-800 dark:text-slate-100">
            <span className="flex items-center gap-2">
              <Paperclip className="w-5 h-5 text-blue-600" />
              Attached Proof Documents & Files ({attachments.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {attachments.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No attachments uploaded for this complaint.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {attachments.map((file: any, idx: number) => {
                const displayName = file.original_name || file.file_name || file.name || `File ${idx + 1}`;
                const displayType = file.mime_type || file.file_type || file.type || file.media_type;
                const isImg = isImageFile(displayName, displayType);
                const fileUrl = mediaService.getMediaUrl(file.file_url || file.file || file.url);
                const sizeLabel = typeof file.size === 'number'
                  ? (file.size < 1024 * 1024 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / (1024 * 1024)).toFixed(2)} MB`)
                  : (file.size || 'Attachment');
                return (
                  <div
                    key={file.id || idx}
                    onClick={() => {
                      setPreviewFile({ ...file, file_name: displayName, file_type: displayType, file_url: fileUrl });
                      setIsPreviewOpen(true);
                    }}
                    className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer flex flex-col justify-between space-y-3 group shadow-2xs hover:shadow-sm"
                  >
                    {isImg && fileUrl ? (
                      <div className="w-full h-32 rounded-lg bg-slate-200 dark:bg-slate-900 overflow-hidden relative border border-slate-200/60 dark:border-slate-800">
                        <img
                          src={fileUrl}
                          alt={displayName}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Eye className="w-6 h-6 text-white drop-shadow" />
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between min-w-0 w-full">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400 flex items-center justify-center shrink-0">
                          {isImg ? <FileImage className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 truncate">
                            {displayName}
                          </p>
                          <p className="text-[10px] text-slate-400">{sizeLabel}</p>
                        </div>
                      </div>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 group-hover:text-blue-600 shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* In-App Preview Modal */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="sm:max-w-2xl bg-slate-900 border-slate-800 text-white p-6 rounded-2xl">
          <DialogHeader className="pb-3 border-b border-slate-800 flex flex-row items-center justify-between">
            <DialogTitle className="text-sm font-semibold flex items-center gap-2 text-white truncate">
              <Paperclip className="w-4 h-4 text-blue-400" />
              {previewFile?.file_name || previewFile?.name || 'Attachment Preview'}
            </DialogTitle>
          </DialogHeader>

          <div className="p-4 bg-slate-950 rounded-xl flex items-center justify-center min-h-[250px] max-h-[65vh] overflow-auto">
            {previewFile && isImageFile(previewFile.original_name || previewFile.file_name || previewFile.name, previewFile.mime_type || previewFile.file_type || previewFile.type || previewFile.media_type) ? (
              <img
                src={mediaService.getMediaUrl(previewFile.file_url || previewFile.file || previewFile.url)}
                alt={previewFile.original_name || previewFile.file_name || 'Attachment'}
                className="max-h-[60vh] w-auto object-contain rounded-lg shadow-lg"
              />
            ) : previewFile && ((previewFile.original_name || previewFile.file_name || previewFile.name || '').toLowerCase().endsWith('.pdf') || previewFile.mime_type === 'application/pdf') ? (
              <iframe
                src={mediaService.getMediaUrl(previewFile.file_url || previewFile.file || previewFile.url)}
                title={previewFile.original_name || previewFile.file_name || 'PDF Preview'}
                className="w-full h-[60vh] rounded-lg"
              />
            ) : (
              <div className="text-center p-8 space-y-4">
                <FileText className="w-16 h-16 text-rose-500 mx-auto" />
                <p className="text-sm font-semibold text-white">{previewFile?.file_name || previewFile?.name}</p>
                <p className="text-xs text-slate-400 font-mono">Document File</p>
                {previewFile && (previewFile.file_url || previewFile.file || previewFile.url) && (
                  <a
                    href={mediaService.getMediaUrl(previewFile.file_url || previewFile.file || previewFile.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                  >
                    Open Document in New Tab
                  </a>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
