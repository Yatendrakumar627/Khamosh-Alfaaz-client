import axios from 'axios';
import { API_ENDPOINTS } from '../constants';
import { clearAllCache } from '../utils/cache';
import { clearLocalVoiceBrain, setVoiceBrainUser } from '../utils/voiceBrain';
import { clearLocalWritingProfile, setWritingProfileUser } from '../utils/writingProfile';

const rawBaseUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

const api = axios.create({
  baseURL: rawBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 40000, // 40s - handles Render free tier cold boot without multi-minute hangs
});

const isSessionRequest = (url) => {
  if (!url || typeof url !== 'string') return false;
  return url === API_ENDPOINTS.SESSION || url === API_ENDPOINTS.SESSION_LOGIN || url.includes('/api/session');
};

api.interceptors.request.use(config => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('ka_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  response => {
    try {
      if (response.data?.token && typeof window !== 'undefined') {
        localStorage.setItem('ka_token', response.data.token);
      }
      const method = (response.config?.method || '').toLowerCase();
      const url = response.config?.url || '';
      if (['post', 'put', 'patch', 'delete'].includes(method) && (url.includes('/api/entries') || url.includes('/api/backup'))) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('entries-updated'));
        }
      }
    } catch {}
    return response;
  },
  async error => {
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    // Auto-retry once on cold starts (timeouts), network drops, or gateway 502/503/504
    // Only retry idempotent methods so mutating requests (POST/PUT/PATCH/DELETE) cannot duplicate data
    const method = (originalRequest.method || 'get').toLowerCase();
    const isIdempotent = ['get', 'head', 'options'].includes(method) || originalRequest._allowRetry === true;
    const isTimeout = error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout');
    const isNetworkError = !error.response && Boolean(error.request);
    const isGatewayError = error.response && [502, 503, 504].includes(error.response.status);

    const shouldRetry = isIdempotent && (isTimeout || isNetworkError || isGatewayError) &&
      (!originalRequest._retryCount || originalRequest._retryCount < 1);

    if (shouldRetry) {
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;
      const delay = 2000;
      await new Promise(resolve => setTimeout(resolve, delay));
      return api(originalRequest);
    }

    if (error.response?.status === 401 && !isSessionRequest(originalRequest.url) && !originalRequest._authRetry) {
      // If user is currently composing or editing, preserve local drafts and avoid a hard reload
      const isComposing = typeof window !== 'undefined' && (
        window.location.pathname.includes('/edit') ||
        window.location.pathname.includes('/entries') ||
        window.location.pathname.includes('/dashboard')
      );
      if (typeof window !== 'undefined') {
        try {
          let prevVisitorId = null;
          try {
            const rawVisitor = localStorage.getItem('ka_visitor');
            prevVisitorId = rawVisitor ? JSON.parse(rawVisitor)?.id : null;
          } catch {}
          localStorage.removeItem('ka_token');
          localStorage.removeItem('ka_visitor');
          localStorage.removeItem('khamosh-name');
          clearLocalVoiceBrain(prevVisitorId);
          setVoiceBrainUser(null);
          clearLocalWritingProfile(prevVisitorId);
          setWritingProfileUser(null);
          if (!isComposing) {
            localStorage.removeItem('khamosh-draft');
            for (let i = localStorage.length - 1; i >= 0; i--) {
              const k = localStorage.key(i);
              if (k && k.startsWith('khamosh_alfaaz_edit_draft_')) localStorage.removeItem(k);
            }
          }
          clearAllCache();
        } catch {}
      }
      originalRequest._authRetry = true;
      if (!isComposing && typeof window !== 'undefined') {
        window.location.href = '/';
      }
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export const sessionApi = {
  create: (credentials) => api.post(API_ENDPOINTS.SESSION, credentials),
  login: (credentials) => api.post(API_ENDPOINTS.SESSION_LOGIN, credentials),
  checkUsername: (username) => api.get(API_ENDPOINTS.SESSION_USERNAME, { params: { username } }),
  get: () => api.get(API_ENDPOINTS.SESSION),
  updateName: (name) => api.patch(API_ENDPOINTS.SESSION_NAME, { name }),
  getWritingProfile: () => api.get(API_ENDPOINTS.SESSION_WRITING_PROFILE),
  updateWritingProfile: (profile) => api.put(API_ENDPOINTS.SESSION_WRITING_PROFILE, profile),
  deleteWritingProfile: () => api.delete(API_ENDPOINTS.SESSION_WRITING_PROFILE),
  delete: () => api.delete(API_ENDPOINTS.SESSION_DELETE),
};

export const entriesApi = {
  list: (params = {}, config = {}) => api.get(API_ENDPOINTS.ENTRIES, { params, ...config }),
  get: (id, config = {}) => api.get(API_ENDPOINTS.ENTRY(id), config),
  create: (data, config = {}) => api.post(API_ENDPOINTS.ENTRIES, data, config),
  update: (id, data, config = {}) => api.patch(API_ENDPOINTS.ENTRY(id), data, config),
  delete: (id, config = {}) => api.delete(API_ENDPOINTS.ENTRY(id), config),
  trash: (params = {}, config = {}) => api.get(API_ENDPOINTS.ENTRIES_TRASH, { params, ...config }),
  restore: (id, config = {}) => api.post(API_ENDPOINTS.ENTRY_RESTORE(id), {}, config),
  permanentDelete: (id, config = {}) => api.delete(API_ENDPOINTS.ENTRY_PERMANENT_DELETE(id), config),
  emptyTrash: (config = {}) => api.delete(API_ENDPOINTS.ENTRIES_TRASH, config),
  toggleFavorite: (id, value, config = {}) => api.patch(API_ENDPOINTS.ENTRY_FAVORITE(id), { isFavorite: value }, config),
  togglePin: (id, value, config = {}) => api.patch(API_ENDPOINTS.ENTRY_PIN(id), { isPinned: value }, config),
  search: (query, params = {}, config = {}) => api.get(API_ENDPOINTS.SEARCH, { params: { q: query, ...params }, ...config }),
  calendar: (month, config = {}) => api.get(API_ENDPOINTS.CALENDAR, { params: { month }, ...config }),
  onThisDay: (params = {}, config = {}) => api.get(API_ENDPOINTS.ON_THIS_DAY, { params, ...config }),
};

export const categoriesApi = {
  list: () => api.get(API_ENDPOINTS.CATEGORIES),
  create: (data) => api.post(API_ENDPOINTS.CATEGORIES, data),
  update: (id, data) => api.patch(API_ENDPOINTS.CATEGORY(id), data),
  delete: (id) => api.delete(API_ENDPOINTS.CATEGORY(id)),
};

export const exportApi = {
  entry: (id, format) => api.get(API_ENDPOINTS.EXPORT_ENTRY(id, format), { responseType: 'blob' }),
  bulk: (format, data = {}) => api.post(API_ENDPOINTS.EXPORT_BULK(format), data, {
    responseType: 'blob',
  }),
};

export const backupApi = {
  export: () => api.get(API_ENDPOINTS.BACKUP, { responseType: 'blob' }),
  import: (data, pin) => {
    const payload = data instanceof File ? null : { ...data };
    const headers = pin ? { 'x-pin': pin } : {};
    if (data instanceof File) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (pin) parsed.pin = pin;
            resolve(api.post(API_ENDPOINTS.BACKUP_RESTORE, parsed, { headers }));
          } catch (err) {
            reject(err);
          }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(data);
      });
    }
    if (pin && payload) payload.pin = pin;
    return api.post(API_ENDPOINTS.BACKUP_RESTORE, payload, { headers });
  },
  deleteAll: (pin) => api.post(API_ENDPOINTS.BACKUP_DELETE_ALL, { pin }),
};

export const statisticsApi = {
  get: (params = {}, config = {}) =>
    api.get(API_ENDPOINTS.STATISTICS, {
      params: { tz: new Date().getTimezoneOffset(), ...params },
      ...config,
    }),
};

export const publicApi = {
  list: (params = {}, config = {}) => api.get(API_ENDPOINTS.PUBLIC_ENTRIES, { params, ...config }),
  get: (id, config = {}) => api.get(API_ENDPOINTS.PUBLIC_ENTRY(id), config),
  quotes: (params = {}, config = {}) => api.get(API_ENDPOINTS.PUBLIC_QUOTES, { params, ...config }),
  categories: (config = {}) => api.get(API_ENDPOINTS.PUBLIC_CATEGORIES, config),
};

export const healthApi = {
  check: () => api.get(API_ENDPOINTS.HEALTH),
};

export const sttApi = {
  transcribe: ({ audioBase64, mimeType = 'audio/webm', language = 'en-US' }) =>
    api.post(API_ENDPOINTS.STT_TRANSCRIBE, { audioBase64, mimeType, language }, { timeout: 30000 }),
};

export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

export default api;
