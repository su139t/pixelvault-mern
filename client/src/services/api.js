import axios from 'axios';

// In development, keep requests on the page's host and use Vite's proxy.
// This avoids localhost vs 127.0.0.1 cookie-site mismatches.
const configuredApiUrl = import.meta.env.DEV ? '/api' : (import.meta.env.VITE_API_URL || '/api');
const apiBase = configuredApiUrl.replace(/\/$/, '');

export function apiUrl(path) {
  const pathname = path.startsWith('/api') ? path.slice(4) : path;
  return `${apiBase}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

export async function apiFetch(path, options = {}) {
  const response = await axios({
    url: apiUrl(path), method: options.method || 'GET', data: options.body,
    headers: options.headers, withCredentials: true, validateStatus: () => true,
  });
  return { ok: response.status >= 200 && response.status < 300, status: response.status, json: async () => response.data };
}
