import { ApiClientError, type ApiErrorDetail } from './api-types';

type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

function buildQueryString(query?: Record<string, QueryValue>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const str = params.toString();
  return str.length > 0 ? `?${str}` : '';
}

function redirectToLoginOnUnauthorized(): void {
  if (typeof window === 'undefined') return;
  const pathname = window.location.pathname;
  if (pathname === '/login') return;
  const next = encodeURIComponent(pathname + window.location.search);
  window.location.assign(`/login?next=${next}`);
}

async function performRequest<T>(url: string, options: ApiRequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const headers = new Headers();
  headers.set('Accept', 'application/json');

  const hasBody = method !== 'GET' && options.body !== undefined;
  if (hasBody) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${url}${buildQueryString(options.query)}`, {
    method,
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: options.signal,
  });

  const requestId = response.headers.get('X-Request-Id');
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const isObj = typeof payload === 'object' && payload !== null;
  const envelope = isObj ? (payload as Record<string, unknown>) : null;

  if (!response.ok || (envelope && envelope.success === false)) {
    const code =
      envelope && typeof envelope.code === 'string'
        ? envelope.code
        : `HTTP_${response.status}`;
    const message =
      envelope && typeof envelope.message === 'string'
        ? envelope.message
        : `Request failed with status ${response.status}`;
    const errors =
      envelope && Array.isArray(envelope.errors)
        ? (envelope.errors as ApiErrorDetail[])
        : [];

    if (response.status === 401 && !url.startsWith('/api/auth/login')) {
      redirectToLoginOnUnauthorized();
    }

    throw new ApiClientError({
      status: response.status,
      code,
      message,
      errors,
      requestId,
    });
  }

  if (envelope && 'data' in envelope) {
    return envelope.data as T;
  }

  return payload as T;
}

/** Browser wrapper for proxied `/api/backend/admin/*` endpoints. */
export function adminApi<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const normalized = path.replace(/^\/+/, '');
  const fullPath = normalized.startsWith('admin/') ? normalized : `admin/${normalized}`;
  return performRequest<T>(`/api/backend/${fullPath}`, options);
}

/** Browser wrapper for same-origin `/api/auth/*` endpoints. */
export function authApi<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const normalized = path.replace(/^\/+/, '');
  return performRequest<T>(`/api/auth/${normalized}`, options);
}
