export interface NestedPaginatedData<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
  };
}

export interface FlatPaginatedData<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  hasNext: boolean;
}

export interface NormalizedPage<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toFiniteNonNegativeInt(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.trunc(value);
  }
  return fallback;
}

/**
 * Normalizes both backend pagination shapes into one unified shape:
 * - Shape A (nested): { items, pagination: { page, limit, total, totalPages, hasNext } }
 * - Shape B (flat):   { items, page, limit, total, hasNext }
 */
export function normalizePaginatedResponse<T>(data: unknown): NormalizedPage<T> {
  if (!isRecord(data)) {
    return { items: [], page: 1, limit: 20, total: 0, totalPages: 0, hasNext: false };
  }

  const items = Array.isArray(data.items) ? (data.items as T[]) : [];

  if (isRecord(data.pagination)) {
    const p = data.pagination;
    const page = Math.max(1, toFiniteNonNegativeInt(p.page, 1));
    const limit = Math.max(1, toFiniteNonNegativeInt(p.limit, 20));
    const total = toFiniteNonNegativeInt(p.total, items.length);
    const totalPages =
      typeof p.totalPages === 'number' && Number.isFinite(p.totalPages) && p.totalPages >= 0
        ? Math.trunc(p.totalPages)
        : Math.ceil(total / limit);
    const hasNext = typeof p.hasNext === 'boolean' ? p.hasNext : page < totalPages;
    return { items, page, limit, total, totalPages, hasNext };
  }

  const page = Math.max(1, toFiniteNonNegativeInt(data.page, 1));
  const limit = Math.max(1, toFiniteNonNegativeInt(data.limit, 20));
  const total = toFiniteNonNegativeInt(data.total, items.length);
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const hasNext = typeof data.hasNext === 'boolean' ? data.hasNext : page < totalPages;

  return { items, page, limit, total, totalPages, hasNext };
}
