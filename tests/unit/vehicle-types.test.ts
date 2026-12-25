import { describe, expect, it } from 'vitest';
import {
  buildVehicleTypeSchema,
  createVehicleTypeSchema,
  type AdminVehicleType,
} from '@/lib/api/vehicle-types';

const bikeType: AdminVehicleType = {
  id: 'vt-bike',
  code: 'BIKE',
  name: 'Bike',
  defaultPassengerSeats: 1,
  maxPassengerSeats: 1,
  requiredDocCodes: ['VEHICLE_RC', 'VEHICLE_PHOTO'],
  optionalDocCodes: ['VEHICLE_INSURANCE', 'VEHICLE_PUC'],
  isActive: false,
  requiresLegalApproval: false,
  legalApprovalReference: null,
  sortOrder: 2,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const carType: AdminVehicleType = {
  ...bikeType,
  id: 'vt-car',
  code: 'CAR',
  name: 'Car',
  maxPassengerSeats: 6,
  isActive: true,
  sortOrder: 1,
};

describe('buildVehicleTypeSchema', () => {
  it('enforces BIKE seat lock to 1', () => {
    const schema = buildVehicleTypeSchema(bikeType);

    expect(
      schema.safeParse({
        name: 'Bike',
        default_passenger_seats: 1,
        max_passenger_seats: 2,
        required_doc_codes: ['VEHICLE_RC'],
        optional_doc_codes: ['VEHICLE_PUC'],
        is_active: false,
        sort_order: 2,
        reason: 'Seat update',
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: 'Bike',
        default_passenger_seats: 1,
        max_passenger_seats: 1,
        required_doc_codes: ['VEHICLE_RC'],
        optional_doc_codes: ['VEHICLE_PUC'],
        is_active: true,
        sort_order: 2,
        reason: 'Enable bike',
      }).success,
    ).toBe(true);
  });

  it('prevents overlapping required and optional doc codes and default > max', () => {
    const schema = buildVehicleTypeSchema(carType);

    expect(
      schema.safeParse({
        name: 'Car',
        default_passenger_seats: 5,
        max_passenger_seats: 4,
        required_doc_codes: ['VEHICLE_RC'],
        optional_doc_codes: ['VEHICLE_PUC'],
        is_active: true,
        sort_order: 1,
        reason: 'Invalid seats',
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        name: 'Car',
        default_passenger_seats: 1,
        max_passenger_seats: 6,
        required_doc_codes: ['VEHICLE_RC'],
        optional_doc_codes: ['VEHICLE_RC'],
        is_active: true,
        sort_order: 1,
        reason: 'Overlap docs',
      }).success,
    ).toBe(false);
  });

  it('requires a non-empty audit reason', () => {
    const schema = buildVehicleTypeSchema(carType);
    expect(
      schema.safeParse({
        name: 'Car',
        default_passenger_seats: 1,
        max_passenger_seats: 6,
        required_doc_codes: ['VEHICLE_RC'],
        optional_doc_codes: [],
        is_active: true,
        sort_order: 1,
        reason: '   ',
      }).success,
    ).toBe(false);
  });
});

describe('createVehicleTypeSchema', () => {
  const valid = {
    code: 'auto',
    name: 'Auto Rickshaw',
    default_passenger_seats: 1,
    max_passenger_seats: 3,
    required_doc_codes: ['VEHICLE_RC', 'VEHICLE_PHOTO'],
    optional_doc_codes: ['VEHICLE_INSURANCE'],
    is_active: false,
    sort_order: 3,
    reason: 'Adding auto rickshaw category',
  };

  it('auto-uppercases and accepts a valid new vehicle type', () => {
    const parsed = createVehicleTypeSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe('AUTO');
    }
  });

  it('rejects invalid code format', () => {
    expect(createVehicleTypeSchema.safeParse({ ...valid, code: '1AUTO' }).success).toBe(false);
    expect(createVehicleTypeSchema.safeParse({ ...valid, code: 'EV-CAR' }).success).toBe(false);
    expect(createVehicleTypeSchema.safeParse({ ...valid, code: 'A' }).success).toBe(false);
  });

  it('locks BIKE seats to 1 even in create schema', () => {
    expect(
      createVehicleTypeSchema.safeParse({
        ...valid,
        code: 'BIKE',
        max_passenger_seats: 2,
      }).success,
    ).toBe(false);
  });
});
