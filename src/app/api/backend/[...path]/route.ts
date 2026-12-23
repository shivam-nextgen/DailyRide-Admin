import { NextRequest, NextResponse } from 'next/server';
import {
  clearAdminSessionCookies,
  readAdminTokenFromRequest,
} from '@/lib/auth-session';
import {
  backendFetch,
  createJsonErrorResponse,
  parseJsonSafely,
} from '@/lib/backend-fetch';
import { isAllowedOrigin, validateProxyPath } from '@/lib/proxy-security';

type ProxyMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

async function handleProxy(
  req: NextRequest,
  context: RouteContext,
  method: ProxyMethod,
): Promise<NextResponse> {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

  if (method !== 'GET' && !isAllowedOrigin(req.headers.get('origin'), req.headers.get('host'))) {
    return createJsonErrorResponse({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Cross-origin request rejected.',
      requestId,
    });
  }

  const token = readAdminTokenFromRequest(req);
  if (!token) {
    const res = createJsonErrorResponse({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
      requestId,
    });
    clearAdminSessionCookies(res);
    return res;
  }

  const { path } = await context.params;
  const validation = validateProxyPath(path);
  if (!validation.ok) {
    return createJsonErrorResponse({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: validation.reason,
      requestId,
    });
  }

  let bodyText: string | undefined;
  if (method !== 'GET') {
    const raw = await req.text();
    if (raw.trim().length > 0) {
      bodyText = raw;
    }
  }

  const result = await backendFetch({
    method,
    path: validation.safePath,
    search: req.nextUrl.search,
    token,
    bodyText,
    requestId,
  });

  if (!result.ok) {
    return result.errorResponse;
  }

  const upstreamRequestId = result.response.headers.get('x-request-id') ?? requestId;
  const payload = await parseJsonSafely(result.response);

  const response = NextResponse.json(
    payload ?? {
      success: result.response.ok,
      message: result.response.ok ? 'OK' : `Request failed with status ${result.response.status}`,
      data: result.response.ok ? {} : undefined,
      ...(result.response.ok
        ? {}
        : { code: `HTTP_${result.response.status}`, errors: [] }),
    },
    {
      status: result.response.status,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': upstreamRequestId,
      },
    },
  );

  if (result.response.status === 401) {
    clearAdminSessionCookies(response);
  }

  return response;
}

export async function GET(req: NextRequest, context: RouteContext) {
  return handleProxy(req, context, 'GET');
}

export async function POST(req: NextRequest, context: RouteContext) {
  return handleProxy(req, context, 'POST');
}

export async function PUT(req: NextRequest, context: RouteContext) {
  return handleProxy(req, context, 'PUT');
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  return handleProxy(req, context, 'PATCH');
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  return handleProxy(req, context, 'DELETE');
}
