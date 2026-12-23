import { NextRequest, NextResponse } from 'next/server';
import {
  clearAdminSessionCookies,
  readAdminMetaFromRequest,
  readAdminTokenFromRequest,
} from '@/lib/auth-session';

export async function GET(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const token = readAdminTokenFromRequest(req);
  const meta = readAdminMetaFromRequest(req);

  if (!token || !meta || meta.expiresAt <= Date.now()) {
    const res = NextResponse.json(
      {
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Session expired. Please sign in again.',
        errors: [],
      },
      {
        status: 401,
        headers: {
          'Cache-Control': 'no-store',
          'X-Request-Id': requestId,
        },
      },
    );
    clearAdminSessionCookies(res);
    return res;
  }

  return NextResponse.json(
    {
      success: true,
      message: 'OK',
      data: meta,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId,
      },
    },
  );
}
