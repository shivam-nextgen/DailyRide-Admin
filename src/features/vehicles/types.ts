import type { ReviewReasonCode, VehicleStatus } from '@/lib/api-types';
import type { ReviewDocumentItem, UserForAdmin } from '@/features/drivers/types';

export interface VehicleListItem {
  id: string;
  driverId: string;
  driverName: string | null;
  driverMobile: string | null;
  vehicleTypeCode: 'BIKE' | 'CAR';
  make: string;
  model: string;
  color: string;
  year: number;
  plateNumber: string;
  declaredPassengerSeats: number;
  passengerSeatCapacity: number | null;
  acAvailable: boolean;
  status: VehicleStatus;
  rejectionReason: string | null;
  rejectionReasonCode: ReviewReasonCode | null;
  approvedAt: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface VehicleDetailResponse {
  vehicle: Omit<VehicleListItem, 'driverName' | 'driverMobile'> & {
    maxPassengerSeats: number;
    typeIsActive: boolean;
  };
  driver: UserForAdmin;
  documents: ReviewDocumentItem[];
}
