export interface PathValidationResult {
  ok: true;
  safePath: string;
}

export interface PathValidationFailure {
  ok: false;
  reason: string;
}

const BLOCKED_PROXY_PATHS = new Set<string>([
  'admin/auth/login',
  'admin/auth/change-password',
]);

const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

/**
 * Validates and normalizes catch-all proxy segments for `/api/backend/[...path]`.
 * - Rejects empty segments, traversal (`..`, `.`), backslashes, null bytes, encoded dots/slashes.
 * - Requires normalized path to start with `admin/`.
 * - Blocks `admin/auth/login` and `admin/auth/change-password` so cookies stay synchronized via `/api/auth/*`.
 */
export function validateProxyPath(
  segments: readonly string[],
): PathValidationResult | PathValidationFailure {
  if (!Array.isArray(segments) || segments.length === 0) {
    return { ok: false, reason: 'Path is required' };
  }

  const normalizedSegments: string[] = [];

  for (const raw of segments) {
    if (typeof raw !== 'string' || raw.length === 0) {
      return { ok: false, reason: 'Empty path segment is not allowed' };
    }

    // Reject raw traversal, slashes, backslashes, null bytes, and encoded variants.
    const lower = raw.toLowerCase();
    if (
      raw.includes('..') ||
      raw.includes('\\') ||
      raw.includes('/') ||
      raw.includes('\0') ||
      lower.includes('%2e') ||
      lower.includes('%2f') ||
      lower.includes('%5c') ||
      lower.includes('%00') ||
      lower.includes('%25')
    ) {
      return { ok: false, reason: 'Invalid path segment' };
    }

    if (raw === '.' || !SAFE_SEGMENT_PATTERN.test(raw)) {
      return { ok: false, reason: 'Path segment contains disallowed characters' };
    }

    normalizedSegments.push(raw);
  }

  const safePath = normalizedSegments.join('/');

  if (!safePath.startsWith('admin/')) {
    return { ok: false, reason: 'Only /admin/* routes may be accessed through this proxy' };
  }

  if (BLOCKED_PROXY_PATHS.has(safePath.toLowerCase())) {
    return { ok: false, reason: 'Use /api/auth/* for authentication routes' };
  }

  return { ok: true, safePath };
}

/**
 * Safely normalizes BACKEND_API_BASE_URL without losing `/api/v1` prefix.
 */
export function normalizeBackendBaseUrl(rawBaseUrl: string): URL {
  const trimmed = rawBaseUrl.trim().replace(/\/+$/, '');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('BACKEND_API_BASE_URL must use http or https');
  }
  return parsed;
}

/**
 * Constructs target URL strictly anchored to BACKEND_API_BASE_URL origin & path prefix.
 */
export function buildBackendTargetUrl(
  rawBaseUrl: string,
  safePath: string,
  search: string,
): URL {
  const base = normalizeBackendBaseUrl(rawBaseUrl);
  const basePath = base.pathname.replace(/\/+$/, '');
  const cleanRelative = safePath.replace(/^\/+/, '');
  const target = new URL(base.origin);
  target.pathname = `${basePath}/${cleanRelative}`;
  if (search) {
    target.search = search.startsWith('?') ? search : `?${search}`;
  }
  if (target.origin !== base.origin) {
    throw new Error('Upstream origin mismatch');
  }
  if (basePath && !target.pathname.startsWith(`${basePath}/`)) {
    throw new Error('Upstream path prefix mismatch');
  }
  return target;
}

/**
 * Defense-in-depth CSRF check for state-changing requests:
 * If an `Origin` header is present, it must match the request host/origin.
 */
export function isAllowedOrigin(originHeader: string | null, hostHeader: string | null): boolean {
  if (!originHeader) return true;
  if (!hostHeader) return false;
  try {
    const originUrl = new URL(originHeader);
    return originUrl.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}
