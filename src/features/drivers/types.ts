import type { KycStatus, ReviewReasonCode } from '@/lib/api-types';

export type OcrStatus =
  | 'not_started'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'mismatch';

export interface OcrExtractedFields {
  documentNumber?: string;
  maskedIdNumber?: string;
  holderName?: string;
  ownerName?: string;
  dob?: string;
  issueDate?: string;
  expiryDate?: string;
  validUntilDate?: string;
  vehicleClass?: string;
  plateNumber?: string;
  vehicleType?: string;
  manufacturer?: string;
  model?: string;
  registrationDate?: string;
  fuelType?: string;
  policyNumber?: string;
  insurerName?: string;
  certificateNumber?: string;
}

export interface DriverListItem {
  userId: string;
  name: string | null;
  mobile: string | null;
  kycStatus: KycStatus;
  rejectionReason: string | null;
  rejectionReasonCode: ReviewReasonCode | null;
  registeredAt: string;
  updatedAt: string;
}

export interface ReviewDocumentItem {
  id: string;
  documentTypeId: string;
  documentTypeCode: string;
  documentTypeName: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  rejectionReason: string | null;
  rejectionReasonCode: ReviewReasonCode | null;
  expiryDate: string | null;
  documentNumber: string | null;
  frontUrl: string;
  backUrl: string | null;
  urlExpiresInSeconds: number;
  scan: { status: 'clean' | 'skipped'; scanner: string };
  ocrStatus?: OcrStatus;
  ocrProvider?: string | null;
  ocrConfidence?: number | null;
  ocrExtracted?: OcrExtractedFields | null;
  ocrMismatchFlags?: string[];
  driverCorrections?: Record<string, string> | null;
  uploadedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface UserForAdmin {
  id: string;
  name: string | null;
  mobile: string;
  dob: string | null;
  language: 'en' | 'hi' | 'gu';
  status: 'active' | 'blocked' | 'deleted';
  profilePhotoUrl?: string | null;
}

export interface DriverDetailResponse {
  profile: {
    id: string;
    userId: string;
    kycStatus: KycStatus;
    rejectionReason: string | null;
    rejectionReasonCode: ReviewReasonCode | null;
    approvedAt: string | null;
    totalRides: number;
    totalEarningsPaise: number;
    cancellationStrikeCount: number;
    createdAt: string;
  };
  user: UserForAdmin;
  documents: ReviewDocumentItem[];
}
