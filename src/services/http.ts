import { create, isAxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const USE_MOCK = process.env.EXPO_PUBLIC_USE_MOCK !== 'false';
// 60s timeout so Render free-tier cold starts can finish waking up instead of aborting at 15s.
export const http = create({ baseURL: process.env.EXPO_PUBLIC_API_URL, timeout: 60000 });
export const TOKEN_KEY = 'brb_access_token';
export const REFRESH_TOKEN_KEY = 'brb_refresh_token';

// SecureStore has no web native module (its calls throw on web), so tokens fall
// back to localStorage there. Native builds keep using the secure keychain.
interface WebStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const webStorage =
  Platform.OS === 'web'
    ? (globalThis as { localStorage?: WebStorage }).localStorage ?? null
    : null;

async function readItem(key: string): Promise<string | null> {
  if (webStorage) {
    try {
      return webStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function writeItem(key: string, value: string): Promise<void> {
  if (webStorage) {
    try {
      webStorage.setItem(key, value);
      return;
    } catch {
      return;
    }
  }
  await SecureStore.setItemAsync(key, value);
}

async function removeItem(key: string): Promise<void> {
  if (webStorage) {
    try {
      webStorage.removeItem(key);
      return;
    } catch {
      return;
    }
  }
  await SecureStore.deleteItemAsync(key);
}

const PUBLIC_ENDPOINTS = [
  '/auth/register/',
  '/auth/login/',
  '/auth/verify-email/',
  '/auth/resend-verification/',
  '/auth/token/refresh/',
  '/auth/password-reset/',
];

http.interceptors.request.use(async (cfg) => {
  if (!PUBLIC_ENDPOINTS.some((p) => cfg.url?.includes(p))) {
    const token = await readItem(TOKEN_KEY);
    if (token) cfg.headers.Authorization = `Bearer ${token}`;
  }
  return cfg;
});

// --- session expiry events & JWT helpers ------------------------------------

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();
let sessionExpiredNotified = false;

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

function notifySessionExpired(): void {
  if (sessionExpiredNotified) return;
  sessionExpiredNotified = true;
  sessionExpiredListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Keep notifying other listeners if one throws.
    }
  });
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64Url(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = normalized.length % 4;
    const padded = padLen === 0 ? normalized : normalized + '='.repeat(4 - padLen);
    let output = '';
    for (let i = 0; i < padded.length; i += 4) {
      const c1 = BASE64_CHARS.indexOf(padded[i]);
      const c2 = BASE64_CHARS.indexOf(padded[i + 1]);
      const c3 = padded[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 2]);
      const c4 = padded[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 3]);
      if (c1 < 0 || c2 < 0) return null;
      const n = (c1 << 18) | (c2 << 12) | ((c3 < 0 ? 0 : c3) << 6) | (c4 < 0 ? 0 : c4);
      output += String.fromCharCode((n >> 16) & 255);
      if (c3 >= 0) output += String.fromCharCode((n >> 8) & 255);
      if (c4 >= 0) output += String.fromCharCode(n & 255);
    }
    return output;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, skewSeconds = 10): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return true;
  const decoded = decodeBase64Url(parts[1]);
  if (!decoded) return true;
  try {
    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp <= Math.floor(Date.now() / 1000) + skewSeconds;
  } catch {
    return true;
  }
}

export function isSessionExpiredError(error: unknown): boolean {
  return sessionExpiredNotified && isAxiosError(error) && error.response?.status === 401;
}

// --- automatic access-token refresh -----------------------------------------
//
// The backend issues short-lived access tokens (15 minutes) and rotates the
// refresh token on every use. A 401 on a protected endpoint triggers a single
// shared refresh call and retries the original request once with the new token.
// Only auth rejections (401/403 or missing refresh token) clear the session
// and redirect to Login; network/cold-start timeouts keep stored tokens intact.

const NO_REFRESH_URLS = [...PUBLIC_ENDPOINTS, '/auth/logout/'];
const AUTH_TOKEN_ERROR_CODES = new Set([
  'token_not_valid',
  'not_authenticated',
  'user_not_found',
  'user_inactive',
]);

let refreshInFlight: Promise<string | null> | null = null;
let pendingNotifyOnFail = false;

async function requestNewAccessToken(): Promise<string | null> {
  const refresh = await readItem(REFRESH_TOKEN_KEY);
  if (!refresh) {
    await clearAuthTokens();
    if (pendingNotifyOnFail) notifySessionExpired();
    return null;
  }
  try {
    const { data } = await http.post<{ access: string; refresh?: string }>(
      '/auth/token/refresh/',
      { refresh },
    );
    if (!data?.access) {
      await clearAuthTokens();
      if (pendingNotifyOnFail) notifySessionExpired();
      return null;
    }
    // Keep the rotated refresh token so the next refresh 15 minutes later succeeds.
    await setAuthTokens(data.access, data.refresh);
    return data.access;
  } catch (err) {
    const status = isAxiosError(err) ? err.response?.status : undefined;
    if (status === 401 || status === 403) {
      await clearAuthTokens();
      if (pendingNotifyOnFail) notifySessionExpired();
      return null;
    }
    // Preserve tokens on network/timeout/5xx failures (e.g. Render cold start).
    throw err;
  }
}

export function refreshAccessToken(options?: { notifyOnFail?: boolean }): Promise<string | null> {
  pendingNotifyOnFail = pendingNotifyOnFail || Boolean(options?.notifyOnFail);
  if (!refreshInFlight) {
    refreshInFlight = requestNewAccessToken().finally(() => {
      refreshInFlight = null;
      pendingNotifyOnFail = false;
    });
  }
  return refreshInFlight;
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!isAxiosError(error)) throw error;
    const original = error.config as (InternalAxiosRequestConfig & { _brbRetried?: boolean }) | undefined;
    if (!original || error.response?.status !== 401) throw error;
    if (original._brbRetried) throw error;
    if (NO_REFRESH_URLS.some((p) => (original.url ?? '').includes(p))) throw error;

    const code = getApiErrorCode(error);
    if (code && !AUTH_TOKEN_ERROR_CODES.has(code)) throw error;

    original._brbRetried = true;
    const access = await refreshAccessToken({ notifyOnFail: true });
    if (!access) throw error;

    if (original.headers) {
      if (typeof (original.headers as { set?: (k: string, v: string) => void }).set === 'function') {
        (original.headers as { set: (k: string, v: string) => void }).set('Authorization', `Bearer ${access}`);
      } else {
        original.headers.Authorization = `Bearer ${access}`;
      }
    }
    return http(original);
  },
);

export async function getAccessToken(): Promise<string | null> {
  return readItem(TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return readItem(REFRESH_TOKEN_KEY);
}

export async function setAuthTokens(access: string, refresh?: string): Promise<void> {
  sessionExpiredNotified = false;
  await writeItem(TOKEN_KEY, access);
  if (refresh) await writeItem(REFRESH_TOKEN_KEY, refresh);
}

export async function clearAuthTokens(): Promise<void> {
  await removeItem(TOKEN_KEY);
  await removeItem(REFRESH_TOKEN_KEY);
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (isAxiosError(error)) {
    const code = (error.response?.data as { code?: unknown } | undefined)?.code;
    if (typeof code === 'string') return code;
  }
  return undefined;
}

export function extractApiError(error: unknown): string {
  if (isAxiosError(error)) {
    // No response at all: the request never reached the server.
    if (!error.response) {
      return error.code === 'ECONNABORTED'
        ? 'The request timed out. Please try again.'
        : "Can't reach the server. Check your internet connection and try again.";
    }

    const data: any = error.response.data;
    if (data && typeof data === 'object') {
      if (error.response.status === 401 && data.code === 'token_not_valid') {
        return 'Your session has expired. Please log in again.';
      }
      if (typeof data.detail === 'string' && data.detail) return data.detail;
      const first = Object.values(data)[0];
      if (Array.isArray(first) && first[0]) return String(first[0]);
      if (typeof first === 'string' && first) return first;
    }
  }
  return 'Something went wrong. Please try again.';
}