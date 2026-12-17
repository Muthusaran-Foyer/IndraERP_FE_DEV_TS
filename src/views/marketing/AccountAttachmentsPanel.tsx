import React, { useState, useRef } from 'react';
import {
  FileText,
  FileSpreadsheet,
  FileImage,
  FileArchive,
  File,
  Upload,
  Download,
  Trash2,
  Eye,
  Plus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Paperclip,
  Search,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { mediaService } from '@/services/mediaService';
import { companyMasterService } from '@/services/config/companyMasterService';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useStore } from '@/store/useStore';

interface AttachmentItem {
  id: string;
  original_name?: string;
  file_name?: string;
  name?: string;
  url?: string;
  thumbnail?: string;
  file?: string;
  size?: number;
  file_size?: number;
  media_type?: string;
  file_type?: string;
  extension?: string;
  created_at?: string;
  uploaded_by_username?: string;
  category?: string;
}

interface AccountAttachmentsPanelProps {
  accountId: string | number;
  readOnly?: boolean;
  compact?: boolean;
}

export const formatFileSize = (bytes?: number): string => {
  if (!bytes || isNaN(bytes)) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

export const getFileIcon = (fileName?: string, mediaType?: string) => {
  const ext = fileName?.split('.').pop()?.toLowerCase() || '';
  const type = mediaType?.toLowerCase() || '';

  if (['pdf'].includes(ext) || type.includes('pdf')) {
    return <FileText className="h-5 w-5 text-rose-500" />;
  }
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext) || type.includes('image')) {
    return <FileImage className="h-5 w-5 text-emerald-500" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || type.includes('spreadsheet') || type.includes('excel') || type.includes('csv')) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || type.includes('zip') || type.includes('compressed')) {
    return <FileArchive className="h-5 w-5 text-amber-500" />;
  }
  if (['doc', 'docx', 'txt', 'rtf'].includes(ext) || type.includes('word') || type.includes('document')) {
    return <FileText className="h-5 w-5 text-blue-500" />;
  }
  return <File className="h-5 w-5 text-purple-500" />;
};

export default function AccountAttachmentsPanel({
  accountId,
  readOnly = false,
  compact = false
}: AccountAttachmentsPanelProps) {
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  const isImageAttachment = (item: AttachmentItem) => {
    const name = item.original_name || item.file_name || item.name || '';
    const ext = name.split('.').pop()?.toLowerCase() || '';
    const type = (item.media_type || item.file_type || '').toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext) || type.includes('image');
  };

  // Fetch attachments for this account
  const { data: attachmentsRes, isLoading, refetch } = useQuery({
    queryKey: ['accountAttachments', accountId],
    queryFn: async () => {
      if (!accountId) return [];
      const res = await companyMasterService.getAccountAttachments(accountId);
      return res?.data || res?.results || (Array.isArray(res) ? res : []);
    },
    enabled: !!accountId
  });

  const attachments: AttachmentItem[] = Array.isArray(attachmentsRes) ? attachmentsRes : [];

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      setIsUploading(true);
      // 1. Upload file to media service
      const mediaRes = await mediaService.uploadFile(file);
      const mediaId = mediaRes?.id;
      if (!mediaId) throw new Error('Failed to retrieve media ID after upload.');

      // 2. Link media asset to company account
      await companyMasterService.addAccountAttachment(accountId, mediaId);
      return mediaRes;
    },
    onSuccess: (data: any) => {
      toast.success(`Attachment "${data?.original_name || data?.name || 'file'}" uploaded successfully!`);
      queryClient.invalidateQueries({ queryKey: ['accountAttachments', accountId] });
      queryClient.invalidateQueries({ queryKey: ['account', String(accountId)] });
      queryClient.invalidateQueries({ queryKey: ['accountOverviewDetails'] });
      refetch();
    },
    onError: (err: any) => {
      console.error(err);
      toast.error(err.message || 'Failed to upload attachment.');
    },
    onSettled: () => {
      setIsUploading(false);
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (mediaId: string) => {
      await companyMasterService.deleteAccountAttachment(accountId, mediaId);
    },
    onSuccess: () => {
      toast.success('Attachment removed from account.');
      queryClient.invalidateQueries({ queryKey: ['accountAttachments', accountId] });
      queryClient.invalidateQueries({ queryKey: ['account', String(accountId)] });
      queryClient.invalidateQueries({ queryKey: ['accountOverviewDetails'] });
      refetch();
    },
    onError: (err: any) => {
      console.error(err);
      toast.error('Failed to remove attachment.');
    }
  });

  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    fileList.forEach(file => {
      uploadMutation.mutate(file);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files);
    }
  };

  // Filter attachments
  const filteredAttachments = attachments.filter(item => {
    const name = item.original_name || item.file_name || item.name || '';
    const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (filterType === 'all') return true;
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (filterType === 'pdf') return ext === 'pdf';
    if (filterType === 'image') return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
    if (filterType === 'doc') return ['doc', 'docx', 'txt', 'xls', 'xlsx', 'csv'].includes(ext);
    return true;
  });

  const handleView = (item: AttachmentItem) => {
    const rawUrl = item.url || item.file || '';
    if (!rawUrl) {
      toast.error('File URL not available');
      return;
    }
    const fullUrl = mediaService.getMediaUrl(rawUrl);
    if (isImageAttachment(item)) {
      const fileName = item.original_name || item.file_name || item.name || 'Image Preview';
      setPreviewImage({ url: fullUrl, name: fileName });
      return;
    }
    window.open(fullUrl, '_blank');
  };

  const handleDownload = (item: AttachmentItem) => {
    const rawUrl = item.url || item.file || '';
    if (!rawUrl) {
      toast.error('File URL not available');
      return;
    }
    const fullUrl = mediaService.getMediaUrl(rawUrl);
    const fileName = item.original_name || item.file_name || item.name || 'download';
    
    const link = document.createElement('a');
    link.href = fullUrl;
    link.download = fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Downloading ${fileName}...`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border-b dark:border-slate-800 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
            <Paperclip className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Account Documents & Attachments</h3>
              <Badge variant="secondary" className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {attachments.length} {attachments.length === 1 ? 'file' : 'files'}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Manage tax certificates, contracts, NDAs, trade licenses, and account media files.
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => handleFileSelect(e.target.files)}
              className="hidden"
              multiple
            />
            <Button
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5 text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Upload Document
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="p-4 space-y-4">
        {/* Upload Drop Zone (if not read-only) */}
        {!readOnly && (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 ${
              isDragging
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 scale-[1.005]'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:bg-slate-100/50 dark:hover:bg-slate-800/40'
            }`}
          >
            <div className={`p-3 rounded-full bg-white dark:bg-slate-800 shadow-xs text-blue-600 dark:text-blue-400 ${isUploading ? 'animate-bounce' : ''}`}>
              <Upload className="h-6 w-6" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="text-blue-600 dark:text-blue-400 underline decoration-blue-300">Click to upload</span> or drag and drop files here
              </p>
              <p className="text-[10px] text-slate-400">
                Supports PDF, DOCX, XLSX, CSV, PNG, JPG, ZIP up to 50MB
              </p>
            </div>
          </div>
        )}

        {/* Toolbar: Search and Category Filter */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-lg border dark:border-slate-800">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              placeholder="Search documents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'all', label: 'All Files' },
              { id: 'pdf', label: 'PDFs' },
              { id: 'image', label: 'Images' },
              { id: 'doc', label: 'Documents' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setFilterType(cat.id)}
                className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-all whitespace-nowrap ${
                  filterType === cat.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Attachments List */}
        {isLoading ? (
          <div className="flex items-center justify-center p-8 text-slate-400 gap-2 text-xs font-medium">
            <Loader2 className="h-4 w-4 animate-spin text-blue-500" /> Loading account attachments...
          </div>
        ) : filteredAttachments.length === 0 ? (
          <div className="border border-dashed dark:border-slate-800 rounded-xl p-8 text-center flex flex-col items-center justify-center gap-2">
            <div className="p-3 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400">
              <FileText className="h-8 w-8" />
            </div>
            <div className="space-y-1 max-w-xs">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No attachments found</p>
              <p className="text-[11px] text-slate-400">
                {searchQuery || filterType !== 'all'
                  ? 'No documents match your filter criteria.'
                  : 'No files have been attached to this account yet.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredAttachments.map((file) => {
              const fileName = file.original_name || file.file_name || file.name || 'Untitled document';
              const fileSize = file.size || file.file_size || 0;
              const dateStr = file.created_at ? new Date(file.created_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              }) : 'N/A';

              const isImg = isImageAttachment(file);
              const thumbSrc = mediaService.getMediaUrl(file.thumbnail || file.url || file.file || '');

              return (
                <div
                  key={file.id}
                  className="group relative bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-xl p-3 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between hover:border-blue-300 dark:hover:border-blue-800"
                >
                  {isImg && thumbSrc && (
                    <div
                      onClick={() => handleView(file)}
                      className="mb-2.5 h-32 w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 cursor-pointer relative"
                    >
                      <img
                        src={thumbSrc}
                        alt={fileName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 shrink-0 group-hover:scale-105 transition-transform">
                      {getFileIcon(fileName, file.media_type || file.file_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4
                        className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate cursor-pointer hover:underline"
                        title={fileName}
                        onClick={() => handleView(file)}
                      >
                        {fileName}
                      </h4>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-medium">
                        <span>{formatFileSize(fileSize)}</span>
                        <span>•</span>
                        <span>{dateStr}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {fileName.split('.').pop() || 'FILE'}
                    </span>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400"
                        title="View Document"
                        onClick={() => handleView(file)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        title="Download Document"
                        onClick={() => handleDownload(file)}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      {!readOnly && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          title="Delete Attachment"
                          onClick={() => {
                            if (confirm(`Remove "${fileName}" from this account?`)) {
                              deleteMutation.mutate(file.id);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Preview Lightbox */}
      <Dialog open={!!previewImage} onOpenChange={(open) => { if (!open) setPreviewImage(null); }}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold truncate pr-6">{previewImage?.name}</DialogTitle>
          </DialogHeader>
          {previewImage && (
            <div className="space-y-3">
              <div className="rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center max-h-[65vh]">
                <img
                  src={previewImage.url}
                  alt={previewImage.name}
                  className="max-h-[65vh] w-auto object-contain"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(previewImage.url, '_blank')}
                  className="gap-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open in New Tab
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
