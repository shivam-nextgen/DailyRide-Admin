'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { ApiClientError } from '@/lib/api-types';
import type { RejectReasonFormValues } from '@/lib/validators';
import { useVehicleTypesList } from '@/hooks/use-vehicle-types';
import type { ReviewDocumentItem } from '@/features/drivers/types';
import type { VehicleDetailResponse } from '@/features/vehicles/types';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ReasonModal } from '@/components/shared/reason-modal';
import { SuspendReasonModal } from '@/components/shared/suspend-reason-modal';
import { DocumentPreviewCard } from '@/components/shared/document-preview-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/inputs';
import { BikeLoader } from '@/components/shared/bike-loader';

export default function VehicleDetailPage() {
  const params = useParams<{ vehicleId: string }>();
  const vehicleId = params.vehicleId;
  const queryClient = useQueryClient();

  const [confirmApproveVehicle, setConfirmApproveVehicle] = useState(false);
  const [approvedSeats, setApprovedSeats] = useState('1');
  const [rejectVehicleOpen, setRejectVehicleOpen] = useState(false);
  const [suspendVehicleOpen, setSuspendVehicleOpen] = useState(false);
  const [reactivateVehicleOpen, setReactivateVehicleOpen] = useState(false);
  const [approveDocTarget, setApproveDocTarget] = useState<ReviewDocumentItem | null>(null);
  const [rejectDocTarget, setRejectDocTarget] = useState<ReviewDocumentItem | null>(null);

  const detailQuery = useQuery({
    queryKey: ['vehicle-detail', vehicleId],
    queryFn: () => adminApi<VehicleDetailResponse>(`vehicles/${vehicleId}`),
    enabled: Boolean(vehicleId),
  });

  const vehicleTypesQuery = useVehicleTypesList();

  const detail = detailQuery.data;
  const typeConfig = useMemo(
    () =>
      (vehicleTypesQuery.data ?? []).find(
        (t) => t.code === detail?.vehicle.vehicleTypeCode,
      ) ?? null,
    [vehicleTypesQuery.data, detail?.vehicle.vehicleTypeCode],
  );

  const getRequirementBadge = (docCode: string): 'mandatory' | 'optional' | undefined => {
    if (typeConfig) {
      if (typeConfig.requiredDocCodes.includes(docCode)) return 'mandatory';
      if (typeConfig.optionalDocCodes.includes(docCode)) return 'optional';
    }
    if (docCode === 'VEHICLE_RC' || docCode === 'VEHICLE_PHOTO') return 'mandatory';
    if (docCode === 'VEHICLE_INSURANCE' || docCode === 'VEHICLE_PUC') return 'optional';
    return undefined;
  };

  const maxSeats = detail
    ? detail.vehicle.vehicleTypeCode === 'BIKE'
      ? 1
      : Math.max(1, detail.vehicle.maxPassengerSeats || 6)
    : 1;

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
      queryClient.invalidateQueries({ queryKey: ['vehicle-detail', vehicleId] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'vehicles'] }),
    ]);
  };

  const approveVehicleMutation = useMutation({
    mutationFn: (passenger_seats: number) =>
      adminApi(`vehicles/${vehicleId}/approve`, {
        method: 'POST',
        body: { passenger_seats },
      }),
    onSuccess: async () => {
      toast.success('Vehicle approved.');
      setConfirmApproveVehicle(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectVehicleMutation = useMutation({
    mutationFn: (body: RejectReasonFormValues) =>
      adminApi(`vehicles/${vehicleId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Vehicle rejected.');
      setRejectVehicleOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const suspendVehicleMutation = useMutation({
    mutationFn: (reason: string) =>
      adminApi(`vehicles/${vehicleId}/suspend`, { method: 'POST', body: { reason } }),
    onSuccess: async () => {
      toast.success('Vehicle suspended.');
      setSuspendVehicleOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const reactivateVehicleMutation = useMutation({
    mutationFn: () => adminApi(`vehicles/${vehicleId}/reactivate`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Vehicle reactivated.');
      setReactivateVehicleOpen(false);
      await invalidate();
    },
    onError: (err) => {
      setReactivateVehicleOpen(false);
      if (err instanceof ApiClientError && err.status === 409) {
        toast.error(err.message || 'Cannot reactivate while this vehicle type is disabled.');
      } else {
        toast.error(err.message);
      }
    },
  });

  const approveDocMutation = useMutation({
    mutationFn: (docId: string) =>
      adminApi(`vehicle-documents/${docId}/approve`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Vehicle document approved.');
      setApproveDocTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectDocMutation = useMutation({
    mutationFn: ({ docId, body }: { docId: string; body: RejectReasonFormValues }) =>
      adminApi(`vehicle-documents/${docId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Vehicle document rejected.');
      setRejectDocTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const openApproveModal = () => {
    if (!detail) return;
    const isBike = detail.vehicle.vehicleTypeCode === 'BIKE';
    setApprovedSeats(
      String(isBike ? 1 : Math.min(maxSeats, Math.max(1, detail.vehicle.declaredPassengerSeats))),
    );
    setConfirmApproveVehicle(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/vehicles">
            <ArrowLeft className="h-4 w-4" />
            Back to Vehicles
          </Link>
        </Button>
      </div>

      <PageHeader
        title={
          detail
            ? `${detail.vehicle.make} ${detail.vehicle.model} (${detail.vehicle.plateNumber})`
            : 'Vehicle Review'
        }
        description="Verify plate match, mandatory/optional documents, seat capacity, and lifecycle status."
        actions={
          <>
            {detail ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/audit-logs?entity=vehicle&entity_id=${detail.vehicle.id}`}>
                  <History className="h-3.5 w-3.5" />
                  View Audit History
                </Link>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => void detailQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      {detailQuery.isLoading ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md">
            <BikeLoader slogan="Loading vehicle details…" />
          </div>
        </Card>
      ) : detailQuery.error ? (
        <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : detail ? (
        <>
          <Card>
            <CardContent className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Plate Number</p>
                <p className="font-mono text-base font-bold">{detail.vehicle.plateNumber}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Type / Year / Color</p>
                <p className="text-sm font-medium">
                  {detail.vehicle.vehicleTypeCode} · {detail.vehicle.year} · {detail.vehicle.color}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <StatusBadge status={detail.vehicle.status} className="mt-1" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Seats (Declared / Max)</p>
                <p className="text-sm font-medium">
                  {detail.vehicle.declaredPassengerSeats} declared · max {maxSeats}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Approved Capacity</p>
                <p className="text-sm font-medium">
                  {detail.vehicle.passengerSeatCapacity ?? 'Not approved yet'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">AC Available</p>
                <p className="text-sm">{detail.vehicle.acAvailable ? 'Yes' : 'No'}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">Owner</p>
                <p className="text-sm font-medium">
                  <Link
                    href={`/drivers/${detail.driver.id}`}
                    className="hover:underline"
                  >
                    {detail.driver.name ?? 'Unnamed Driver'}
                  </Link>{' '}
                  · <span className="text-muted-foreground">{detail.driver.mobile}</span>
                </p>
              </div>
            </CardContent>

            {detail.vehicle.rejectionReason ? (
              <div className="mx-5 mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                <p className="font-semibold">
                  Reason ({detail.vehicle.rejectionReasonCode ?? 'N/A'})
                </p>
                <p className="mt-0.5">{detail.vehicle.rejectionReason}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5">
              {detail.vehicle.status === 'pending' ? (
                <>
                  <Button variant="destructive" size="sm" onClick={() => setRejectVehicleOpen(true)}>
                    <XCircle className="h-4 w-4" />
                    Reject Vehicle
                  </Button>
                  <Button variant="success" size="sm" onClick={openApproveModal}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Vehicle
                  </Button>
                </>
              ) : null}

              {detail.vehicle.status === 'approved' ? (
                <Button variant="destructive" size="sm" onClick={() => setSuspendVehicleOpen(true)}>
                  <Ban className="h-4 w-4" />
                  Suspend Vehicle
                </Button>
              ) : null}

              {detail.vehicle.status === 'suspended' ? (
                <Button variant="success" size="sm" onClick={() => setReactivateVehicleOpen(true)}>
                  <RotateCcw className="h-4 w-4" />
                  Reactivate Vehicle
                </Button>
              ) : null}
            </div>
          </Card>

          <div className="space-y-4">
            <h3 className="text-base font-semibold">
              Vehicle Documents ({detail.documents.length})
            </h3>
            {detail.documents.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No documents uploaded yet.
                </CardContent>
              </Card>
            ) : (
              detail.documents.map((doc) => (
                <DocumentPreviewCard
                  key={doc.id}
                  doc={doc}
                  requirementBadge={getRequirementBadge(doc.documentTypeCode)}
                  submittedPlateNumber={detail.vehicle.plateNumber}
                  onApprove={(d) => setApproveDocTarget(d)}
                  onReject={(d) => setRejectDocTarget(d)}
                />
              ))
            )}
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmApproveVehicle}
        onOpenChange={setConfirmApproveVehicle}
        title="Approve Vehicle & Seats"
        description={`Confirm the verified passenger seat count on the RC (max ${maxSeats} for ${detail?.vehicle.vehicleTypeCode ?? 'vehicle'}).`}
        confirmLabel="Approve Vehicle"
        variant="success"
        loading={approveVehicleMutation.isPending}
        onConfirm={() => {
          const isBike = detail?.vehicle.vehicleTypeCode === 'BIKE';
          const seatsToSend = isBike
            ? 1
            : approvedSeats.trim() === ''
              ? Number.NaN
              : Number(approvedSeats);
          if (!Number.isInteger(seatsToSend) || seatsToSend < 1 || seatsToSend > maxSeats) {
            toast.error(`Passenger seats must be between 1 and ${maxSeats}.`);
            return;
          }
          approveVehicleMutation.mutate(seatsToSend);
        }}
      >
        <div className="space-y-2 py-2">
          <Label htmlFor="approved_seats" className="flex items-center gap-1.5">
            Verified Passenger Seats
            {detail?.vehicle.vehicleTypeCode === 'BIKE' ? (
              <Lock className="h-3 w-3 text-muted-foreground" />
            ) : null}
          </Label>
          <Input
            id="approved_seats"
            type="number"
            min={1}
            max={maxSeats}
            disabled={detail?.vehicle.vehicleTypeCode === 'BIKE'}
            value={detail?.vehicle.vehicleTypeCode === 'BIKE' ? '1' : approvedSeats}
            onChange={(e) => setApprovedSeats(e.target.value)}
          />
          {detail?.vehicle.vehicleTypeCode === 'BIKE' ? (
            <p className="text-xs text-muted-foreground">
              BIKE vehicles are locked to 1 passenger seat.
            </p>
          ) : null}
        </div>
      </ConfirmDialog>

      <ReasonModal
        open={rejectVehicleOpen}
        onOpenChange={setRejectVehicleOpen}
        title="Reject Vehicle"
        description="Select a rejection reason code and optional note."
        confirmLabel="Reject Vehicle"
        loading={rejectVehicleMutation.isPending}
        onSubmit={(body) => rejectVehicleMutation.mutate(body)}
      />

      <SuspendReasonModal
        open={suspendVehicleOpen}
        onOpenChange={setSuspendVehicleOpen}
        title="Suspend Vehicle"
        description="Suspending this vehicle prevents it from being used on new rides."
        confirmLabel="Suspend Vehicle"
        loading={suspendVehicleMutation.isPending}
        onConfirm={(reason) => suspendVehicleMutation.mutate(reason)}
      />

      <ConfirmDialog
        open={reactivateVehicleOpen}
        onOpenChange={setReactivateVehicleOpen}
        title="Reactivate Vehicle"
        description="Restore this suspended vehicle to approved status? Reactivation fails with 409 if this vehicle type is currently disabled."
        confirmLabel="Reactivate Vehicle"
        variant="success"
        loading={reactivateVehicleMutation.isPending}
        onConfirm={() => reactivateVehicleMutation.mutate()}
      />

      <ConfirmDialog
        open={Boolean(approveDocTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveDocTarget(null);
        }}
        title="Approve Vehicle Document"
        description={`Approve "${approveDocTarget?.documentTypeName ?? 'document'}"?`}
        confirmLabel="Approve"
        variant="success"
        loading={approveDocMutation.isPending}
        onConfirm={() => {
          if (approveDocTarget) approveDocMutation.mutate(approveDocTarget.id);
        }}
      />

      <ReasonModal
        open={Boolean(rejectDocTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectDocTarget(null);
        }}
        title={`Reject ${rejectDocTarget?.documentTypeName ?? 'Document'}`}
        description="Provide a reason code and optional note for the driver."
        confirmLabel="Reject Document"
        loading={rejectDocMutation.isPending}
        onSubmit={(body) => {
          if (rejectDocTarget) rejectDocMutation.mutate({ docId: rejectDocTarget.id, body });
        }}
      />
    </div>
  );
}
