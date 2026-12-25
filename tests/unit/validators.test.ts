import { describe, expect, it } from 'vitest';
import {
  bookingSettingsSchema,
  cityConfigFormSchema,
  parseGeoJsonBoundary,
  rejectReasonSchema,
} from '@/lib/validators';

describe('bookingSettingsSchema', () => {
  const valid = {
    approvalTimeoutMinutes: 15,
    instantBookingAllowed: true,
    freeCancelMinutesBeforeDeparture: 60,
    lateCancelMinutesBeforeDeparture: 15,
    lateCancelFeeBasisPoints: 1000,
    veryLateCancelFeeBasisPoints: 2500,
    driverStrikeSuspensionThreshold: 3,
    reason: 'Routine policy update',
  };

  it('accepts valid booking settings', () => {
    expect(bookingSettingsSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects late cancel window exceeding free cancel window', () => {
    const result = bookingSettingsSchema.safeParse({
      ...valid,
      freeCancelMinutesBeforeDeparture: 15,
      lateCancelMinutesBeforeDeparture: 30,
    });
    expect(result.success).toBe(false);
  });

  it('rejects late cancel fee exceeding very-late fee', () => {
    const result = bookingSettingsSchema.safeParse({
      ...valid,
      lateCancelFeeBasisPoints: 3000,
      veryLateCancelFeeBasisPoints: 2000,
    });
    expect(result.success).toBe(false);
  });
});

describe('cityConfigFormSchema', () => {
  const valid = {
    currency: 'INR' as const,
    timezone: 'Asia/Kolkata',
    commissionPercent: 7.5,
    minFareRupees: 20,
    maxDetourMeters: 5000,
    maxPickupRadiusMeters: 1000,
    maxDropRadiusMeters: 1500,
    bike: { enabled: true, minPricePerKmRupees: '2', maxPricePerKmRupees: '8' },
    car: { enabled: true, minPricePerKmRupees: '', maxPricePerKmRupees: '' },
    reason: 'Q1 fare calibration',
  };

  it('accepts valid city config', () => {
    expect(cityConfigFormSchema.safeParse(valid).success).toBe(true);
  });

  it('validates pickup and drop corridor radius bounds (100..10000m or empty)', () => {
    expect(
      cityConfigFormSchema.safeParse({
        ...valid,
        maxPickupRadiusMeters: '',
        maxDropRadiusMeters: '',
      }).success,
    ).toBe(true);
    expect(
      cityConfigFormSchema.safeParse({ ...valid, maxPickupRadiusMeters: 50 }).success,
    ).toBe(false);
    expect(
      cityConfigFormSchema.safeParse({ ...valid, maxDropRadiusMeters: 12000 }).success,
    ).toBe(false);
  });

  it('rejects partial vehicle fare bands and min > max', () => {
    expect(
      cityConfigFormSchema.safeParse({
        ...valid,
        bike: { enabled: true, minPricePerKmRupees: '2', maxPricePerKmRupees: '' },
      }).success,
    ).toBe(false);

    expect(
      cityConfigFormSchema.safeParse({
        ...valid,
        car: { enabled: true, minPricePerKmRupees: '12', maxPricePerKmRupees: '8' },
      }).success,
    ).toBe(false);
  });

  it('rejects commission above 50% or >2 decimal places', () => {
    expect(cityConfigFormSchema.safeParse({ ...valid, commissionPercent: 55 }).success).toBe(false);
    expect(cityConfigFormSchema.safeParse({ ...valid, commissionPercent: 5.123 }).success).toBe(false);
  });
});

describe('rejectReasonSchema', () => {
  it('requires note when reason_code is OTHER', () => {
    expect(rejectReasonSchema.safeParse({ reason_code: 'OTHER' }).success).toBe(false);
    expect(
      rejectReasonSchema.safeParse({ reason_code: 'OTHER', note: 'Blurry corner' }).success,
    ).toBe(true);
  });

  it('allows empty note for non-OTHER reason codes', () => {
    expect(
      rejectReasonSchema.safeParse({ reason_code: 'DOCUMENT_EXPIRED' }).success,
    ).toBe(true);
  });

  it('rejects control characters in note', () => {
    expect(
      rejectReasonSchema.safeParse({ reason_code: 'OTHER', note: 'line1\nline2' }).success,
    ).toBe(false);
  });
});

describe('parseGeoJsonBoundary', () => {
  it('parses direct Polygon and Feature wrappers', () => {
    const poly = {
      type: 'Polygon',
      coordinates: [[[72.8, 21.1], [72.9, 21.1], [72.9, 21.2], [72.8, 21.1]]],
    };
    expect(parseGeoJsonBoundary(JSON.stringify(poly)).ok).toBe(true);
    expect(
      parseGeoJsonBoundary(JSON.stringify({ type: 'Feature', geometry: poly })).ok,
    ).toBe(true);
  });

  it('rejects Point or invalid JSON', () => {
    expect(parseGeoJsonBoundary('not json').ok).toBe(false);
    expect(
      parseGeoJsonBoundary(JSON.stringify({ type: 'Point', coordinates: [72.8, 21.1] })).ok,
    ).toBe(false);
  });
});
