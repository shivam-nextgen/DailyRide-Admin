import { NextRequest, NextResponse } from 'next/server';
import { clearAdminSessionCookies } from '@/lib/auth-session';
import { createJsonErrorResponse } from '@/lib/backend-fetch';
import { isAllowedOrigin } from '@/lib/proxy-security';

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

  const response = NextResponse.json(
    {
      success: true,
      message: 'Signed out',
      data: {},
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId,
      },
    },
  );

  clearAdminSessionCookies(response);
  return response;
}
