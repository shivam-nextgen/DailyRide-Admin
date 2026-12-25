import { z } from 'zod';
import { adminApi } from '@/lib/api-client';

export type VehicleTypeCode = string;

export const VEHICLE_TYPE_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,23}$/;

export interface AdminVehicleType {
  id: string;
  code: VehicleTypeCode;
  name: string;
  defaultPassengerSeats: number;
  maxPassengerSeats: number;
  requiredDocCodes: string[];
  optionalDocCodes: string[];
  isActive: boolean;
  requiresLegalApproval: boolean;
  legalApprovalReference: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVehicleTypePayload {
  code: string;
  name: string;
  default_passenger_seats: number;
  max_passenger_seats: number;
  required_doc_codes: string[];
  optional_doc_codes: string[];
  is_active: boolean;
  sort_order: number;
  reason: string;
}

export interface UpdateVehicleTypePayload {
  name?: string;
  default_passenger_seats?: number;
  max_passenger_seats?: number;
  required_doc_codes?: string[];
  optional_doc_codes?: string[];
  is_active?: boolean;
  sort_order?: number;
  reason: string;
}

const commonVehicleTypeFields = {
  name: z.string().trim().min(1, 'Name is required.').max(50, 'Max 50 characters.'),
  default_passenger_seats: z
    .number({ invalid_type_error: 'Must be a number.' })
    .int('Must be a whole number.')
    .min(1, 'At least 1 seat.')
    .max(10, 'Max 10 seats.'),
  max_passenger_seats: z
    .number({ invalid_type_error: 'Must be a number.' })
    .int('Must be a whole number.')
    .min(1, 'At least 1 seat.')
    .max(10, 'Max 10 seats.'),
  required_doc_codes: z.array(z.string()),
  optional_doc_codes: z.array(z.string()),
  is_active: z.boolean(),
  sort_order: z
    .number({ invalid_type_error: 'Must be a number.' })
    .int('Must be a whole number.')
    .min(0, 'Min 0.')
    .max(1000, 'Max 1000.'),
  reason: z
    .string()
    .trim()
    .min(1, 'Audit reason is required.')
    .max(300, 'Reason must be at most 300 characters.'),
};

function validateVehicleTypeInvariants(
  params: {
    code: string;
    default_passenger_seats: number;
    max_passenger_seats: number;
    required_doc_codes: string[];
    optional_doc_codes: string[];
  },
  ctx: z.RefinementCtx,
) {
  if (params.code === 'BIKE') {
    if (params.default_passenger_seats !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['default_passenger_seats'],
        message: 'BIKE default passenger seats are locked to 1.',
      });
    }
    if (params.max_passenger_seats !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['max_passenger_seats'],
        message: 'BIKE max passenger seats are locked to 1.',
      });
    }
  }

  if (params.default_passenger_seats > params.max_passenger_seats) {
    ctx.addIssue({
      code: 'custom',
      path: ['default_passenger_seats'],
      message: 'Default seats cannot exceed max seats.',
    });
  }

  const requiredSet = new Set(params.required_doc_codes);
  const overlap = params.optional_doc_codes.find((code) => requiredSet.has(code));
  if (overlap) {
    ctx.addIssue({
      code: 'custom',
      path: ['optional_doc_codes'],
      message: `${overlap} cannot be in both required and optional documents.`,
    });
  }
}

export const createVehicleTypeSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(
        z
          .string()
          .regex(
            VEHICLE_TYPE_CODE_REGEX,
            'Use 2–24 uppercase letters, digits, or underscores, starting with a letter.',
          ),
      ),
    ...commonVehicleTypeFields,
  })
  .superRefine((data, ctx) => {
    validateVehicleTypeInvariants(
      {
        code: data.code,
        default_passenger_seats: data.default_passenger_seats,
        max_passenger_seats: data.max_passenger_seats,
        required_doc_codes: data.required_doc_codes,
        optional_doc_codes: data.optional_doc_codes,
      },
      ctx,
    );
  });

export function buildVehicleTypeSchema(vehicleType: AdminVehicleType) {
  return z.object(commonVehicleTypeFields).superRefine((data, ctx) => {
    validateVehicleTypeInvariants(
      {
        code: vehicleType.code,
        default_passenger_seats: data.default_passenger_seats,
        max_passenger_seats: data.max_passenger_seats,
        required_doc_codes: data.required_doc_codes,
        optional_doc_codes: data.optional_doc_codes,
      },
      ctx,
    );
  });
}

export async function fetchVehicleTypes(signal?: AbortSignal): Promise<AdminVehicleType[]> {
  return adminApi<AdminVehicleType[]>('vehicle-types', { signal });
}

export async function createVehicleType(
  payload: CreateVehicleTypePayload,
): Promise<AdminVehicleType> {
  return adminApi<AdminVehicleType>('vehicle-types', {
    method: 'POST',
    body: payload,
  });
}

export async function updateVehicleType(
  code: VehicleTypeCode,
  payload: UpdateVehicleTypePayload,
): Promise<AdminVehicleType> {
  return adminApi<AdminVehicleType>(`vehicle-types/${code}`, {
    method: 'PUT',
    body: payload,
  });
}
