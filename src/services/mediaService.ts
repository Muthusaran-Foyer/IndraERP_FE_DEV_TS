import { apiClient, BASE_URL } from '@/lib/api-client';

export interface MediaUploadResponseData {
  id: string;
  url: string;
  thumbnail?: string | null;
  media_type: string;
  size: number;
  width?: number | null;
  height?: number | null;
}

export interface MediaUploadResponse {
  success: boolean;
  message: string;
  data: MediaUploadResponseData;
  errors?: any[];
}

const BLOCKED_EXTENSIONS = [
  '.exe', '.bat', '.cmd', '.sh', '.bin', '.vbs', '.js', '.mjs',
  '.php', '.phtml', '.php3', '.php4', '.php5', '.asp', '.aspx',
  '.jsp', '.jspx', '.cgi', '.pl', '.py', '.msi', '.scr', '.ps1'
];
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface MediaAssetItem {
  id: string;
  media_type: string;
  category: string;
  file_type?: string;
  original_name: string;
  stored_name?: string;
  url: string;
  thumbnail?: string | null;
  mime_type?: string;
  extension?: string;
  size: number;
  description?: string;
  uploaded_by_username?: string;
  created_at?: string;
}

export const buildAttachmentCategory = (entityType: string, entityId: string | number) =>
  `${entityType}_${entityId}`;

export const mediaService = {
  uploadFile: async (file: File, category = 'general', description = ''): Promise<MediaUploadResponseData> => {
    if (!file) {
      throw new Error('No file provided for upload.');
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds maximum permitted limit of 25 MB.`);
    }

    const lowerName = file.name.toLowerCase();
    const isDangerous = BLOCKED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (isDangerous) {
      throw new Error('Upload blocked: Executable or script file formats are not permitted.');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('media', file);
    formData.append('category', category);
    if (description) formData.append('description', description);

    try {
      const response = await apiClient.upload<MediaUploadResponse | MediaUploadResponseData>('/api/media/upload/', formData);
      if ('data' in response && response.data) {
        return response.data;
      }
      return response as MediaUploadResponseData;
    } catch (error) {
      try {
        const response = await apiClient.upload<MediaUploadResponse | MediaUploadResponseData>('/media/upload/', formData);
        if ('data' in response && response.data) {
          return response.data;
        }
        return response as MediaUploadResponseData;
      } catch {
        throw error;
      }
    }
  },

  listByCategory: async (category: string): Promise<MediaAssetItem[]> => {
    if (!category) return [];
    const res: any = await apiClient.get(`/api/media/?category=${encodeURIComponent(category)}&page_size=100`);
    const raw = res?.data?.results ?? res?.results ?? res?.data ?? res;
    return Array.isArray(raw) ? raw : [];
  },

  uploadPendingAttachments: async (entityType: string, entityId: string | number | undefined | null, files: File[]) => {
    if (!entityId || !files || files.length === 0) return;
    const category = buildAttachmentCategory(entityType, entityId);
    await Promise.all(files.map((f) => mediaService.uploadFile(f, category)));
  },

  deleteFile: async (id: string | number): Promise<any> => {
    try {
      return await apiClient.delete(`/api/media/${id}/`);
    } catch {
      try {
        return await apiClient.delete(`/media/${id}/`);
      } catch (err) {
        console.error(`Failed to delete media ${id}:`, err);
        throw err;
      }
    }
  },

  getMediaUrl: (url: string): string => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
      return url;
    }
    return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
  },
};
