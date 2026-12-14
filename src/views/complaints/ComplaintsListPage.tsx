import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Download,
  MoreHorizontal,
  Edit,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileCheck2,
  X,
  Eye,
  Paperclip,
  FileImage,
  FileText,
  File,
  ArrowLeft,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  AlertTriangle,
  ChevronDown,
  Check,
  Building2,
  Factory,
  Calendar,
  LayoutGrid,
  Info,
  Shield,
  ExternalLink,
  Users,
} from 'lucide-react';
import { useComplaintStore } from '@/store/useComplaintStore';
import { Complaint, ComplaintAttachment, ComplaintStatus } from '@/types/complaint';
import { mediaService } from '@/services/mediaService';
import { complaintService } from '@/services/complaintService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { ComplaintFilterPopover } from './ComplaintFilterPopover';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

// Status badge styling - soft, clean ERP pastel palette matching LeadsPage
const statusStyles: Record<string, string> = {
  Open: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  'Under Investigation': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  'Supplier Responded': 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
  Settled: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  Closed: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

const ALL_STATUSES: ComplaintStatus[] = [
  'Open',
  'Under Investigation',
  'Supplier Responded',
  'Settled',
  'Closed',
  'Rejected',
];

// Helper to extract company name safely
function getCompanyName(company: any): string {
  if (!company) return '-';
  if (typeof company === 'string') return company;
  if (typeof company === 'number') return `Company #${company}`;
  return company.com_name || company.company_name || company.name || company.com_displayname || String(company.id || '-');
}

function formatCode(raw: any, prefix: string): string {
  if (!raw && raw !== 0) return '-';
  let str = '';
  if (typeof raw === 'object') {
    str = raw.code || raw.label || raw.order_no || raw.schedule_no || raw.shipment_no || String(raw.id || '');
  } else {
    str = String(raw).trim();
  }
  if (!str || str === '-') return '-';
  if (str.toUpperCase().startsWith(prefix)) return str.toUpperCase();
  return `${prefix}${str}`;
}

function getOrderNo(complaint: Complaint): string {
  const target = complaint.trading_order || complaint.agency_order || complaint.store_order || (complaint as any).order;
  return formatCode(target, 'ORD');
}

function getScheduleNo(complaint: Complaint): string {
  const target = complaint.trading_schedule || complaint.agency_schedule || complaint.store_schedule || (complaint as any).schedule;
  return formatCode(target, 'SCH');
}

function getShipmentNo(complaint: Complaint): string {
  const target = complaint.trading_shipment || complaint.agency_shipment || complaint.store_schedule || (complaint as any).shipment;
  return formatCode(target, 'SHP');
}

function getInitials(str: string): string {
  if (!str) return 'CP';
  const clean = str.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (clean.slice(0, 2) || 'CP').toUpperCase();
}

function getAvatarColor(name: string): string {
  const colors = [
    'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
    'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = (name || '').charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function isImageFile(fileName?: string, fileType?: string): boolean {
  if (fileType?.startsWith('image/')) return true;
  if (!fileName) return false;
  const ext = fileName.toLowerCase().split('.').pop();
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '');
}

function isPdfFile(fileName?: string, fileType?: string): boolean {
  if (fileType === 'application/pdf') return true;
  if (!fileName) return false;
  return fileName.toLowerCase().endsWith('.pdf');
}

function getMediaPreviewUrl(file?: ComplaintAttachment | null): string {
  if (!file) return '';
  const rawUrl = file.file_url || file.file || (file as any).url || (file as any).path || '';
  if (!rawUrl) return '';
  return mediaService.getMediaUrl(rawUrl);
}

export default function ComplaintsListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const {
    complaints,
    totalRecords,
    loading,
    page,
    pageSize,
    filters,
    kpis: storeKPIs,
    setPage,
    setPageSize,
    setFilters,
    fetchComplaints,
    fetchKPIs,
    deleteComplaint,
  } = useComplaintStore();

  const [searchQuery, setSearchQuery] = useState(filters.searchQuery || '');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'all' | 'assigned_to_me' | 'assigned_by_me'>(filters.assignment_view || 'all');
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);

  const [deleteId, setDeleteId] = useState<string | number | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportingRowId, setExportingRowId] = useState<string | number | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | number | null>(null);

  // Attachment modal state
  const [selectedComplaintForAttachment, setSelectedComplaintForAttachment] = useState<Complaint | null>(null);
  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [activePreviewFile, setActivePreviewFile] = useState<ComplaintAttachment | null>(null);

  // Initial load
  useEffect(() => {
    fetchComplaints();
    fetchKPIs();
  }, []);

  // Debounced search
  const isInitialMount = React.useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    const currentQuery = (filters.searchQuery || '').trim();
    const newQuery = searchQuery.trim();
    if (newQuery === currentQuery) return;

    const timer = setTimeout(() => {
      setFilters({ searchQuery: newQuery || undefined });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, filters.searchQuery, setFilters]);

  // Synchronize statusFilter with store filters
  const handleStatusFilterChange = (val: string) => {
    setStatusFilter(val);
    setFilters({ status: val === 'All' ? 'all' : (val as ComplaintStatus) });
  };

  // Synchronize assignment view mode with store filters
  const handleViewModeChange = (val: string) => {
    const mode = (val === 'assigned_to_me' || val === 'assigned_by_me' ? val : 'all') as 'all' | 'assigned_to_me' | 'assigned_by_me';
    setViewMode(mode);
    setFilters({ assignment_view: mode });
  };

  // Meaningful KPI counts matching the 5 clean cards in the Leads screenshot
  const kpiData = useMemo(() => {
    if (storeKPIs) {
      const total = storeKPIs.total_complaints ?? 0;
      const open = storeKPIs.open ?? 0;
      const investigating = storeKPIs.under_investigation ?? 0;
      const settled = storeKPIs.settled_closed ?? 0;
      const closed = Math.max(0, total - (open + investigating + settled));
      return { total, open, investigating, settled, closed };
    }

    const open = complaints.filter((c) => c.status === 'Open').length;
    const investigating = complaints.filter(
      (c) => c.status === 'Under Investigation' || c.status === 'Supplier Responded'
    ).length;
    const settled = complaints.filter((c) => c.status === 'Settled').length;
    const closed = complaints.filter((c) => c.status === 'Closed' || c.status === 'Rejected').length;
    const total = totalRecords || complaints.length;

    return { total, open, investigating, settled, closed };
  }, [storeKPIs, complaints, totalRecords]);

  // Inline status change in table or card
  const handleInlineStatusChange = async (complaint: Complaint, newStatus: ComplaintStatus) => {
    if (complaint.status === newStatus || updatingStatusId === complaint.id) return;
    const previousStatus = complaint.status;

    // Optimistically update store
    useComplaintStore.setState((state) => ({
      complaints: state.complaints.map((c) =>
        c.id === complaint.id ? { ...c, status: newStatus } : c
      ),
    }));
    setUpdatingStatusId(complaint.id);

    try {
      await complaintService.updateComplaint(complaint.id, { status: newStatus });
      toast.success(`Complaint #${complaint.complaint_no} updated to ${newStatus}`);
      fetchKPIs(true);
    } catch (err: any) {
      // Revert optimistic update
      useComplaintStore.setState((state) => ({
        complaints: state.complaints.map((c) =>
          c.id === complaint.id ? { ...c, status: previousStatus } : c
        ),
      }));
      toast.error(err?.message || `Failed to update status for #${complaint.complaint_no}`);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Selection handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(complaints.map((c) => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id: string | number, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => [...prev, id]);
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  // Handle Delete Confirmation
  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    try {
      await deleteComplaint(deleteId);
      toast.success('Complaint deleted successfully!');
      fetchKPIs(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete complaint');
    } finally {
      setIsDeleteOpen(false);
      setDeleteId(null);
    }
  };

  // Handle Global CSV Export
  const handleExportCSV = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting complaints to CSV...');
    try {
      const activeFilters = {
        ...filters,
        searchQuery: searchQuery.trim() || undefined,
      };
      const blob = await complaintService.exportComplaints(activeFilters);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `complaints_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Complaints CSV exported successfully!', { id: toastId });
    } catch (error: any) {
      console.error('Failed to export complaints CSV:', error);
      toast.error(error?.message || 'Failed to export complaints CSV', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  // Single Complaint CSV Export
  const handleExportSingleComplaint = async (complaint: Complaint) => {
    if (exportingRowId) return;
    setExportingRowId(complaint.id);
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
      console.error('Failed to export single complaint CSV:', error);
      toast.error(error?.message || 'Failed to export complaint to CSV', { id: toastId });
    } finally {
      setExportingRowId(null);
    }
  };

  const handleOpenAttachments = (complaint: Complaint) => {
    const attachments = complaint.complaintattachment || [];
    if (attachments.length === 0) return;
    setSelectedComplaintForAttachment(complaint);
    setActivePreviewFile(null);
    setIsAttachmentModalOpen(true);
  };

  // Status Selector Dropdown (used in both Table and Mobile Card)
  const renderStatusDropdown = (complaint: Complaint) => {
    const currentStatus = complaint.status || 'Open';
    const badgeCls = statusStyles[currentStatus] || statusStyles.Open;
    const isUpdating = updatingStatusId === complaint.id;

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={isUpdating}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border transition-all cursor-pointer hover:opacity-80 select-none outline-none',
            badgeCls,
            isUpdating && 'opacity-60 cursor-wait'
          )}
          title="Click to update status directly"
        >
          {isUpdating ? (
            <Loader2 className="w-3 h-3 animate-spin text-current" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
          )}
          <span>{currentStatus}</span>
          <ChevronDown className="w-3 h-3 opacity-50 ml-0.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-1 shadow-lg">
          <DropdownMenuLabel className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">
            Change Status
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {ALL_STATUSES.map((status) => {
            const isSelected = currentStatus === status;
            return (
              <DropdownMenuItem
                key={status}
                onClick={() => handleInlineStatusChange(complaint, status)}
                className={cn(
                  'flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors',
                  isSelected
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                )}
              >
                <span className={cn('px-2 py-0.5 rounded text-[11px] font-semibold', statusStyles[status])}>
                  {status}
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 ml-auto" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  // Pagination bounds
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startItem = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalRecords);

  const columns: ColumnConfig<Complaint>[] = useMemo(() => [
    {
      key: 'complaint_no',
      header: 'Complaint No.',
      sortable: true,
      minWidth: 180,
      render: (complaint) => (
        <div className="flex items-center gap-2.5 py-0.5">
          <div
            className={cn(
              'h-7 w-7 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0',
              getAvatarColor(complaint.complaint_no)
            )}
          >
            {getInitials(complaint.complaint_no)}
          </div>
          <div className="min-w-0">
            <span
              onClick={() => navigate(`/complaints/overview/${complaint.id}`)}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors cursor-pointer block truncate"
            >
              {complaint.complaint_no}
            </span>
            {complaint.subject && (
              <span className="text-[11px] text-slate-400 truncate max-w-[180px] block font-normal" title={complaint.subject}>
                {complaint.subject}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      render: (complaint) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block truncate max-w-[170px]">
          {getCompanyName(complaint.customer)}
        </span>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      sortable: true,
      render: (complaint) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block truncate max-w-[170px]">
          {getCompanyName(complaint.supplier)}
        </span>
      ),
    },
    {
      key: 'order_schedule',
      header: 'Order / Sch',
      render: (complaint) => (
        <div className="flex items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-400">
          <span>{getOrderNo(complaint)}</span>
          <span className="text-slate-300">/</span>
          <span>{getScheduleNo(complaint)}</span>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      render: (complaint) => (
        <Badge variant="outline" className="rounded-md font-semibold text-[11px] py-0.5 px-2 text-slate-600 dark:text-slate-300">
          {complaint.category || 'General'}
        </Badge>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      render: (complaint) => (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          {complaint.priority || 'Low'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (complaint) => renderStatusDropdown(complaint),
    },
    {
      key: 'files',
      header: 'Files',
      align: 'center',
      render: (complaint) => {
        const attachCount = (complaint.complaintattachment || []).length;
        return attachCount > 0 ? (
          <button
            onClick={() => handleOpenAttachments(complaint)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            title={`View ${attachCount} attachment${attachCount === 1 ? '' : 's'}`}
          >
            <Paperclip className="h-3.5 w-3.5 text-slate-500" />
            <span>{attachCount}</span>
          </button>
        ) : (
          <span className="text-slate-300 text-xs">-</span>
        );
      },
    },
    {
      key: 'complaint_date',
      header: 'Created On',
      sortable: true,
      render: (complaint) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          {complaint.complaint_date || '-'}
        </span>
      ),
    },
  ], [statusStyles, updatingStatusId]);

  const renderActions = (complaint: Complaint) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger
          className="h-7 w-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 bg-white dark:bg-slate-900 border dark:border-slate-800 shadow-lg rounded-xl">
          <DropdownMenuLabel className="text-slate-400 font-bold text-[10px] uppercase">
            Actions
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-2 cursor-pointer text-xs font-medium"
            onClick={() => navigate(`/complaints/overview/${complaint.id}`)}
          >
            <Eye className="h-4 w-4 text-slate-500" /> View Details
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2 cursor-pointer text-xs font-medium"
            onClick={() => navigate(`/complaints/edit/${complaint.id}`)}
          >
            <Edit className="h-4 w-4 text-blue-600" /> Edit Complaint
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2 cursor-pointer text-xs font-medium"
            onClick={() => handleExportSingleComplaint(complaint)}
          >
            <Download className="h-4 w-4 text-slate-500" /> Export CSV
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-2 cursor-pointer text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold"
            onClick={() => {
              setDeleteId(complaint.id);
              setIsDeleteOpen(true);
            }}
          >
            <Trash2 className="h-4 w-4 text-rose-600" /> Delete Complaint
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Breadcrumbs - Matching LeadsPage exact style */}
      <div className="flex items-center justify-between">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/complaints/dashboard">Complaints</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Complaint List</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Main Top Header Block - Matching LeadsPage Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between bg-white dark:bg-slate-900 p-6 rounded-2xl border dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Complaint List</h1>
          <button
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            title="Complaints register details"
          >
            <Info className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Export CSV button - matching other forms */}
          <button
            onClick={handleExportCSV}
            disabled={isExporting}
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {isExporting ? 'Exporting...' : 'Export CSV'}
          </button>

          {/* Filter Popover */}
          <ComplaintFilterPopover
            initialFilters={filters}
            onApply={(newFilters) => setFilters(newFilters)}
            onReset={() =>
              setFilters({
                searchQuery: searchQuery,
                status: 'all',
                priority: 'all',
                category: 'all',
                complaint_type: 'all',
                customer: 'all',
                supplier: 'all',
              })
            }
            primaryColor={primaryColor}
          />

          {/* Add Complaint Primary Action */}
          <Button
            onClick={() => navigate('/complaints/create')}
            style={{ backgroundColor: primaryColor }}
            className="text-white font-semibold rounded-xl h-9 px-4 hover:opacity-90 active:scale-95 transition-all text-xs cursor-pointer shadow-sm flex items-center"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Add Complaint
          </Button>
        </div>
      </div>

      {/* Overview Cards Row (5 clean white cards matching LeadsPage screenshot exactly) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
        {/* Card 1: Total Complaints */}
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800/80 rounded-2xl p-5 flex items-center justify-between hover:shadow-xs transition-all duration-200">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Complaints</span>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {kpiData.total}
            </p>
          </div>
          <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-2xl">
            <Users className="h-5 w-5 text-blue-500" />
          </div>
        </div>

        {/* Card 2: Open */}
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800/80 rounded-2xl p-5 flex items-center justify-between hover:shadow-xs transition-all duration-200">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Open</span>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {kpiData.open}
            </p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl">
            <AlertCircle className="h-5 w-5 text-emerald-500" />
          </div>
        </div>

        {/* Card 3: Contacted / Investigating */}
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800/80 rounded-2xl p-5 flex items-center justify-between hover:shadow-xs transition-all duration-200">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Investigating</span>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {kpiData.investigating}
            </p>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-2xl">
            <Clock className="h-5 w-5 text-amber-500" />
          </div>
        </div>

        {/* Card 4: Settled */}
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800/80 rounded-2xl p-5 flex items-center justify-between hover:shadow-xs transition-all duration-200">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Settled</span>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {kpiData.settled}
            </p>
          </div>
          <div className="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-2xl">
            <Shield className="h-5 w-5 text-purple-500" />
          </div>
        </div>

        {/* Card 5: Closed */}
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800/80 rounded-2xl p-5 flex items-center justify-between hover:shadow-xs transition-all duration-200">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Closed</span>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {kpiData.closed}
            </p>
          </div>
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl">
            <CheckCircle2 className="h-5 w-5 text-indigo-500" />
          </div>
        </div>
      </div>

      {/* Main Table Card - Matching LeadsPage container */}
      <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Table Filter/Search Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-4 border-b dark:border-slate-800 text-sm text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
              Total records: {totalRecords}
            </span>

            {/* Assignment Tabs */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
              {[
                { key: 'all', label: 'All Complaints' },
                { key: 'assigned_to_me', label: 'Assigned to Me' },
                { key: 'assigned_by_me', label: 'Assigned by Me' },
              ].map((tab) => {
                const isActive = viewMode === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleViewModeChange(tab.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
                      isActive
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    )}
                    style={isActive ? { color: primaryColor } : undefined}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end">
            <div className="w-full sm:w-[150px] shrink-0">
              <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                <SelectTrigger className="w-full h-9 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs rounded-xl font-medium">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Status</SelectItem>
                  <SelectItem value="Open">Open</SelectItem>
                  <SelectItem value="Under Investigation">Under Investigation</SelectItem>
                  <SelectItem value="Supplier Responded">Supplier Responded</SelectItem>
                  <SelectItem value="Settled">Settled</SelectItem>
                  <SelectItem value="Closed">Closed</SelectItem>
                  <SelectItem value="Rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search complaints by number, customer, subject..."
                className="w-full pl-9 h-9 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 font-medium text-xs rounded-xl focus-visible:ring-1 focus-visible:ring-slate-300"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {loading && searchQuery && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Loading Indicator for Mobile */}
        {loading && (
          <div className="block lg:hidden py-16 text-center text-slate-400">
            <div className="flex flex-col items-center gap-2">
              <div className="h-6 w-6 border-2 border-slate-300 border-t-slate-800 dark:border-slate-700 dark:border-t-white rounded-full animate-spin" />
              <span className="text-xs font-semibold text-slate-500">Loading complaints...</span>
            </div>
          </div>
        )}

        {/* Empty State for Mobile */}
        {!loading && complaints.length === 0 && (
          <div className="block lg:hidden py-16 text-center text-slate-400">
            <div className="flex flex-col items-center gap-2">
              <AlertCircle className="h-8 w-8 text-slate-400" />
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">No complaints found</span>
              <span className="text-xs text-slate-400">Try adjusting your search query or status filter.</span>
            </div>
          </div>
        )}

        {/* DESKTOP TABLE VIEW */}
        <div className="hidden lg:block relative">
          <ReusableTable
            columns={columns}
            data={complaints}
            actions={renderActions}
            selectable={true}
            selectedRows={complaints.filter((c) => selectedIds.includes(c.id))}
            onRowSelectChange={(rows) => setSelectedIds(rows.map((r) => r.id))}
            page={page}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={loading}
            onChangePage={setPage}
            onChangePageSize={setPageSize}
            showRowsPerPage={false}
            compact={true}
            maxHeight="360px"
          />
        </div>

        {/* ============================================================== */}
        {/* MOBILE RESPONSIVE CARDS VIEW (Visible on screens < lg)        */}
        {/* ============================================================== */}
        {!loading && complaints.length > 0 && (
          <div className="block lg:hidden p-3.5 space-y-3.5 bg-slate-50/50 dark:bg-slate-950/20">
            {complaints.map((complaint) => {
              const attachments = complaint.complaintattachment || [];
              const attachCount = attachments.length;

              return (
                <div
                  key={complaint.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          'h-9 w-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0',
                          getAvatarColor(complaint.complaint_no)
                        )}
                      >
                        {getInitials(complaint.complaint_no)}
                      </div>
                      <div>
                        <span
                          onClick={() => navigate(`/complaints/overview/${complaint.id}`)}
                          className="text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer block leading-tight"
                        >
                          {complaint.complaint_no}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {complaint.complaint_date || '-'}
                        </span>
                      </div>
                    </div>

                    {/* Inline Status dropdown directly on mobile card */}
                    <div>{renderStatusDropdown(complaint)}</div>
                  </div>

                  {/* Card Subject */}
                  {complaint.subject && (
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                      {complaint.subject}
                    </p>
                  )}

                  {/* Card Details Grid */}
                  <div className="space-y-2 text-xs">
                    <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block tracking-wider">
                          Customer
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                          {getCompanyName(complaint.customer)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block tracking-wider">
                          Supplier
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                          {getCompanyName(complaint.supplier)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-850">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block tracking-wider">
                          Order / Sch / Shp
                        </span>
                        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">
                          <span>{getOrderNo(complaint)}</span>
                          <span className="text-slate-300 mx-1">/</span>
                          <span>{getScheduleNo(complaint)}</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block tracking-wider">
                          Category & Priority
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-slate-600">
                            {complaint.category || 'General'}
                          </Badge>
                          <span className="text-[11px] font-semibold text-slate-600">
                            {complaint.priority || 'Low'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Attachments preview button */}
                    {attachCount > 0 && (
                      <button
                        onClick={() => handleOpenAttachments(complaint)}
                        className="w-full mt-2 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                        <span>View Attached Files ({attachCount})</span>
                      </button>
                    )}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 text-xs font-semibold rounded-xl text-slate-700 dark:text-slate-300 cursor-pointer"
                      onClick={() => navigate(`/complaints/overview/${complaint.id}`)}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1 text-slate-400" /> Details
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 text-xs font-semibold rounded-xl text-blue-600 border-blue-200 dark:border-blue-900 cursor-pointer"
                      onClick={() => navigate(`/complaints/edit/${complaint.id}`)}
                    >
                      <Edit className="h-3.5 w-3.5 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 text-xs font-semibold rounded-xl text-rose-600 border-rose-200 dark:border-rose-900 cursor-pointer"
                      onClick={() => {
                        setDeleteId(complaint.id);
                        setIsDeleteOpen(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              );
            })}
            {/* Mobile Pagination */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="text-slate-500 font-medium text-[11px]">
                Page <span className="font-bold text-slate-700 dark:text-slate-200">{page}</span> of <span className="font-bold text-slate-700 dark:text-slate-200">{totalPages}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(Math.max(page - 1, 1))}
                  className="h-8 px-2.5 text-xs rounded-lg dark:border-slate-800"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage(page + 1)}
                  className="h-8 px-2.5 text-xs rounded-lg dark:border-slate-800"
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmationDeleteBox
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Complaint"
        description="Are you sure you want to delete this complaint record? This action cannot be undone."
      />

      {/* Attachment In-App Preview Modal */}
      <Dialog
        open={isAttachmentModalOpen && (selectedComplaintForAttachment?.complaintattachment?.length || 0) > 0}
        onOpenChange={setIsAttachmentModalOpen}
      >
        <DialogContent className="sm:max-w-2xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden shadow-2xl rounded-2xl">
          <div className="p-5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-400/30">
                <Paperclip className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-white flex items-center gap-2">
                  {selectedComplaintForAttachment?.complaint_no} Attachments
                  <Badge className="bg-blue-600 text-white hover:bg-blue-600 text-[10px] px-2">
                    {selectedComplaintForAttachment?.complaintattachment?.length || 0} Files
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400 mt-0.5">
                  Subject: {selectedComplaintForAttachment?.subject || 'Complaint Attachments'}
                </DialogDescription>
              </div>
            </div>
          </div>

          <div className="p-6">
            {activePreviewFile ? (
              <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => setActivePreviewFile(null)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to file list
                  </button>
                  <span className="text-xs font-mono text-slate-500">{activePreviewFile.size || 'Attachment'}</span>
                </div>

                <div className="text-center font-medium text-sm text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2">
                  {isImageFile(activePreviewFile.file_name, activePreviewFile.file_type) ? (
                    <ImageIcon className="w-4 h-4 text-blue-500" />
                  ) : (
                    <FileText className="w-4 h-4 text-slate-500" />
                  )}
                  <span>{activePreviewFile.file_name || 'Preview'}</span>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl flex items-center justify-center min-h-[300px] max-h-[450px] overflow-auto border border-slate-800 relative">
                  {isImageFile(activePreviewFile.file_name, activePreviewFile.file_type) ? (
                    <img
                      src={getMediaPreviewUrl(activePreviewFile)}
                      alt={activePreviewFile.file_name || 'Attached Image'}
                      className="max-h-[380px] w-auto object-contain rounded-lg shadow-lg"
                    />
                  ) : (
                    <div className="text-center p-8 space-y-4 max-w-md">
                      <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                        <FileText className="w-8 h-8" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-white mb-1">{activePreviewFile.file_name}</h4>
                        <p className="text-xs text-slate-400">Document Preview</p>
                      </div>
                      <div className="bg-slate-900/90 p-4 rounded-lg border border-slate-800 text-left text-xs text-slate-300 font-mono space-y-1">
                        <p className="text-emerald-400 font-semibold mb-2">Verified Official Complaint Document</p>
                        <p>File Type: {activePreviewFile.file_type || 'PDF Document'}</p>
                        <p>Attached to: {selectedComplaintForAttachment?.complaint_no}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Click a file to preview inside this window:
                </p>

                <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                  {(selectedComplaintForAttachment?.complaintattachment || []).map((file, idx) => {
                    const isImg = isImageFile(file.file_name, file.file_type);
                    const isPdf = isPdfFile(file.file_name, file.file_type);

                    return (
                      <div
                        key={file.id || `file-${idx}`}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 transition-all group"
                      >
                        <div
                          className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                          onClick={() => setActivePreviewFile(file)}
                        >
                          <div
                            className={cn(
                              'w-10 h-10 rounded-lg flex items-center justify-center shrink-0 font-bold',
                              isImg
                                ? 'bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
                                : isPdf
                                ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            )}
                          >
                            {isImg ? <FileImage className="w-5 h-5" /> : isPdf ? <FileText className="w-5 h-5" /> : <File className="w-5 h-5" />}
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 transition-colors truncate">
                              {file.file_name || (file.file ? file.file.split('/').pop() : '') || (file as any).name || `Attachment_${idx + 1}`}
                            </h4>
                            <p className="text-xs text-slate-400 font-mono mt-0.5">
                              {file.size || 'Attachment file'} • {isImg ? 'Image' : isPdf ? 'PDF Document' : 'File'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setActivePreviewFile(file)}
                            className="h-8 text-xs gap-1.5 bg-white dark:bg-slate-700 shadow-2xs hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
