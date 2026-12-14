import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Loader2, Upload, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { apiFetch } from '../api/client';

interface UploadedMedia {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  altText?: string;
  createdAt: string;
}

interface MediaUploadProps {
  onUploadComplete: (media: UploadedMedia) => void;
  onCancel?: () => void;
}

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB

/**
 * Single-file upload with progress. The API stores the file in Cloudinary and
 * returns the created media row.
 */
export const MediaUpload: React.FC<MediaUploadProps> = ({ onUploadComplete, onCancel }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const upload = useCallback(
    async (file: File) => {
      if (file.size > MAX_BYTES) {
        toast.error('Files must be under 4 MB');
        return;
      }

      setIsUploading(true);
      setProgress(10);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await apiFetch<UploadedMedia>('/media/upload', {
          method: 'POST',
          body: formData,
        });

        setProgress(100);
        toast.success('File uploaded');
        onUploadComplete(response.data);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Upload failed');
      } finally {
        setIsUploading(false);
        setProgress(0);
      }
    },
    [onUploadComplete]
  );

  const onDrop = useCallback(
    (accepted: File[]) => {
      if (accepted[0]) void upload(accepted[0]);
    },
    [upload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    disabled: isUploading,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg'],
      'application/pdf': ['.pdf'],
      'video/mp4': ['.mp4'],
      'video/webm': ['.webm'],
    },
  });

  return (
    <div>
      <div
        {...getRootProps()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
          isDragActive
            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
            : 'border-gray-300 hover:border-primary-400 dark:border-gray-700'
        }`}
      >
        <input {...getInputProps()} />
        {isUploading ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Uploading… {progress}%</p>
          </>
        ) : (
          <>
            <Upload className="h-6 w-6 text-gray-400" />
            <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
              Drop a file here, or click to browse
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Images, PDF, MP4/WebM · max 4 MB
            </p>
          </>
        )}
      </div>

      {onCancel && (
        <button type="button" className="btn-secondary mt-3 w-full" onClick={onCancel}>
          <X className="h-4 w-4" /> Cancel
        </button>
      )}
    </div>
  );
};

export default MediaUpload;
