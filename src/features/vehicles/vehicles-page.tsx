'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, XCircle, ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { VEHICLE_STATUSES, type VehicleStatus } from '@/lib/api-types';
import type { RejectReasonFormValues } from '@/lib/validators';
import type { ReviewDocumentItem } from '@/features/drivers/types';
import type { VehicleDetailResponse, VehicleListItem } from './types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ReasonModal } from '@/components/shared/reason-modal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/inputs';
import { Skeleton } from '@/components/ui/table';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from '@/components/ui/dialog';

export function VehiclesPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const statusParam = (searchParams.get('status') as VehicleStatus | null) ?? 'pending';
  const status: VehicleStatus = VEHICLE_STATUSES.includes(statusParam) ? statusParam : 'pending';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [confirmApproveVehicle, setConfirmApproveVehicle] = useState(false);
  const [approvedSeats, setApprovedSeats] = useState<number>(1);
  const [rejectVehicleOpen, setRejectVehicleOpen] = useState(false);
  const [approveDocTarget, setApproveDocTarget] = useState<ReviewDocumentItem | null>(null);
  const [rejectDocTarget, setRejectDocTarget] = useState<ReviewDocumentItem | null>(null);

  const updateUrl = (next: { status?: VehicleStatus; page?: number }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.status) params.set('status', next.status);
    params.set('page', String(next.page ?? 1));
    router.replace(`/vehicles?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['vehicles', status, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('vehicles', { query: { status, page, limit: 20 } });
      return normalizePaginatedResponse<VehicleListItem>(raw);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['vehicle-detail', selectedVehicleId],
    queryFn: () => adminApi<VehicleDetailResponse>(`vehicles/${selectedVehicleId}`),
    enabled: Boolean(selectedVehicleId),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
      queryClient.invalidateQueries({ queryKey: ['vehicle-detail', selectedVehicleId] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'vehicles'] }),
    ]);
  };

  const approveVehicleMutation = useMutation({
    mutationFn: ({ vehicleId, passenger_seats }: { vehicleId: string; passenger_seats: number }) =>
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
    mutationFn: ({ vehicleId, body }: { vehicleId: string; body: RejectReasonFormValues }) =>
      adminApi(`vehicles/${vehicleId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Vehicle rejected.');
      setRejectVehicleOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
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

  const columns = useMemo<ColumnDef<VehicleListItem, unknown>[]>(
    () => [
      {
        header: 'Vehicle',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">
              {row.original.make} {row.original.model} ({row.original.year})
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.plateNumber} · {row.original.vehicleTypeCode}
            </p>
          </div>
        ),
      },
      {
        header: 'Driver',
        cell: ({ row }) => (
          <div>
            <p className="text-sm">{row.original.driverName ?? '—'}</p>
            <p className="text-xs text-muted-foreground">{row.original.driverMobile ?? '—'}</p>
          </div>
        ),
      },
      {
        header: 'Seats',
        cell: ({ row }) => (
          <span className="text-sm">
            {row.original.passengerSeatCapacity ?? row.original.declaredPassengerSeats}
          </span>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: 'Submitted',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.createdAt)}
          </span>
        ),
      },
      {
        header: '',
        id: 'actions',
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedVehicleId(row.original.id);
            }}
          >
            Review
          </Button>
        ),
      },
    ],
    [],
  );

  const detail = detailQuery.data;
  const maxSeats = detail
    ? detail.vehicle.vehicleTypeCode === 'BIKE'
      ? 1
      : Math.max(1, detail.vehicle.maxPassengerSeats || 6)
    : 1;

  const openApproveModal = () => {
    if (!detail) return;
    const initial = Math.min(maxSeats, Math.max(1, detail.vehicle.declaredPassengerSeats));
    setApprovedSeats(initial);
    setConfirmApproveVehicle(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle Onboarding Queue"
        description="Verify RC, insurance, and passenger seat capacity (BIKE is capped at 1 seat)."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {VEHICLE_STATUSES.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={status === s ? 'default' : 'outline'}
            onClick={() => updateUrl({ status: s, page: 1 })}
          >
            {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </Button>
        ))}
      </div>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle={`No ${status} vehicles`}
          emptyDescription="Vehicles matching this status will appear here."
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ status, page: nextPage })}
          onRowClick={(item) => setSelectedVehicleId(item.id)}
        />
      )}

      <Dialog
        open={Boolean(selectedVehicleId)}
        onOpenChange={(open) => {
          if (!open) setSelectedVehicleId(null);
        }}
      >
        <SheetContent>
          <div className="border-b px-6 py-4 pr-12">
            <DialogHeader>
              <DialogTitle>Vehicle Review</DialogTitle>
              <DialogDescription>
                Check vehicle details and documents before approving seat capacity.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : detailQuery.error ? (
              <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
            ) : detail ? (
              <>
                <Card>
                  <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Make / Model</p>
                      <p className="font-medium">
                        {detail.vehicle.make} {detail.vehicle.model} ({detail.vehicle.year})
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Plate Number</p>
                      <p className="font-mono font-semibold">{detail.vehicle.plateNumber}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Type / Color</p>
                      <p className="text-sm">
                        {detail.vehicle.vehicleTypeCode} · {detail.vehicle.color}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Status</p>
                      <StatusBadge status={detail.vehicle.status} className="mt-1" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Declared / Max Seats</p>
                      <p className="text-sm font-medium">
                        {detail.vehicle.declaredPassengerSeats} declared · max {maxSeats}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">AC Available</p>
                      <p className="text-sm">{detail.vehicle.acAvailable ? 'Yes' : 'No'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Owner</p>
                      <p className="text-sm font-medium">{detail.driver.name ?? '—'}</p>
                      <p className="text-xs text-muted-foreground">{detail.driver.mobile}</p>
                    </div>
                    {detail.vehicle.rejectionReason ? (
                      <div className="sm:col-span-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                        <p className="font-semibold">
                          Rejection Reason ({detail.vehicle.rejectionReasonCode ?? 'N/A'})
                        </p>
                        <p className="mt-0.5">{detail.vehicle.rejectionReason}</p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">
                    Vehicle Documents ({detail.documents.length})
                  </h4>
                  {detail.documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
                  ) : (
                    detail.documents.map((doc) => (
                      <Card key={doc.id}>
                        <CardContent className="space-y-3 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="flex items-center gap-1.5 text-sm font-semibold">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                {doc.documentTypeName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {doc.documentTypeCode} · {formatIst(doc.uploadedAt)}
                              </p>
                            </div>
                            <StatusBadge status={doc.status} />
                          </div>

                          <div className="grid gap-2 text-xs sm:grid-cols-3">
                            <div>
                              <span className="text-muted-foreground">Number: </span>
                              <span className="font-mono">{doc.documentNumber ?? '—'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Expiry: </span>
                              <span>{doc.expiryDate ?? '—'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Scan: </span>
                              <StatusBadge status={doc.scan.status} />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                            <div className="flex flex-wrap gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <a href={doc.frontUrl} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Front Image
                                </a>
                              </Button>
                              {doc.backUrl ? (
                                <Button variant="outline" size="sm" asChild>
                                  <a href={doc.backUrl} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Back Image
                                  </a>
                                </Button>
                              ) : null}
                            </div>

                            {doc.status === 'pending' ? (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => setApproveDocTarget(doc)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setRejectDocTarget(doc)}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </>
            ) : null}
          </div>

          {detail ? (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card px-6 py-4">
              {detail.vehicle.status === 'pending' ? (
                <>
                  <Button variant="destructive" onClick={() => setRejectVehicleOpen(true)}>
                    <XCircle className="h-4 w-4" />
                    Reject Vehicle
                  </Button>
                  <Button variant="success" onClick={openApproveModal}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Vehicle
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Vehicle status is <strong className="text-foreground">{detail.vehicle.status}</strong>.
                </p>
              )}
            </div>
          ) : null}
        </SheetContent>
      </Dialog>

      <ConfirmDialog
        open={confirmApproveVehicle}
        onOpenChange={setConfirmApproveVehicle}
        title="Approve Vehicle & Seats"
        description={`Confirm the verified passenger seat count on the RC (max ${maxSeats} for ${detail?.vehicle.vehicleTypeCode ?? 'vehicle'}).`}
        confirmLabel="Approve Vehicle"
        variant="success"
        loading={approveVehicleMutation.isPending}
        onConfirm={() => {
          if (!selectedVehicleId) return;
          if (!Number.isInteger(approvedSeats) || approvedSeats < 1 || approvedSeats > maxSeats) {
            toast.error(`Passenger seats must be between 1 and ${maxSeats}.`);
            return;
          }
          approveVehicleMutation.mutate({
            vehicleId: selectedVehicleId,
            passenger_seats: approvedSeats,
          });
        }}
      >
        <div className="space-y-2 py-2">
          <Label htmlFor="approved_seats">Verified Passenger Seats</Label>
          <Input
            id="approved_seats"
            type="number"
            min={1}
            max={maxSeats}
            value={approvedSeats}
            onChange={(e) => setApprovedSeats(Number(e.target.value))}
          />
          {detail?.vehicle.vehicleTypeCode === 'BIKE' ? (
            <p className="text-xs text-muted-foreground">BIKE vehicles are capped at 1 passenger seat.</p>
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
        onSubmit={(body) => {
          if (selectedVehicleId) rejectVehicleMutation.mutate({ vehicleId: selectedVehicleId, body });
        }}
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
