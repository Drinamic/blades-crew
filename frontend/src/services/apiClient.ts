import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ApiError } from '../types';
import { toastEmitter } from '../lib/toastEmitter';

// Allow callers to opt out of the global error toast on a per-request basis.
// Useful for endpoints where certain error codes are semantically valid
// (e.g. 404 on /matches meaning "no matches yet").
declare module 'axios' {
  interface AxiosRequestConfig {
    _skipToast?: boolean;
  }
  interface InternalAxiosRequestConfig {
    _skipToast?: boolean;
  }
}

// In produzione (immagine unificata) BASE_URL è vuoto → URL relativo /api/...
// In sviluppo locale impostare VITE_API_URL=http://localhost:3000 nel proprio .env.local
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

const apiClient: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 10_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- Request interceptor: inject JWT ---
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// --- Response interceptor: handle errors ---
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiError>) => {
    const status = error.response?.status;

    if (status === 401) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      // Notify the React auth context via a DOM event instead of hard-navigating.
      // This keeps React Router in control and avoids full-page reloads on
      // background polling 401s.
      window.dispatchEvent(new CustomEvent('auth:expired'));
      return Promise.reject(error);
    }

    // Emit toast for all other non-cancelled errors unless the caller opted out
    if (!axios.isCancel(error) && !error.config?._skipToast) {
      const serverMessage = error.response?.data?.message;
      const message = Array.isArray(serverMessage)
        ? serverMessage[0]
        : serverMessage ?? error.message ?? 'Errore di rete';

      if (status === 409) {
        toastEmitter.emit({
          type: 'info',
          title: String(message),
          message: '',
        });
      } else {
        toastEmitter.emit({
          type: 'error',
          title: status ? `Errore ${status}` : 'Errore di rete',
          message: String(message),
        });
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
