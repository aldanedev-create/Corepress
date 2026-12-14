import axios, { AxiosError, type AxiosInstance } from 'axios';
import { toast } from 'react-hot-toast';
import { API_BASE_URL } from './client';

/**
 * Typed axios client used by the api/*.ts modules.
 * The JWT lives in an httpOnly cookie, so there is no Authorization header and
 * no token in localStorage. `withCredentials` is what sends the cookie.
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const status = error.response?.status;
    const message = error.response?.data?.message ?? error.message;

    if (status === 401) {
      // Session expired: send the user back to the login screen once.
      if (!window.location.pathname.startsWith('/login')) {
        toast.error('Session expired. Please sign in again.');
        window.location.assign('/login');
      }
    } else if (status === 403) {
      toast.error(message || 'You do not have permission to do that.');
    } else if (status && status >= 500) {
      toast.error('Server error. Please try again.');
    }

    if (import.meta.env.DEV) {
      console.error(`[api] ${error.config?.method?.toUpperCase()} ${error.config?.url}`, message);
    }

    return Promise.reject(error);
  }
);

/** Unwraps the { success, data } envelope. */
export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await apiClient.get<{ data: T }>(url, { params });
  return response.data.data;
}

export async function post<T>(url: string, body?: unknown): Promise<T> {
  const response = await apiClient.post<{ data: T }>(url, body);
  return response.data.data;
}

export async function put<T>(url: string, body?: unknown): Promise<T> {
  const response = await apiClient.put<{ data: T }>(url, body);
  return response.data.data;
}

export async function patch<T>(url: string, body?: unknown): Promise<T> {
  const response = await apiClient.patch<{ data: T }>(url, body);
  return response.data.data;
}

export async function del<T>(url: string): Promise<T> {
  const response = await apiClient.delete<{ data: T }>(url);
  return response.data.data;
}

export async function uploadFile<T>(
  url: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<{ data: T }>(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded * 100) / event.total));
      }
    },
  });

  return response.data.data;
}

export default apiClient;
