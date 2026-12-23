import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_MCP_COOKIE,
  ADMIN_TOKEN_COOKIE,
} from './lib/auth-session';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(ADMIN_TOKEN_COOKIE)?.value;
  const mustChangePassword = request.cookies.get(ADMIN_MCP_COOKIE)?.value === '1';

  const isLoginPage = pathname === '/login';
  const isChangePasswordPage = pathname === '/change-password';

  if (!token) {
    if (isLoginPage) {
      return NextResponse.next();
    }
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (mustChangePassword) {
    if (isChangePasswordPage) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/change-password', request.url));
  }

  if (isLoginPage) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|api|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
