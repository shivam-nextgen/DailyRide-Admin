import { adminApi } from '@/lib/api-client';
import { ApiClientError } from '@/lib/api-types';
import { normalizePaginatedResponse } from '@/lib/pagination';

export interface DashboardSummary {
  drivers: { pending: number; approved: number; suspended: number } | null;
  vehicles: { pending: number; approved: number; suspended: number } | null;
  config: { activeDocumentTypes: number; activeVehicleTypes: number } | null;
  rides: { active: number; scheduled: number } | null;
  support: { open: number } | null;
  sos: { active: number } | null;
  bookings: { settlementExceptions: number } | null;
  generatedAt: string;
  source: 'summary' | 'fallback';
}

interface BookingSummaryItem {
  id: string;
  paymentStatus: string;
  aboveHoldPaise: number;
}

async function fetchTotal(path: string, query: Record<string, string | number>): Promise<number> {
  const data = await adminApi<unknown>(path, { query: { ...query, page: 1, limit: 1 } });
  return normalizePaginatedResponse(data).total;
}

async function fetchActiveArrayCount(
  path: string,
  query?: Record<string, string>,
): Promise<number> {
  const data = await adminApi<Array<{ isActive?: boolean }>>(path, { query });
  if (!Array.isArray(data)) return 0;
  return data.filter((item) => item.isActive === true).length;
}

async function runOptional<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 403) {
      return null;
    }
    throw err;
  }
}

async function fetchFallbackDashboardSummary(): Promise<DashboardSummary> {
  const [
    drivers,
    vehicles,
    config,
    rides,
    support,
    sos,
    bookings,
  ] = await Promise.all([
    runOptional(async () => {
      const [pending, approved, suspended] = await Promise.all([
        fetchTotal('drivers', { status: 'pending' }),
        fetchTotal('drivers', { status: 'approved' }),
        fetchTotal('drivers', { status: 'suspended' }),
      ]);
      return { pending, approved, suspended };
    }),
    runOptional(async () => {
      const [pending, approved, suspended] = await Promise.all([
        fetchTotal('vehicles', { status: 'pending' }),
        fetchTotal('vehicles', { status: 'approved' }),
        fetchTotal('vehicles', { status: 'suspended' }),
      ]);
      return { pending, approved, suspended };
    }),
    runOptional(async () => {
      const [activeDocumentTypes, activeVehicleTypes] = await Promise.all([
        fetchActiveArrayCount('document-types', { is_active: 'true' }),
        fetchActiveArrayCount('vehicle-types'),
      ]);
      return { activeDocumentTypes, activeVehicleTypes };
    }),
    runOptional(async () => {
      const [active, scheduled] = await Promise.all([
        fetchTotal('rides', { status: 'started' }),
        fetchTotal('rides', { status: 'scheduled' }),
      ]);
      return { active, scheduled };
    }),
    runOptional(async () => {
      const counts = await Promise.all([
        fetchTotal('support/tickets', { status: 'open' }),
        fetchTotal('support/tickets', { status: 'assigned' }),
        fetchTotal('support/tickets', { status: 'in_progress' }),
        fetchTotal('support/tickets', { status: 'waiting_user' }),
      ]);
      return { open: counts.reduce((sum, n) => sum + n, 0) };
    }),
    runOptional(async () => {
      const counts = await Promise.all([
        fetchTotal('sos/alerts', { status: 'triggered' }),
        fetchTotal('sos/alerts', { status: 'acknowledged' }),
        fetchTotal('sos/alerts', { status: 'escalated' }),
      ]);
      return { active: counts.reduce((sum, n) => sum + n, 0) };
    }),
    runOptional(async () => {
      const data = await adminApi<unknown>('bookings', { query: { page: 1, limit: 100 } });
      const page = normalizePaginatedResponse<BookingSummaryItem>(data);
      const settlementExceptions = page.items.filter(
        (b) => b.paymentStatus === 'settlement_exception' || (b.aboveHoldPaise ?? 0) > 0,
      ).length;
      return { settlementExceptions };
    }),
  ]);

  return {
    drivers,
    vehicles,
    config,
    rides,
    support,
    sos,
    bookings,
    generatedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

/**
 * Fetches dashboard counts via the single fast `GET /admin/dashboard/summary` endpoint.
 * If the backend has not deployed that endpoint yet (404), falls back cleanly to parallel list counts.
 */
export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  try {
    const data = await adminApi<Omit<DashboardSummary, 'source'>>('dashboard/summary');
    return { ...data, source: 'summary' };
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) {
      return fetchFallbackDashboardSummary();
    }
    throw err;
  }
}
