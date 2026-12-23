import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  clearAdminSessionCookies,
  readAdminMetaFromRequest,
  readAdminTokenFromRequest,
  setAdminSessionCookies,
} from '@/lib/auth-session';
import {
  backendFetch,
  createJsonErrorResponse,
  parseJsonSafely,
} from '@/lib/backend-fetch';
import { isAllowedOrigin } from '@/lib/proxy-security';

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required').max(200),
  new_password: z.string().min(1, 'New password is required').max(200),
});

interface BackendChangePasswordData {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
}

export async function POST(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();

  if (!isAllowedOrigin(req.headers.get('origin'), req.headers.get('host'))) {
    return createJsonErrorResponse({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Cross-origin request rejected.',
      requestId,
    });
  }

  const token = readAdminTokenFromRequest(req);
  if (!token) {
    return createJsonErrorResponse({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required.',
      requestId,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return createJsonErrorResponse({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid JSON request body.',
      requestId,
    });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return createJsonErrorResponse({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid password payload.',
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
      requestId,
    });
  }

  const result = await backendFetch({
    method: 'POST',
    path: 'admin/auth/change-password',
    token,
    bodyText: JSON.stringify(parsed.data),
    requestId,
  });

  if (!result.ok) {
    return result.errorResponse;
  }

  const upstreamPayload = await parseJsonSafely(result.response);
  const resRequestId = result.response.headers.get('x-request-id') ?? requestId;

  if (!result.response.ok) {
    const errorRes = NextResponse.json(
      upstreamPayload ?? {
        success: false,
        code: `HTTP_${result.response.status}`,
        message: 'Failed to change password.',
        errors: [],
      },
      {
        status: result.response.status,
        headers: {
          'Cache-Control': 'no-store',
          'X-Request-Id': resRequestId,
        },
      },
    );
    if (result.response.status === 401) {
      clearAdminSessionCookies(errorRes);
    }
    return errorRes;
  }

  const envelope = upstreamPayload as {
    success?: boolean;
    message?: string;
    data?: BackendChangePasswordData;
  } | null;

  const data = envelope?.data;
  if (!data?.accessToken || typeof data.expiresInSeconds !== 'number') {
    return createJsonErrorResponse({
      status: 502,
      code: 'BAD_GATEWAY',
      message: 'Unexpected response from password change endpoint.',
      requestId: resRequestId,
    });
  }

  const existingMeta = readAdminMetaFromRequest(req);
  const response = NextResponse.json(
    {
      success: true,
      message: envelope?.message ?? 'Password changed',
      data: {
        mustChangePassword: false,
        expiresInSeconds: data.expiresInSeconds,
      },
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': resRequestId,
      },
    },
  );

  if (existingMeta) {
    setAdminSessionCookies(response, {
      accessToken: data.accessToken,
      expiresInSeconds: data.expiresInSeconds,
      mustChangePassword: false,
      admin: existingMeta.admin,
    });
  } else {
    clearAdminSessionCookies(response);
  }

  return response;
}
