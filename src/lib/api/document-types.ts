import { z } from 'zod';
import { adminApi } from '@/lib/api-client';

export type DocumentAppliesTo = 'driver' | 'vehicle';

export interface AdminDocumentType {
  id: string;
  code: string;
  name: string;
  appliesTo: DocumentAppliesTo;
  isRequired: boolean;
  hasExpiry: boolean;
  hasNumber: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentTypesFilter {
  appliesTo?: DocumentAppliesTo;
  isActive?: boolean;
}

export interface CreateDocumentTypePayload {
  code: string;
  name: string;
  applies_to: DocumentAppliesTo;
  is_required: boolean;
  has_expiry: boolean;
  has_number: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface UpdateDocumentTypePayload {
  name?: string;
  is_required?: boolean;
  has_expiry?: boolean;
  has_number?: boolean;
  is_active?: boolean;
  sort_order?: number;
}

export const DOCUMENT_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,49}$/;

export const createDocumentTypeFormSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(
      z
        .string()
        .regex(
          DOCUMENT_CODE_REGEX,
          'Use 2–50 uppercase letters, digits, or underscores, starting with a letter.',
        ),
    ),
  name: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(100, 'Display name must be at most 100 characters.'),
  applies_to: z.enum(['driver', 'vehicle']),
  is_required: z.boolean(),
  has_expiry: z.boolean(),
  has_number: z.boolean(),
  is_active: z.boolean(),
  sort_order: z
    .number({ invalid_type_error: 'Sort order must be a number.' })
    .int('Sort order must be a whole number.')
    .min(0, 'Sort order must be between 0 and 10,000.')
    .max(10_000, 'Sort order must be between 0 and 10,000.'),
});

export type CreateDocumentTypeFormValues = z.infer<typeof createDocumentTypeFormSchema>;

export const updateDocumentTypeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Display name is required.')
    .max(100, 'Display name must be at most 100 characters.'),
  is_required: z.boolean(),
  has_expiry: z.boolean(),
  has_number: z.boolean(),
  is_active: z.boolean(),
  sort_order: z
    .number({ invalid_type_error: 'Sort order must be a number.' })
    .int('Sort order must be a whole number.')
    .min(0, 'Sort order must be between 0 and 10,000.')
    .max(10_000, 'Sort order must be between 0 and 10,000.'),
});

export type UpdateDocumentTypeFormValues = z.infer<typeof updateDocumentTypeFormSchema>;

/**
 * Computes a minimal partial update payload containing only changed fields.
 * Never includes immutable fields (`code` or `applies_to`).
 */
export function buildUpdateDocumentTypePayload(
  original: AdminDocumentType,
  values: UpdateDocumentTypeFormValues,
): UpdateDocumentTypePayload {
  const payload: UpdateDocumentTypePayload = {};
  const trimmedName = values.name.trim();

  if (trimmedName !== original.name) payload.name = trimmedName;
  if (values.is_required !== original.isRequired) payload.is_required = values.is_required;
  if (values.has_expiry !== original.hasExpiry) payload.has_expiry = values.has_expiry;
  if (values.has_number !== original.hasNumber) payload.has_number = values.has_number;
  if (values.is_active !== original.isActive) payload.is_active = values.is_active;
  if (values.sort_order !== original.sortOrder) payload.sort_order = values.sort_order;

  return payload;
}

export async function fetchDocumentTypes(
  filter: DocumentTypesFilter = {},
  signal?: AbortSignal,
): Promise<AdminDocumentType[]> {
  return adminApi<AdminDocumentType[]>('document-types', {
    query: {
      applies_to: filter.appliesTo,
      is_active: filter.isActive !== undefined ? String(filter.isActive) : undefined,
    },
    signal,
  });
}

export async function createDocumentType(
  payload: CreateDocumentTypePayload,
): Promise<AdminDocumentType> {
  return adminApi<AdminDocumentType>('document-types', {
    method: 'POST',
    body: payload,
  });
}

export async function updateDocumentType(
  documentTypeId: string,
  payload: UpdateDocumentTypePayload,
): Promise<AdminDocumentType> {
  return adminApi<AdminDocumentType>(`document-types/${documentTypeId}`, {
    method: 'PUT',
    body: payload,
  });
}
