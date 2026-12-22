import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL, API_CONFIGURED, ApiNotConfiguredError } from '@/config/api';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data: T;
  timestamp?: string;
}

// Create centralized Axios instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: any) => void;
  reject: (reason?: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// ----------------------------------------------------------------------------
// Request Interceptor: Injects Bearer Token & Tenant Header
// ----------------------------------------------------------------------------
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (!API_CONFIGURED) {
      // Fail loudly instead of calling same-origin /api/v1 (SPA HTML shell).
      throw new ApiNotConfiguredError('Backend API (VITE_API_URL)');
    }
    // 1. Injected JWT Bearer Token
    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('shaivika_auth_token') ||
      sessionStorage.getItem('token');

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // 2. Tenant Context Header
    const tenantId =
      localStorage.getItem('tenantId') ||
      localStorage.getItem('shaivika_tenant_id') ||
      'tenant-kaizenq-default';

    if (config.headers) {
      config.headers['X-Tenant-ID'] = tenantId;
      if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
        delete config.headers['Content-Type'];
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

const MAX_TRANSIENT_RETRIES = 2;
const RETRY_DELAYS_MS = [1200, 2500];

export function isRetryableApiError(error: AxiosError): boolean {
  const method = (error.config?.method || 'get').toLowerCase();
  const isIdempotent = method === 'get' || method === 'head';
  if (!isIdempotent) return false;

  const status = error.response?.status;
  // Retry on Render cold-start / gateway errors or network timeout (no response)
  return !status || status === 502 || status === 503 || status === 504 || error.code === 'ECONNABORTED';
}

// ----------------------------------------------------------------------------
// Response Interceptor: Automatic Refresh Token Rotation & Cold-Start Retry
// ----------------------------------------------------------------------------
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & {
      _retry?: boolean;
      _transientRetryCount?: number;
    }) | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const transientCount = originalRequest._transientRetryCount ?? 0;
    if (transientCount < MAX_TRANSIENT_RETRIES && isRetryableApiError(error)) {
      originalRequest._transientRetryCount = transientCount + 1;
      const delay = RETRY_DELAYS_MS[transientCount] ?? 2500;
      await new Promise((resolve) => setTimeout(resolve, delay));
      return apiClient(originalRequest);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      const refreshToken =
        localStorage.getItem('refreshToken') ||
        localStorage.getItem('shaivika_refresh_token');

      if (!refreshToken) {
        // No refresh token available, session is expired
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {
          refreshToken,
        });

        const newAccessToken = refreshResponse.data?.data?.accessToken;
        const newRefreshToken = refreshResponse.data?.data?.refreshToken;

        if (newAccessToken) {
          localStorage.setItem('token', newAccessToken);
          localStorage.setItem('shaivika_auth_token', newAccessToken);
          if (newRefreshToken) {
            localStorage.setItem('refreshToken', newRefreshToken);
            localStorage.setItem('shaivika_refresh_token', newRefreshToken);
          }

          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          }

          processQueue(null, newAccessToken);
          return apiClient(originalRequest);
        } else {
          throw new Error('Refresh token rotation failed to return a new access token');
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        localStorage.removeItem('token');
        localStorage.removeItem('shaivika_auth_token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('shaivika_refresh_token');
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;

