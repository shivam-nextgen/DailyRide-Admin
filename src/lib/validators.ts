import { z } from 'zod';
import { REVIEW_REASON_CODES } from './api-types';

export const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, 'Must be a valid 24-character hex ID');

export const rejectReasonSchema = z
  .object({
    reason_code: z.enum(REVIEW_REASON_CODES),
    note: z.string().trim().max(300, 'Note must be at most 300 characters').optional(),
  })
  .superRefine((data, ctx) => {
    if (data.reason_code === 'OTHER' && (!data.note || data.note.trim().length === 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'A note is required when the reason is OTHER.',
      });
    }
    if (data.note && /[\u0000-\u001F\u007F]/.test(data.note)) {
      ctx.addIssue({
        code: 'custom',
        path: ['note'],
        message: 'Note cannot contain line breaks or control characters.',
      });
    }
  });

export type RejectReasonFormValues = z.infer<typeof rejectReasonSchema>;

export const bookingSettingsSchema = z
  .object({
    approvalTimeoutMinutes: z.number().int().min(1).max(120),
    instantBookingAllowed: z.boolean(),
    freeCancelMinutesBeforeDeparture: z.number().int().min(0).max(1440),
    lateCancelMinutesBeforeDeparture: z.number().int().min(0).max(1440),
    lateCancelFeeBasisPoints: z.number().int().min(0).max(10_000),
    veryLateCancelFeeBasisPoints: z.number().int().min(0).max(10_000),
    driverStrikeSuspensionThreshold: z.number().int().min(1).max(10),
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
  })
  .superRefine((val, ctx) => {
    if (val.lateCancelMinutesBeforeDeparture > val.freeCancelMinutesBeforeDeparture) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateCancelMinutesBeforeDeparture'],
        message: 'Late cancel window cannot exceed free cancel window.',
      });
    }
    if (val.lateCancelFeeBasisPoints > val.veryLateCancelFeeBasisPoints) {
      ctx.addIssue({
        code: 'custom',
        path: ['lateCancelFeeBasisPoints'],
        message: 'Late cancel fee cannot exceed very-late cancel fee.',
      });
    }
  });

export type BookingSettingsFormValues = z.infer<typeof bookingSettingsSchema>;

const vehicleBandSchema = z
  .object({
    enabled: z.boolean(),
    minPricePerKmRupees: z.string().trim(),
    maxPricePerKmRupees: z.string().trim(),
  })
  .superRefine((band, ctx) => {
    const hasMin = band.minPricePerKmRupees.length > 0;
    const hasMax = band.maxPricePerKmRupees.length > 0;
    if (hasMin !== hasMax) {
      ctx.addIssue({
        code: 'custom',
        path: ['minPricePerKmRupees'],
        message: 'Set both min and max price/km, or leave both empty.',
      });
      return;
    }
    if (hasMin && hasMax) {
      const min = Number(band.minPricePerKmRupees);
      const max = Number(band.maxPricePerKmRupees);
      if (!Number.isFinite(min) || min <= 0 || min > 1000) {
        ctx.addIssue({
          code: 'custom',
          path: ['minPricePerKmRupees'],
          message: 'Enter a valid amount between ₹0.01 and ₹1,000.',
        });
      }
      if (!Number.isFinite(max) || max <= 0 || max > 1000) {
        ctx.addIssue({
          code: 'custom',
          path: ['maxPricePerKmRupees'],
          message: 'Enter a valid amount between ₹0.01 and ₹1,000.',
        });
      }
      if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
        ctx.addIssue({
          code: 'custom',
          path: ['minPricePerKmRupees'],
          message: 'Min price/km cannot exceed max price/km.',
        });
      }
    }
  });

export const cityConfigFormSchema = z.object({
  currency: z.literal('INR'),
  timezone: z.string().trim().min(3, 'Enter a valid IANA timezone (e.g. Asia/Kolkata)'),
  commissionPercent: z
    .number()
    .min(0, 'Commission cannot be negative')
    .max(50, 'Commission cannot exceed 50%')
    .refine((n) => Math.round(n * 100) === Number((n * 100).toFixed(6)), {
      message: 'Commission supports at most 2 decimal places',
    }),
  minFareRupees: z
    .number()
    .min(0, 'Minimum fare cannot be negative')
    .max(1000, 'Minimum fare cannot exceed ₹1,000'),
  maxDetourMeters: z.union([
    z.literal(''),
    z.number().int().min(0).max(50_000),
  ]),
  maxPickupRadiusMeters: z.union([
    z.literal(''),
    z.number().int().min(100, 'Minimum pickup radius is 100m').max(10_000, 'Maximum pickup radius is 10,000m'),
  ]),
  maxDropRadiusMeters: z.union([
    z.literal(''),
    z.number().int().min(100, 'Minimum drop radius is 100m').max(10_000, 'Maximum drop radius is 10,000m'),
  ]),
  bike: vehicleBandSchema,
  car: vehicleBandSchema,
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(500),
});

export type CityConfigFormValues = z.infer<typeof cityConfigFormSchema>;

export const geoJsonBoundarySchema = z.object({
  type: z.enum(['Polygon', 'MultiPolygon']),
  coordinates: z.array(z.unknown()).min(1, 'Coordinates cannot be empty'),
});

export function parseGeoJsonBoundary(raw: string):
  | { ok: true; boundary: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown[] } }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  // Unwrap Feature or single-feature FeatureCollection if uploaded directly.
  if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (obj.type === 'Feature' && obj.geometry) {
      parsed = obj.geometry;
    } else if (
      obj.type === 'FeatureCollection' &&
      Array.isArray(obj.features) &&
      obj.features.length > 0
    ) {
      const first = obj.features[0] as Record<string, unknown> | undefined;
      if (first?.geometry) {
        parsed = first.geometry;
      }
    }
  }

  const check = geoJsonBoundarySchema.safeParse(parsed);
  if (!check.success) {
    return {
      ok: false,
      error: 'Boundary must be a GeoJSON Polygon or MultiPolygon object.',
    };
  }
  return { ok: true, boundary: check.data };
}
