import React, { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Paperclip,
  Upload,
  FileText,
  Image as ImageIcon,
  File as FileIcon,
  Eye,
  Download,
  Trash2,
  Loader2,
  ExternalLink,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mediaService, MediaAssetItem, buildAttachmentCategory } from '@/services/mediaService';
import { toast } from 'sonner';

interface EntityAttachmentsProps {
  entityType: string;
  entityId?: string | number | null;
  readOnly?: boolean;
  pendingFiles?: File[];
  onPendingFilesChange?: (files: File[]) => void;
  title?: string;
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg']);

const isImageFile = (name?: string, mime?: string, mediaType?: string) => {
  if (mediaType?.toUpperCase() === 'IMAGE') return true;
  if (mime?.startsWith('image/')) return true;
  const ext = name?.split('.').pop()?.toLowerCase() || '';
  return IMAGE_EXTS.has(ext);
};

const isPdfFile = (name?: string, mime?: string) => {
  if (mime === 'application/pdf') return true;
  return name?.toLowerCase().endsWith('.pdf') ?? false;
};

const formatSize = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const EntityAttachments: React.FC<EntityAttachmentsProps> = ({
  entityType,
  entityId,
  readOnly = false,
  pendingFiles = [],
  onPendingFilesChange,
  title = 'Attachments',
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    name: string;
    url: string;
    isImage: boolean;
    isPdf: boolean;
  } | null>(null);

  const hasEntityId = entityId !== undefined && entityId !== null && String(entityId).trim() !== '';
  const category = hasEntityId ? buildAttachmentCategory(entityType, entityId!) : '';

  const { data: attachments = [], isLoading } = useQuery<MediaAssetItem[]>({
    queryKey: ['entityAttachments', category],
    queryFn: () => mediaService.listByCategory(category),
    enabled: hasEntityId,
    staleTime: 60 * 1000,
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    if (!hasEntityId) {
      if (onPendingFilesChange) {
        onPendingFilesChange([...pendingFiles, ...selected]);
        toast.success(`${selected.length} file(s) queued for upload on save.`);
      }
      return;
    }

    setIsUploading(true);
    let successCount = 0;
    for (const file of selected) {
      try {
        await mediaService.uploadFile(file, category);
        successCount += 1;
      } catch (err: any) {
        toast.error(err?.message || `Failed to upload ${file.name}`);
      }
    }
    setIsUploading(false);
    if (successCount > 0) {
      toast.success(`Uploaded ${successCount} attachment(s).`);
      queryClient.invalidateQueries({ queryKey: ['entityAttachments', category] });
    }
  };

  const handleDelete = async (assetId: string) => {
    setDeletingId(assetId);
    try {
      await mediaService.deleteFile(assetId);
      toast.success('Attachment removed.');
      queryClient.invalidateQueries({ queryKey: ['entityAttachments', category] });
    } catch {
      toast.error('Failed to delete attachment.');
    } finally {
      setDeletingId(null);
    }
  };

  const removePendingFile = (idx: number) => {
    if (!onPendingFilesChange) return;
    onPendingFilesChange(pendingFiles.filter((_, i) => i !== idx));
  };

  const openPreview = (item: MediaAssetItem) => {
    const url = mediaService.getMediaUrl(item.url);
    const img = isImageFile(item.original_name, item.mime_type, item.media_type);
    const pdf = isPdfFile(item.original_name, item.mime_type);
    if (img || pdf) {
      setPreviewItem({ name: item.original_name, url, isImage: img, isPdf: pdf });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center">
            <Paperclip className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Images, PDFs, Word/Excel documents (max 25 MB per file)
            </p>
          </div>
        </div>

        {!readOnly && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
              className="hidden"
              onChange={handleFileSelect}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-3 text-xs font-semibold gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {isUploading ? 'Uploading...' : 'Attach Files'}
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>Loading attachments...</span>
        </div>
      ) : attachments.length === 0 && pendingFiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-5 px-4 text-center text-xs text-slate-400">
          {readOnly ? 'No attachments uploaded for this record.' : 'No attachments yet. Click "Attach Files" to upload images, PDFs, or documents.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {attachments.map((item) => {
            const img = isImageFile(item.original_name, item.mime_type, item.media_type);
            const pdf = isPdfFile(item.original_name, item.mime_type);
            const resolvedUrl = mediaService.getMediaUrl(item.url);
            const thumbUrl = item.thumbnail ? mediaService.getMediaUrl(item.thumbnail) : resolvedUrl;

            return (
              <div
                key={item.id}
                className="group flex items-center gap-3 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openPreview(item)}
                  className="w-11 h-11 rounded-lg overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                  title="Preview / Open"
                >
                  {img ? (
                    <img src={thumbUrl} alt={item.original_name} className="w-full h-full object-cover" />
                  ) : pdf ? (
                    <FileText className="w-5 h-5 text-rose-500" />
                  ) : (
                    <FileIcon className="w-5 h-5 text-indigo-500" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={item.original_name}>
                    {item.original_name}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {formatSize(item.size)}
                    {item.extension ? ` • ${item.extension.toUpperCase()}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-500 hover:text-indigo-600"
                    onClick={() => openPreview(item)}
                    title="View"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </Button>
                  <a
                    href={resolvedUrl}
                    download={item.original_name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  {!readOnly && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === item.id}
                      className="h-7 w-7 text-slate-400 hover:text-rose-600"
                      onClick={() => handleDelete(item.id)}
                      title="Delete"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          {pendingFiles.map((file, idx) => {
            const img = isImageFile(file.name, file.type);
            const pdf = isPdfFile(file.name, file.type);
            return (
              <div
                key={`pending-${idx}-${file.name}`}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20"
              >
                <div className="w-11 h-11 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                  {img ? (
                    <ImageIcon className="w-5 h-5 text-amber-600" />
                  ) : pdf ? (
                    <FileText className="w-5 h-5 text-rose-500" />
                  ) : (
                    <FileIcon className="w-5 h-5 text-indigo-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    {formatSize(file.size)} • Queued (uploads on save)
                  </p>
                </div>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-rose-600"
                    onClick={() => removePendingFile(idx)}
                    title="Remove"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!previewItem} onOpenChange={(open) => !open && setPreviewItem(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900">
          <DialogHeader className="flex flex-row items-center justify-between pr-8">
            <DialogTitle className="text-sm font-bold truncate">{previewItem?.name}</DialogTitle>
            {previewItem && (
              <a
                href={previewItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline shrink-0"
              >
                Open in new tab <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </DialogHeader>
          <div className="flex-1 min-h-[400px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-2">
            {previewItem?.isImage ? (
              <img src={previewItem.url} alt={previewItem.name} className="max-w-full max-h-[72vh] object-contain rounded" />
            ) : previewItem?.isPdf ? (
              <iframe src={previewItem.url} title={previewItem.name} className="w-full h-[72vh] rounded" />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
