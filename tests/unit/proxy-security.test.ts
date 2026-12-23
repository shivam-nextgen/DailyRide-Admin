import { describe, expect, it } from 'vitest';
import {
  buildBackendTargetUrl,
  isAllowedOrigin,
  validateProxyPath,
} from '@/lib/proxy-security';

describe('validateProxyPath', () => {
  it('allows valid /admin/* paths', () => {
    expect(validateProxyPath(['admin', 'drivers'])).toEqual({
      ok: true,
      safePath: 'admin/drivers',
    });
    expect(validateProxyPath(['admin', 'cities', '65a0b1c2d3e4f5a6b7c8d9e0', 'config'])).toEqual({
      ok: true,
      safePath: 'admin/cities/65a0b1c2d3e4f5a6b7c8d9e0/config',
    });
  });

  it('rejects non-admin paths', () => {
    expect(validateProxyPath(['auth', 'login']).ok).toBe(false);
    expect(validateProxyPath(['payments', 'webhook']).ok).toBe(false);
    expect(validateProxyPath(['health']).ok).toBe(false);
  });

  it('blocks login and change-password through generic proxy', () => {
    expect(validateProxyPath(['admin', 'auth', 'login']).ok).toBe(false);
    expect(validateProxyPath(['admin', 'auth', 'change-password']).ok).toBe(false);
  });

  it('rejects traversal, backslashes, encoded dots, double encoding, empty segments, and null bytes', () => {
    expect(validateProxyPath([]).ok).toBe(false);
    expect(validateProxyPath(['admin', '..', 'auth']).ok).toBe(false);
    expect(validateProxyPath(['admin', '.', 'drivers']).ok).toBe(false);
    expect(validateProxyPath(['admin', 'drivers\\secret']).ok).toBe(false);
    expect(validateProxyPath(['admin', '%2e%2e', 'health']).ok).toBe(false);
    expect(validateProxyPath(['admin', '%252e%252e', 'health']).ok).toBe(false);
    expect(validateProxyPath(['admin', 'drivers\0test']).ok).toBe(false);
    expect(validateProxyPath(['admin', '']).ok).toBe(false);
    expect(validateProxyPath(['admin', 'drivers/../../etc']).ok).toBe(false);
  });
});

describe('buildBackendTargetUrl', () => {
  it('preserves /api/v1 prefix and query string', () => {
    const url = buildBackendTargetUrl(
      'https://dailyride-backend.onrender.com/api/v1/',
      'admin/drivers',
      '?status=pending&page=2',
    );
    expect(url.toString()).toBe(
      'https://dailyride-backend.onrender.com/api/v1/admin/drivers?status=pending&page=2',
    );
  });

  it('works when base URL has no trailing slash', () => {
    const url = buildBackendTargetUrl(
      'https://dailyride-backend.onrender.com/api/v1',
      'admin/sos/alerts',
      '',
    );
    expect(url.toString()).toBe(
      'https://dailyride-backend.onrender.com/api/v1/admin/sos/alerts',
    );
  });
});

describe('isAllowedOrigin', () => {
  it('accepts absent or matching origin', () => {
    expect(isAllowedOrigin(null, 'localhost:3000')).toBe(true);
    expect(isAllowedOrigin('http://localhost:3000', 'localhost:3000')).toBe(true);
    expect(isAllowedOrigin('https://admin.dailyride.in', 'admin.dailyride.in')).toBe(true);
  });

  it('rejects mismatched or malformed origins', () => {
    expect(isAllowedOrigin('https://evil.example.com', 'admin.dailyride.in')).toBe(false);
    expect(isAllowedOrigin('not-a-url', 'admin.dailyride.in')).toBe(false);
  });
});
