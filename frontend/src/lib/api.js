import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

const UNSAFE_METHODS = ['post', 'put', 'patch', 'delete'];

/**
 * The one HTTP client for the app. The session lives in an httpOnly cookie
 * set by the API (never readable here), so every request is sent with
 * credentials. State-changing requests also carry the CSRF token.
 */
const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20000, withCredentials: true });

// CSRF token: fetched once from the API (it's also in a cookie, but a front end
// on another domain can't read the API's cookies), refreshed if the API rejects it.
let csrfToken = null;
let csrfRequest = null;

export function getCsrfToken() {
  if (csrfToken) return Promise.resolve(csrfToken);
  if (!csrfRequest) {
    csrfRequest = axios.get(`${API_URL}/api/auth/csrf`, { withCredentials: true, timeout: 20000 })
      .then((res) => {
        csrfToken = res.data.csrfToken;
        return csrfToken;
      })
      .finally(() => { csrfRequest = null; });
  }
  return csrfRequest;
}

api.interceptors.request.use(async (config) => {
  if (UNSAFE_METHODS.includes((config.method || 'get').toLowerCase())) {
    config.headers['X-CSRF-Token'] = await getCsrfToken();
  }
  return config;
});

// Connection status: listeners hear false when the API can't be reached at all,
// and true again on the next response (used by the "can't reach the server" banner)
const connectionListeners = new Set();
let reachable = true;
const setReachable = (value) => {
  if (value === reachable) return;
  reachable = value;
  connectionListeners.forEach((listener) => listener(value));
};
export const isApiReachable = () => reachable;
export function onConnectionChange(listener) {
  connectionListeners.add(listener);
  return () => connectionListeners.delete(listener);
}

let onUnauthorized = () => {};
/** AuthContext registers what to do when the API says the session has ended. */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

api.interceptors.response.use(
  (response) => {
    setReachable(true);
    return response;
  },
  async (error) => {
    const { config, response } = error;
    if (response) setReachable(true);
    else if (!axios.isCancel(error)) setReachable(false);
    // Stale CSRF token (e.g. cookie expired): get a new one and retry once
    if (response?.status === 403 && response.data?.error === 'CSRF_INVALID' && config && !config._csrfRetried) {
      csrfToken = null;
      config._csrfRetried = true;
      return api(config);
    }
    const isAuthCall = config?.url?.startsWith('/auth/');
    if (response?.status === 401 && !isAuthCall) onUnauthorized();
    return Promise.reject(error);
  }
);

/** Human-readable message from an API error. */
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return error.response.data?.message || fallback;
};

/** Field errors ({ field: message }) from a 400 validation response. */
export const fieldErrors = (error) => error.response?.data?.errors || {};

export default api;
