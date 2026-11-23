import axios from 'axios';

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
/** Server origin (without /api/v1) — used to resolve /uploads/... and /media/... image paths. */
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('interiox_access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = String(error.config?.url || '');
    const isAuthForm = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/google');
    if (error.response?.status === 401 && !isAuthForm) {
      // Token expired / account suspended: drop the session and go to the login page.
      localStorage.removeItem('interiox_access_token');
      localStorage.removeItem('interiox_user');
      const path = window.location.pathname;
      if (!path.startsWith('/login') && !path.startsWith('/register') && path !== '/') window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const mediaUrl = (p?: string | null): string => {
  if (!p) return '';
  return /^(https?:|data:|blob:)/.test(p) ? p : `${API_ORIGIN}${p}`;
};

export const errMsg = (e: any, fallback = 'Something went wrong'): string =>
  e?.response?.data?.message || (e?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : e?.message) || fallback;

/** Reads an image file and downsizes it (max 1600px, JPEG) so uploads stay small and fast. */
export function fileToDataUrl(file: File, maxSide = 1600, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas not supported'));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file is not a readable image')); };
    img.src = url;
  });
}

/** Uploads an image to the backend and returns its relative URL (store this in documents). */
export async function uploadImage(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const res = await api.post('/uploads', { dataUrl });
  return res.data.data.url as string;
}
