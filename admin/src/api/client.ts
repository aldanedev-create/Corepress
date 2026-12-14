/**
 * Single place that knows where the API lives.
 * - Development: VITE_API_URL or the Vite proxy at /api (first-party cookie).
 * - Production: VITE_API_URL points at the deployed backend project, and every
 *   request is sent with credentials so the httpOnly session cookie travels.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export interface ApiEnvelope<T = any> {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown;
  timestamp: string;
  statusCode: number;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/** Accepts "/api/posts", "/posts" or a full URL and resolves it against the base. */
function resolveUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/api') ? path.slice(4) : path;
  return `${API_BASE_URL}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<ApiEnvelope<T>> {
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;

  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  const response = await fetch(resolveUrl(path), {
    ...options,
    headers,
    // Required for the httpOnly session cookie.
    credentials: 'include',
  });

  const text = await response.text();
  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = text ? (JSON.parse(text) as ApiEnvelope<T>) : null;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.errors
    );
  }

  return payload;
}

/** Convenience wrappers for the pages that only need the data payload. */
export const api = {
  get: <T>(path: string) => apiFetch<T>(path).then((res) => res.data),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
    }).then((res) => res.data),
  put: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }).then((res) => res.data),
  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) }).then((res) => res.data),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }).then((res) => res.data),
};
