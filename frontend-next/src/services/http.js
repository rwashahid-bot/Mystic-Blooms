import axios from 'axios';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const TOKEN_KEY = 'mb_token';

/** Fired when the server no longer accepts the saved login (expired, disabled, password changed). */
export const SESSION_ENDED = 'mb:session-ended';

const http = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const sent = err.config?.headers?.Authorization;
    if (err.response?.status === 401 && sent && sent === `Bearer ${localStorage.getItem(TOKEN_KEY)}`) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event(SESSION_ENDED));
    }
    const offline = 'Could not reach the server. Please check your connection and try again.';
    const error = new Error(err.response ? err.response.data?.message || 'Something went wrong. Please try again.' : offline);
    error.status = err.response?.status || 0;
    error.isApiError = true;
    return Promise.reject(error);
  }
);

export default http;
