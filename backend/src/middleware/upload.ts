import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../utils/errors';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'application/pdf',
  'video/mp4',
  'video/webm',
]);

/**
 * Vercel caps request bodies at 4.5 MB, so the limit is enforced here too and
 * documented in the README. Memory storage only: buffers go straight to
 * Cloudinary, nothing touches the filesystem (read-only on Vercel).
 */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Math.floor(env.MAX_FILE_SIZE_MB * 1024 * 1024),
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(badRequest(`Unsupported file type: ${file.mimetype}`));
      return;
    }
    cb(null, true);
  },
});

export const MAX_UPLOAD_BYTES = Math.floor(env.MAX_FILE_SIZE_MB * 1024 * 1024);
