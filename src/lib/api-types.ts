export interface ApiErrorDetail {
  path?: string;
  message?: string;
  [key: string]: unknown;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  message: string;
  code: string;
  errors: ApiErrorDetail[];
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope;

export interface AdminIdentity {
  id: string;
  name: string;
  email: string;
}

export interface AdminSessionMeta {
  admin: AdminIdentity;
  mustChangePassword: boolean;
  expiresAt: number;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: ApiErrorDetail[];
  readonly requestId: string | null;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    errors?: ApiErrorDetail[];
    requestId?: string | null;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.errors = params.errors ?? [];
    this.requestId = params.requestId ?? null;
  }
}

export const REVIEW_REASON_CODES = [
  'DOCUMENT_UNREADABLE',
  'DOCUMENT_EXPIRED',
  'DOCUMENT_MISMATCH',
  'DOCUMENT_INVALID',
  'DOCUMENT_MISSING',
  'OTHER',
] as const;
export type ReviewReasonCode = (typeof REVIEW_REASON_CODES)[number];

export const REVIEW_REASON_LABELS: Record<ReviewReasonCode, string> = {
  DOCUMENT_UNREADABLE: 'Document Unreadable',
  DOCUMENT_EXPIRED: 'Document Expired',
  DOCUMENT_MISMATCH: 'Details Mismatch',
  DOCUMENT_INVALID: 'Document Invalid',
  DOCUMENT_MISSING: 'Document Missing',
  OTHER: 'Other (Note Required)',
};

export const KYC_STATUSES = [
  'incomplete',
  'pending',
  'approved',
  'rejected',
  'suspended',
] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

export const VEHICLE_STATUSES = [
  'incomplete',
  'pending',
  'approved',
  'rejected',
  'suspended',
] as const;
export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const RIDE_STATUSES = [
  'scheduled',
  'paused',
  'full',
  'started',
  'completed',
  'cancelled',
  'expired',
] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

export const BOOKING_STATUSES = [
  'pending',
  'awaiting_driver',
  'confirmed',
  'rejected',
  'expired',
  'picked_up',
  'completed',
  'cancelled_by_passenger',
  'cancelled_by_driver',
  'no_show',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const SUPPORT_STATUSES = [
  'open',
  'assigned',
  'in_progress',
  'waiting_user',
  'resolved',
  'closed',
] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export const ALLOWED_TICKET_TRANSITIONS: Record<SupportStatus, readonly SupportStatus[]> = {
  open: ['assigned', 'in_progress', 'closed'],
  assigned: ['in_progress', 'waiting_user', 'resolved', 'closed'],
  in_progress: ['waiting_user', 'resolved', 'closed'],
  waiting_user: ['in_progress', 'resolved', 'closed'],
  resolved: ['closed', 'open'],
  closed: [],
};

export const SOS_STATUSES = [
  'triggered',
  'acknowledged',
  'escalated',
  'resolved',
  'false_alarm',
] as const;
export type SosStatus = (typeof SOS_STATUSES)[number];

export const ACTIVATION_STATUSES = ['active', 'inactive'] as const;
export type ActivationStatus = (typeof ACTIVATION_STATUSES)[number];

export const SERVICE_AREA_STATUSES = ['draft', 'active', 'retired'] as const;
export type ServiceAreaStatus = (typeof SERVICE_AREA_STATUSES)[number];

export const LANGUAGES = ['en', 'hi', 'gu'] as const;
export type Language = (typeof LANGUAGES)[number];
