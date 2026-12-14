import { get, post, put, del, uploadFile } from './axios';
import type { Media, MediaFilters, PaginatedResponse } from '../types/media.types';

/**
 * Only endpoints that exist on the API are declared here.
 * Uploads are single-file because Vercel caps request bodies at 4.5 MB.
 */
const MEDIA_ENDPOINTS = {
  GET_ALL: '/media',
  GET_BY_ID: (id: string) => `/media/${id}`,
  UPLOAD: '/media/upload',
  UPDATE: (id: string) => `/media/${id}`,
  DELETE: (id: string) => `/media/${id}`,
  BULK_DELETE: '/media/bulk-delete',
  STATS: '/media/stats',
};

export const getMedia = async (filters: MediaFilters = {}): Promise<PaginatedResponse<Media>> => {
  const params = new URLSearchParams();
  if (filters.page) params.append('page', String(filters.page));
  if (filters.limit) params.append('limit', String(filters.limit));
  if (filters.fileType) params.append('fileType', filters.fileType);
  if (filters.search) params.append('search', filters.search);

  return get<PaginatedResponse<Media>>(`${MEDIA_ENDPOINTS.GET_ALL}?${params.toString()}`);
};

export const getMediaById = async (id: string): Promise<Media> =>
  get<Media>(MEDIA_ENDPOINTS.GET_BY_ID(id));

export const uploadMedia = async (
  file: File,
  onProgress?: (progress: number) => void
): Promise<Media> => uploadFile<Media>(MEDIA_ENDPOINTS.UPLOAD, file, onProgress);

export const deleteMedia = async (id: string): Promise<void> => {
  await del(MEDIA_ENDPOINTS.DELETE(id));
};

export const updateMedia = async (id: string, data: Partial<Media>): Promise<Media> =>
  put<Media>(MEDIA_ENDPOINTS.UPDATE(id), data);

export const bulkDeleteMedia = async (ids: string[]): Promise<void> => {
  await post(MEDIA_ENDPOINTS.BULK_DELETE, { ids });
};

export const getMediaStats = async (): Promise<{
  total: number;
  size: number;
  images: number;
  videos: number;
}> => get(MEDIA_ENDPOINTS.STATS);

export const getDownloadUrl = (media: Media): string => media.fileUrl;

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};

export const isImage = (media: Media): boolean => media.fileType.startsWith('image/');
export const isVideo = (media: Media): boolean => media.fileType.startsWith('video/');
export const isPdf = (media: Media): boolean => media.fileType === 'application/pdf';

export const getFileExtension = (filename: string): string => {
  const parts = filename.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
};

export const getFileIcon = (media: Media): string => {
  if (isImage(media)) return 'image';
  if (isVideo(media)) return 'video';
  if (isPdf(media)) return 'pdf';
  return 'file';
};

export default {
  getMedia,
  getMediaById,
  uploadMedia,
  deleteMedia,
  updateMedia,
  bulkDeleteMedia,
  getMediaStats,
  getDownloadUrl,
  formatFileSize,
  isImage,
  isVideo,
  isPdf,
  getFileExtension,
  getFileIcon,
};
