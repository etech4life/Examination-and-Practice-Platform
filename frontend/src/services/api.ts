// ==========================================
// Axios API client configuration
// ==========================================
import axios from 'axios';

const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.startsWith('192.168.'));

// The backend serves this app, so the API is same-origin by default.
// VITE_API_URL can point a separately hosted frontend at a remote API.
const API_BASE_URL = isLocal ? '/api' : import.meta.env.VITE_API_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request interceptor – attach JWT token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor – handle expired or invalid sessions cleanly
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      const token = localStorage.getItem('auth_token');
      const isAuthEndpoint =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/verify') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/auth/forgot-password') ||
        requestUrl.includes('/auth/verify-otp') ||
        requestUrl.includes('/auth/reset-password') ||
        requestUrl.includes('/auth/change-password') ||
        requestUrl.includes('/auth/logout') ||
        requestUrl.includes('/staff');

      const isStaffPath =
        typeof window !== 'undefined' && window.location.pathname.startsWith('/staff');

      if (!isAuthEndpoint && !isStaffPath && token !== 'local-workspace-session') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('student_profile');
        window.dispatchEvent(new Event('auth-change'));
        if (window.location.pathname !== '/login') {
          // Tell the sign-in page why the session ended.
          const reason = error.response?.data?.code === 'SESSION_LOCKED' ? 'elsewhere' : 'expired';
          window.location.href = `/login?reason=${reason}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
