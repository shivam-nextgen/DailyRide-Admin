import { NextResponse } from 'next/server';
import type { ApiErrorDetail } from './api-types';
import { buildBackendTargetUrl, normalizeBackendBaseUrl } from './proxy-security';

const DEFAULT_TIMEOUT_MS = 30_000;

export function getBackendBaseUrl(): string {
  const raw = process.env.BACKEND_API_BASE_URL;
  if (!raw || raw.trim().length === 0) {
    throw new Error('BACKEND_API_BASE_URL is not configured');
  }
  const normalized = normalizeBackendBaseUrl(raw);
  return `${normalized.origin}${normalized.pathname.replace(/\/+$/, '')}`;
}

export function getBackendTimeoutMs(): number {
  const raw = process.env.BACKEND_TIMEOUT_MS;
  if (!raw) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1000 || parsed > 120_000) {
    return DEFAULT_TIMEOUT_MS;
  }
  return Math.floor(parsed);
}

export function createJsonErrorResponse(params: {
  status: number;
  code: string;
  message: string;
  errors?: ApiErrorDetail[];
  requestId: string;
}): NextResponse {
  return NextResponse.json(
    {
      success: false,
      code: params.code,
      message: params.message,
      errors: params.errors ?? [],
    },
    {
      status: params.status,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': params.requestId,
      },
    },
  );
}

export interface BackendFetchOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  search?: string;
  token?: string;
  bodyText?: string;
  requestId: string;
}

export interface BackendFetchSuccess {
  ok: true;
  response: Response;
  requestId: string;
}

export interface BackendFetchError {
  ok: false;
  errorResponse: NextResponse;
}

export async function backendFetch(
  options: BackendFetchOptions,
): Promise<BackendFetchSuccess | BackendFetchError> {
  let targetUrl: URL;
  try {
    targetUrl = buildBackendTargetUrl(
      getBackendBaseUrl(),
      options.path,
      options.search ?? '',
    );
  } catch {
    return {
      ok: false,
      errorResponse: createJsonErrorResponse({
        status: 500,
        code: 'CONFIG_ERROR',
        message: 'Backend service is misconfigured.',
        requestId: options.requestId,
      }),
    };
  }

  const headers = new Headers();
  headers.set('Accept', 'application/json');
  headers.set('X-Request-Id', options.requestId);

  if (options.token) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  const hasBody =
    options.method !== 'GET' &&
    options.bodyText !== undefined &&
    options.bodyText.trim().length > 0;

  if (hasBody) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const response = await fetch(targetUrl, {
      method: options.method,
      headers,
      body: hasBody ? options.bodyText : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(getBackendTimeoutMs()),
    });
    return { ok: true, response, requestId: options.requestId };
  } catch (error) {
    const isTimeout =
      error instanceof DOMException
        ? error.name === 'TimeoutError' || error.name === 'AbortError'
        : error instanceof Error &&
          (error.name === 'TimeoutError' || error.name === 'AbortError');

    return {
      ok: false,
      errorResponse: createJsonErrorResponse({
        status: isTimeout ? 504 : 502,
        code: isTimeout ? 'GATEWAY_TIMEOUT' : 'BAD_GATEWAY',
        message: isTimeout
          ? 'The backend service timed out. Please try again.'
          : 'Unable to reach the backend service. Please try again shortly.',
        requestId: options.requestId,
      }),
    };
  }
}

export async function parseJsonSafely(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim().length === 0) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
