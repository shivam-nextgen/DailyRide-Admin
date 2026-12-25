import { describe, expect, it } from 'vitest';
import {
  buildUpdateDocumentTypePayload,
  createDocumentTypeFormSchema,
  type AdminDocumentType,
} from '@/lib/api/document-types';

const sampleDoc: AdminDocumentType = {
  id: '65a0b1c2d3e4f5a6b7c8d9e0',
  code: 'DRIVING_LICENCE',
  name: 'Driving licence',
  appliesTo: 'driver',
  isRequired: true,
  hasExpiry: true,
  hasNumber: true,
  isActive: true,
  sortOrder: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('createDocumentTypeFormSchema', () => {
  const valid = {
    code: 'police_verification',
    name: 'Police verification certificate',
    applies_to: 'driver' as const,
    is_required: true,
    has_expiry: true,
    has_number: false,
    is_active: true,
    sort_order: 3,
  };

  it('auto-uppercases and accepts valid document type values', () => {
    const parsed = createDocumentTypeFormSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe('POLICE_VERIFICATION');
    }
  });

  it('rejects invalid code patterns', () => {
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, code: '1ABC' }).success,
    ).toBe(false);
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, code: 'A' }).success,
    ).toBe(false);
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, code: 'BAD-CODE' }).success,
    ).toBe(false);
  });

  it('enforces sort_order range 0..10000 and integer requirement', () => {
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, sort_order: -1 }).success,
    ).toBe(false);
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, sort_order: 10_001 }).success,
    ).toBe(false);
    expect(
      createDocumentTypeFormSchema.safeParse({ ...valid, sort_order: 1.5 }).success,
    ).toBe(false);
  });
});

describe('buildUpdateDocumentTypePayload', () => {
  it('returns empty object when nothing changed', () => {
    const payload = buildUpdateDocumentTypePayload(sampleDoc, {
      name: 'Driving licence',
      is_required: true,
      has_expiry: true,
      has_number: true,
      is_active: true,
      sort_order: 1,
    });
    expect(payload).toEqual({});
  });

  it('sends only changed fields and never includes code or applies_to', () => {
    const payload = buildUpdateDocumentTypePayload(sampleDoc, {
      name: '  Driving Licence (Updated)  ',
      is_required: true,
      has_expiry: false,
      has_number: true,
      is_active: false,
      sort_order: 1,
    });
    expect(payload).toEqual({
      name: 'Driving Licence (Updated)',
      has_expiry: false,
      is_active: false,
    });
    expect('code' in payload).toBe(false);
    expect('applies_to' in payload).toBe(false);
  });
});
