import { describe, expect, it } from 'vitest';
import { normalizePaginatedResponse } from '@/lib/pagination';

describe('normalizePaginatedResponse', () => {
  it('normalizes Shape A (nested pagination object)', () => {
    const result = normalizePaginatedResponse<{ id: string }>({
      items: [{ id: '1' }, { id: '2' }],
      pagination: {
        page: 2,
        limit: 20,
        total: 42,
        totalPages: 3,
        hasNext: true,
      },
    });
    expect(result).toEqual({
      items: [{ id: '1' }, { id: '2' }],
      page: 2,
      limit: 20,
      total: 42,
      totalPages: 3,
      hasNext: true,
    });
  });

  it('normalizes Shape B (flat pagination fields)', () => {
    const result = normalizePaginatedResponse<{ id: string }>({
      items: [{ id: 'a' }],
      page: 1,
      limit: 10,
      total: 25,
      hasNext: true,
    });
    expect(result).toEqual({
      items: [{ id: 'a' }],
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNext: true,
    });
  });

  it('handles empty or unexpected payloads safely', () => {
    expect(normalizePaginatedResponse(null)).toEqual({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      hasNext: false,
    });
  });
});
