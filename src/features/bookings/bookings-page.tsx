'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { AlertOctagon, RefreshCw, Search } from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst, formatPaiseToInr } from '@/lib/format';
import { BOOKING_STATUSES, type BookingStatus } from '@/lib/api-types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { CopyableId } from '@/components/shared/copyable-id';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, NativeSelect } from '@/components/ui/inputs';
import { BikeLoader } from '@/components/shared/bike-loader';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from '@/components/ui/dialog';

interface FareSnapshot {
  farePaise: number;
  commissionPaise: number;
  taxPaise: number;
  driverEarningPaise: number;
  totalPassengerPayablePaise: number;
  cityConfigVersion: number;
  pricingVersion: number;
}

interface AdminBookingView {
  id: string;
  bookingCode: string;
  rideId: string;
  driverId: string;
  passengerId: string;
  seats: number;
  status: string;
  paymentStatus: string;
  fareSnapshot: FareSnapshot;
  finalFareSnapshot: FareSnapshot | null;
  aboveHoldPaise: number;
  cancellationFeePaise: number;
  refundPaise: number;
  createdAt: string;
  updatedAt: string;
}

export function BookingsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const status = searchParams.get('status') ?? '';
  const rideId = searchParams.get('ride_id') ?? '';
  const passengerId = searchParams.get('passenger_id') ?? '';
  const driverId = searchParams.get('driver_id') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [rideDraft, setRideDraft] = useState(rideId);
  const [passengerDraft, setPassengerDraft] = useState(passengerId);
  const [driverDraft, setDriverDraft] = useState(driverId);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const updateFilters = (next: {
    status?: string;
    ride_id?: string;
    passenger_id?: string;
    driver_id?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    const r = next.ride_id ?? rideId;
    const p = next.passenger_id ?? passengerId;
    const d = next.driver_id ?? driverId;
    if (s) params.set('status', s);
    if (r) params.set('ride_id', r);
    if (p) params.set('passenger_id', p);
    if (d) params.set('driver_id', d);
    params.set('page', String(next.page ?? 1));
    router.replace(`/bookings?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['bookings', status, rideId, passengerId, driverId, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('bookings', {
        query: {
          status: status || undefined,
          ride_id: rideId || undefined,
          passenger_id: passengerId || undefined,
          driver_id: driverId || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<AdminBookingView>(raw);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['booking-detail', selectedBookingId],
    queryFn: () => adminApi<AdminBookingView>(`bookings/${selectedBookingId}`),
    enabled: Boolean(selectedBookingId),
  });

  const columns = useMemo<ColumnDef<AdminBookingView, unknown>[]>(
    () => [
      {
        header: 'Booking',
        cell: ({ row }) => {
          const isException =
            row.original.paymentStatus === 'settlement_exception' ||
            row.original.aboveHoldPaise > 0;
          return (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-semibold">
                  {row.original.bookingCode}
                </span>
                {isException ? (
                  <Badge variant="danger">
                    <AlertOctagon className="h-3 w-3" />
                    Exception
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">{row.original.seats} seat(s)</p>
            </div>
          );
        },
      },
      {
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: 'Payment',
        cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
      },
      {
        header: 'Payable',
        cell: ({ row }) => {
          const snap = row.original.finalFareSnapshot ?? row.original.fareSnapshot;
          return (
            <div>
              <p className="font-medium">
                {formatPaiseToInr(snap.totalPassengerPayablePaise)}
              </p>
              {row.original.aboveHoldPaise > 0 ? (
                <p className="text-xs font-medium text-red-600">
                  +{formatPaiseToInr(row.original.aboveHoldPaise)} above hold
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        header: 'Ride',
        cell: ({ row }) => <CopyableId id={row.original.rideId} />,
      },
      {
        header: 'Created',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.createdAt)}
          </span>
        ),
      },
    ],
    [],
  );

  const booking = detailQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings Lookup"
        description="Inspect bookings, fare snapshots, and settlement exceptions (OTP hashes are redacted by the backend)."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="booking-status">Status</Label>
            <NativeSelect
              id="booking-status"
              value={status}
              onChange={(e) =>
                updateFilters({ status: e.target.value as BookingStatus | '', page: 1 })
              }
            >
              <option value="">All statuses</option>
              {BOOKING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="booking-ride">Ride ID</Label>
            <Input
              id="booking-ride"
              placeholder="24-char ObjectId"
              value={rideDraft}
              onChange={(e) => setRideDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="booking-passenger">Passenger ID</Label>
            <Input
              id="booking-passenger"
              placeholder="24-char ObjectId"
              value={passengerDraft}
              onChange={(e) => setPassengerDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="booking-driver">Driver ID</Label>
            <Input
              id="booking-driver"
              placeholder="24-char ObjectId"
              value={driverDraft}
              onChange={(e) => setDriverDraft(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() =>
                updateFilters({
                  ride_id: rideDraft.trim(),
                  passenger_id: passengerDraft.trim(),
                  driver_id: driverDraft.trim(),
                  page: 1,
                })
              }
            >
              <Search className="h-3.5 w-3.5" />
              Apply
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setRideDraft('');
                setPassengerDraft('');
                setDriverDraft('');
                router.replace('/bookings');
              }}
            >
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle="No bookings found"
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          onRowClick={(row) => setSelectedBookingId(row.id)}
        />
      )}

      <Dialog
        open={Boolean(selectedBookingId)}
        onOpenChange={(open) => {
          if (!open) setSelectedBookingId(null);
        }}
      >
        <SheetContent>
          <div className="border-b px-6 py-4 pr-12">
            <DialogHeader>
              <DialogTitle>Booking Details</DialogTitle>
              <DialogDescription>Sanitized booking and fare breakdown.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {detailQuery.isLoading ? (
              <div className="py-6">
                <BikeLoader slogan="Fetching booking details…" />
              </div>
            ) : detailQuery.error ? (
              <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
            ) : booking ? (
              <>
                {(booking.paymentStatus === 'settlement_exception' ||
                  booking.aboveHoldPaise > 0) && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">Settlement Exception Detected</p>
                      <p className="text-xs">
                        Above-hold amount: {formatPaiseToInr(booking.aboveHoldPaise)}. Review payment status manually.
                      </p>
                    </div>
                  </div>
                )}

                <Card>
                  <CardContent className="grid gap-4 p-4 sm:grid-cols-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Booking Code</p>
                      <p className="font-mono font-semibold">{booking.bookingCode}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Seats</p>
                      <p className="font-medium">{booking.seats}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Status</p>
                      <StatusBadge status={booking.status} className="mt-1" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Payment Status</p>
                      <StatusBadge status={booking.paymentStatus} className="mt-1" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Ride ID</p>
                      <CopyableId id={booking.rideId} truncate={false} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Passenger ID</p>
                      <CopyableId id={booking.passengerId} truncate={false} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Driver ID</p>
                      <CopyableId id={booking.driverId} truncate={false} />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Created At</p>
                      <p>{formatIst(booking.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Cancellation Fee</p>
                      <p>{formatPaiseToInr(booking.cancellationFeePaise)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Refunded</p>
                      <p>{formatPaiseToInr(booking.refundPaise)}</p>
                    </div>
                  </CardContent>
                </Card>

                {[
                  { label: 'Quoted Fare Snapshot', snap: booking.fareSnapshot },
                  ...(booking.finalFareSnapshot
                    ? [{ label: 'Final Fare Snapshot', snap: booking.finalFareSnapshot }]
                    : []),
                ].map(({ label, snap }) => (
                  <Card key={label}>
                    <CardContent className="space-y-2 p-4 text-sm">
                      <p className="font-semibold">{label}</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <span className="text-muted-foreground">Base Fare</span>
                        <span className="text-right font-medium">
                          {formatPaiseToInr(snap.farePaise)}
                        </span>
                        <span className="text-muted-foreground">Commission</span>
                        <span className="text-right font-medium">
                          {formatPaiseToInr(snap.commissionPaise)}
                        </span>
                        <span className="text-muted-foreground">Tax</span>
                        <span className="text-right font-medium">
                          {formatPaiseToInr(snap.taxPaise)}
                        </span>
                        <span className="text-muted-foreground">Driver Earning</span>
                        <span className="text-right font-medium">
                          {formatPaiseToInr(snap.driverEarningPaise)}
                        </span>
                        <span className="font-semibold">Total Payable</span>
                        <span className="text-right font-semibold">
                          {formatPaiseToInr(snap.totalPassengerPayablePaise)}
                        </span>
                        <span className="text-muted-foreground">Config / Pricing Version</span>
                        <span className="text-right font-mono">
                          v{snap.cityConfigVersion} / v{snap.pricingVersion}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </>
            ) : null}
          </div>
        </SheetContent>
      </Dialog>
    </div>
  );
}
