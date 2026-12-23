import type { KycStatus, ReviewReasonCode } from '@/lib/api-types';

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
