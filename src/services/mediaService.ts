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

export const mediaService = {
  uploadFile: async (file: File): Promise<MediaUploadResponseData> => {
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

    try {
      const response = await apiClient.upload<MediaUploadResponse | MediaUploadResponseData>('/media/upload', formData);
      
      // Unwrap response if formatted with standard wrapper structure
      if ('data' in response && response.data) {
        return response.data;
      }
      return response as MediaUploadResponseData;
    } catch (error) {
      // Fallback try with trailing slash /media/upload/
      try {
        const response = await apiClient.upload<MediaUploadResponse | MediaUploadResponseData>('/media/upload/', formData);
        if ('data' in response && response.data) {
          return response.data;
        }
        return response as MediaUploadResponseData;
      } catch (err) {
        // Fallback try with /api/ prefix /api/media/upload/
        try {
          const response = await apiClient.upload<MediaUploadResponse | MediaUploadResponseData>('/api/media/upload/', formData);
          if ('data' in response && response.data) {
            return response.data;
          }
          return response as MediaUploadResponseData;
        } catch {
          throw error;
        }
      }
    }
  },

  deleteFile: async (id: string | number): Promise<any> => {
    try {
      return await apiClient.delete(`/media/${id}/`);
    } catch {
      try {
        return await apiClient.delete(`/media/delete/${id}/`);
      } catch {
        try {
          return await apiClient.delete(`/api/media/${id}/`);
        } catch (err) {
          console.error(`Failed to delete media ${id}:`, err);
          throw err;
        }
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
