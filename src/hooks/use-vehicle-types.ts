'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createVehicleType,
  fetchVehicleTypes,
  updateVehicleType,
  type CreateVehicleTypePayload,
  type UpdateVehicleTypePayload,
  type VehicleTypeCode,
} from '@/lib/api/vehicle-types';

export const VEHICLE_TYPES_QUERY_KEY = ['admin', 'vehicle-types'] as const;

export function useVehicleTypesList() {
  return useQuery({
    queryKey: VEHICLE_TYPES_QUERY_KEY,
    queryFn: ({ signal }) => fetchVehicleTypes(signal),
  });
}

export function useCreateVehicleType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateVehicleTypePayload) => createVehicleType(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: VEHICLE_TYPES_QUERY_KEY });
    },
  });
}

export function useUpdateVehicleType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      code,
      payload,
    }: {
      code: VehicleTypeCode;
      payload: UpdateVehicleTypePayload;
    }) => updateVehicleType(code, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: VEHICLE_TYPES_QUERY_KEY });
    },
  });
}
