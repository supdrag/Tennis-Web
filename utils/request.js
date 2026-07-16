import axios from 'axios';
import { SESSION_STORAGE_KEY } from '@/store/session';

function resolveApiBaseUrl() {
  const configured = String(import.meta.env.VITE_API_BASE_URL || '/api/v1').trim() || '/api/v1';
  if (/^https?:\/\//i.test(configured)) {
    return configured;
  }

  if (typeof window === 'undefined' || !import.meta.env.DEV) {
    return configured;
  }

  const protocol = window.location.protocol || 'http:';
  const hostname = window.location.hostname || '127.0.0.1';
  const apiPort = String(import.meta.env.VITE_API_PORT || '3000').trim();
  const normalizedPath = configured.startsWith('/') ? configured : `/${configured}`;

  return `${protocol}//${hostname}${apiPort ? `:${apiPort}` : ''}${normalizedPath}`;
}

const request = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 12000
});

request.interceptors.request.use((config) => {
  const session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || '{}');
  if (session.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

request.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status ?? 0;
    const data = error?.response?.data;
    const dataText = typeof data === 'string' ? data : '';
    const networkLike =
      status >= 500 &&
      (dataText.includes('ECONNREFUSED') ||
        dataText.toLowerCase().includes('connect') ||
        dataText.toLowerCase().includes('proxy'));

    if (!error?.response || networkLike) {
      error.message = '后端服务不可用，请先启动 API 服务（npm run api 或 npm run dev）。';
    }
    return Promise.reject(error);
  }
);

export default request;
