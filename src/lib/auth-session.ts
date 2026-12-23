import type { NextRequest } from 'next/server';
import type { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import type { AdminIdentity, AdminSessionMeta } from './api-types';

export const ADMIN_TOKEN_COOKIE = 'dr_admin_token';
export const ADMIN_META_COOKIE = 'dr_admin_meta';
export const ADMIN_MCP_COOKIE = 'dr_admin_mcp';

const isProduction = process.env.NODE_ENV === 'production';

function baseCookieOptions(maxAge?: number) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    ...(maxAge !== undefined ? { maxAge: Math.max(0, Math.floor(maxAge)) } : {}),
  };
}

export interface SessionPayload {
  accessToken: string;
  expiresInSeconds: number;
  mustChangePassword: boolean;
  admin: AdminIdentity;
}

export function setAdminSessionCookies(res: NextResponse, payload: SessionPayload): AdminSessionMeta {
  const maxAge = Math.max(1, Math.floor(payload.expiresInSeconds));
  const meta: AdminSessionMeta = {
    admin: payload.admin,
    mustChangePassword: payload.mustChangePassword,
    expiresAt: Date.now() + maxAge * 1000,
  };

  res.cookies.set(ADMIN_TOKEN_COOKIE, payload.accessToken, baseCookieOptions(maxAge));
  res.cookies.set(ADMIN_META_COOKIE, JSON.stringify(meta), baseCookieOptions(maxAge));

  if (payload.mustChangePassword) {
    res.cookies.set(ADMIN_MCP_COOKIE, '1', baseCookieOptions(maxAge));
  } else {
    res.cookies.set(ADMIN_MCP_COOKIE, '', baseCookieOptions(0));
  }

  return meta;
}

export function clearAdminSessionCookies(res: NextResponse): void {
  res.cookies.set(ADMIN_TOKEN_COOKIE, '', baseCookieOptions(0));
  res.cookies.set(ADMIN_META_COOKIE, '', baseCookieOptions(0));
  res.cookies.set(ADMIN_MCP_COOKIE, '', baseCookieOptions(0));
}

export function parseAdminMeta(raw: string | undefined): AdminSessionMeta | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    const admin = obj.admin;
    if (typeof admin !== 'object' || admin === null) return null;
    const adminObj = admin as Record<string, unknown>;
    if (
      typeof adminObj.id !== 'string' ||
      typeof adminObj.name !== 'string' ||
      typeof adminObj.email !== 'string' ||
      typeof obj.mustChangePassword !== 'boolean' ||
      typeof obj.expiresAt !== 'number' ||
      !Number.isFinite(obj.expiresAt)
    ) {
      return null;
    }
    return {
      admin: {
        id: adminObj.id,
        name: adminObj.name,
        email: adminObj.email,
      },
      mustChangePassword: obj.mustChangePassword,
      expiresAt: obj.expiresAt,
    };
  } catch {
    return null;
  }
}

export function readAdminTokenFromRequest(req: NextRequest): string | null {
  const token = req.cookies.get(ADMIN_TOKEN_COOKIE)?.value;
  return token && token.trim().length > 0 ? token : null;
}

export function readAdminMetaFromRequest(req: NextRequest): AdminSessionMeta | null {
  return parseAdminMeta(req.cookies.get(ADMIN_META_COOKIE)?.value);
}

export async function readAdminTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(ADMIN_TOKEN_COOKIE)?.value;
  return token && token.trim().length > 0 ? token : null;
}

export async function readAdminMetaFromCookies(): Promise<AdminSessionMeta | null> {
  const store = await cookies();
  return parseAdminMeta(store.get(ADMIN_META_COOKIE)?.value);
}
