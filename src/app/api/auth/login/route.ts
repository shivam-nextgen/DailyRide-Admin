import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { setAdminSessionCookies } from '@/lib/auth-session';
import {
  backendFetch,
  createJsonErrorResponse,
  parseJsonSafely,
} from '@/lib/backend-fetch';
import { isAllowedOrigin } from '@/lib/proxy-security';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Password is required').max(200),
});

interface BackendLoginData {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  mustChangePassword: boolean;
  admin: { id: string; name: string; email: string };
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return createJsonErrorResponse({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid email or password format.',
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
      requestId,
    });
  }

  const result = await backendFetch({
    method: 'POST',
    path: 'admin/auth/login',
    bodyText: JSON.stringify(parsed.data),
    requestId,
  });

  if (!result.ok) {
    return result.errorResponse;
  }

  const upstreamPayload = await parseJsonSafely(result.response);
  const resRequestId = result.response.headers.get('x-request-id') ?? requestId;

  if (!result.response.ok) {
    return NextResponse.json(
      upstreamPayload ?? {
        success: false,
        code: `HTTP_${result.response.status}`,
        message: 'Sign-in failed.',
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
  }

  const envelope = upstreamPayload as {
    success?: boolean;
    message?: string;
    data?: BackendLoginData;
  } | null;

  const data = envelope?.data;
  if (!data?.accessToken || !data.admin?.id || typeof data.expiresInSeconds !== 'number') {
    return createJsonErrorResponse({
      status: 502,
      code: 'BAD_GATEWAY',
      message: 'Unexpected response from authentication service.',
      requestId: resRequestId,
    });
  }

  const response = NextResponse.json(
    {
      success: true,
      message: envelope?.message ?? 'Signed in',
      data: {
        admin: data.admin,
        mustChangePassword: Boolean(data.mustChangePassword),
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

  setAdminSessionCookies(response, {
    accessToken: data.accessToken,
    expiresInSeconds: data.expiresInSeconds,
    mustChangePassword: Boolean(data.mustChangePassword),
    admin: data.admin,
  });

  return response;
}
