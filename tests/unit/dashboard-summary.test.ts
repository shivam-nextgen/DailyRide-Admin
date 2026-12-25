import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@/lib/api-types';
import { fetchDashboardSummary } from '@/lib/dashboard-summary';

const adminApiMock = vi.fn();

vi.mock('@/lib/api-client', () => ({
  adminApi: (...args: unknown[]) => adminApiMock(...args),
}));

describe('fetchDashboardSummary', () => {
  beforeEach(() => {
    adminApiMock.mockReset();
  });

  it('uses single dashboard/summary endpoint when available', async () => {
    adminApiMock.mockResolvedValueOnce({
      drivers: { pending: 2, approved: 5, suspended: 1 },
      vehicles: { pending: 1, approved: 4, suspended: 0 },
      config: { activeDocumentTypes: 6, activeVehicleTypes: 2 },
      rides: { active: 3, scheduled: 7 },
      support: { open: 4 },
      sos: { active: 0 },
      bookings: null,
      generatedAt: '2026-12-24T08:30:00.000Z',
    });

    const result = await fetchDashboardSummary();
    expect(adminApiMock).toHaveBeenCalledTimes(1);
    expect(adminApiMock).toHaveBeenCalledWith('dashboard/summary');
    expect(result.source).toBe('summary');
    expect(result.drivers).toEqual({ pending: 2, approved: 5, suspended: 1 });
    expect(result.bookings).toBeNull();
  });

  it('falls back cleanly when dashboard/summary returns 404', async () => {
    adminApiMock.mockImplementation((path: string, options?: { query?: Record<string, unknown> }) => {
      if (path === 'dashboard/summary') {
        return Promise.reject(
          new ApiClientError({ status: 404, code: 'NOT_FOUND', message: 'Not found' }),
        );
      }
      if (path === 'document-types' || path === 'vehicle-types') {
        return Promise.resolve([{ isActive: true }, { isActive: false }]);
      }
      if (path === 'bookings') {
        return Promise.resolve({
          items: [
            { id: '1', paymentStatus: 'settlement_exception', aboveHoldPaise: 0 },
            { id: '2', paymentStatus: 'paid', aboveHoldPaise: 500 },
            { id: '3', paymentStatus: 'paid', aboveHoldPaise: 0 },
          ],
          page: 1,
          limit: 100,
          total: 3,
          hasNext: false,
        });
      }
      if (options?.query?.status === 'pending') {
        return Promise.resolve({ items: [], pagination: { page: 1, limit: 1, total: 9, totalPages: 9, hasNext: true } });
      }
      return Promise.resolve({ items: [], page: 1, limit: 1, total: 1, hasNext: false });
    });

    const result = await fetchDashboardSummary();
    expect(result.source).toBe('fallback');
    expect(result.drivers?.pending).toBe(9);
    expect(result.config).toEqual({ activeDocumentTypes: 1, activeVehicleTypes: 1 });
    expect(result.bookings).toEqual({ settlementExceptions: 2 });
  });

  it('rethrows non-404 errors from dashboard/summary', async () => {
    adminApiMock.mockRejectedValueOnce(
      new ApiClientError({ status: 500, code: 'INTERNAL_ERROR', message: 'Boom' }),
    );
    await expect(fetchDashboardSummary()).rejects.toThrow('Boom');
  });
});
