'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, Search } from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst, formatPaiseToInr } from '@/lib/format';
import { RIDE_STATUSES, type RideStatus } from '@/lib/api-types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { CopyableId } from '@/components/shared/copyable-id';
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

interface AdminRideView {
  id: string;
  driverId: string;
  vehicleId: string;
  cityId: string;
  cityCode: string;
  vehicleTypeCode: string;
  status: string;
  bookingMode: string;
  departureAt: string;
  totalPassengerSeats: number;
  pricePerSeatFullRoutePaise: number;
  createdAt: string;
  updatedAt: string;
}

export function RidesPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const status = searchParams.get('status') ?? '';
  const cityId = searchParams.get('city_id') ?? '';
  const driverId = searchParams.get('driver_id') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [cityDraft, setCityDraft] = useState(cityId);
  const [driverDraft, setDriverDraft] = useState(driverId);
  const [selectedRideId, setSelectedRideId] = useState<string | null>(null);

  const updateFilters = (next: {
    status?: string;
    city_id?: string;
    driver_id?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    const c = next.city_id ?? cityId;
    const d = next.driver_id ?? driverId;
    if (s) params.set('status', s);
    if (c) params.set('city_id', c);
    if (d) params.set('driver_id', d);
    params.set('page', String(next.page ?? 1));
    router.replace(`/rides?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['rides', status, cityId, driverId, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('rides', {
        query: {
          status: status || undefined,
          city_id: cityId || undefined,
          driver_id: driverId || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<AdminRideView>(raw);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['ride-detail', selectedRideId],
    queryFn: () => adminApi<AdminRideView>(`rides/${selectedRideId}`),
    enabled: Boolean(selectedRideId),
  });

  const columns = useMemo<ColumnDef<AdminRideView, unknown>[]>(
    () => [
      {
        header: 'Ride ID',
        cell: ({ row }) => <CopyableId id={row.original.id} />,
      },
      {
        header: 'City / Vehicle',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.cityCode}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.vehicleTypeCode} · {row.original.totalPassengerSeats} seats
            </p>
          </div>
        ),
      },
      {
        header: 'Mode',
        cell: ({ row }) => <StatusBadge status={row.original.bookingMode} />,
      },
      {
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: 'Full-Route Price',
        cell: ({ row }) => (
          <span className="font-medium">
            {formatPaiseToInr(row.original.pricePerSeatFullRoutePaise)}
          </span>
        ),
      },
      {
        header: 'Departure',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.departureAt)}
          </span>
        ),
      },
      {
        header: 'Driver',
        cell: ({ row }) => <CopyableId id={row.original.driverId} />,
      },
    ],
    [],
  );

  const ride = detailQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rides Lookup"
        description="Search published rides by status, city ID, or driver ID."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-4 sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="ride-status">Status</Label>
            <NativeSelect
              id="ride-status"
              value={status}
              onChange={(e) => updateFilters({ status: e.target.value as RideStatus | '', page: 1 })}
            >
              <option value="">All statuses</option>
              {RIDE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ride-city">City ID (optional)</Label>
            <Input
              id="ride-city"
              placeholder="24-char ObjectId"
              value={cityDraft}
              onChange={(e) => setCityDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ride-driver">Driver ID (optional)</Label>
            <Input
              id="ride-driver"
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
                  city_id: cityDraft.trim(),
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
                setCityDraft('');
                setDriverDraft('');
                router.replace('/rides');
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
          emptyTitle="No rides found"
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          onRowClick={(row) => setSelectedRideId(row.id)}
        />
      )}

      <Dialog
        open={Boolean(selectedRideId)}
        onOpenChange={(open) => {
          if (!open) setSelectedRideId(null);
        }}
      >
        <SheetContent>
          <div className="border-b px-6 py-4 pr-12">
            <DialogHeader>
              <DialogTitle>Ride Details</DialogTitle>
              <DialogDescription>Read-only operational ride record.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {detailQuery.isLoading ? (
              <div className="py-6">
                <BikeLoader slogan="Fetching ride details…" />
              </div>
            ) : detailQuery.error ? (
              <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
            ) : ride ? (
              <Card>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Ride ID</p>
                    <CopyableId id={ride.id} truncate={false} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <StatusBadge status={ride.status} className="mt-1" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">City Code</p>
                    <p className="font-medium">{ride.cityCode}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vehicle Type</p>
                    <p className="font-medium">{ride.vehicleTypeCode}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Booking Mode</p>
                    <StatusBadge status={ride.bookingMode} className="mt-1" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Passenger Seats</p>
                    <p className="font-medium">{ride.totalPassengerSeats}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Full-Route Price / Seat</p>
                    <p className="font-semibold">
                      {formatPaiseToInr(ride.pricePerSeatFullRoutePaise)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Departure</p>
                    <p>{formatIst(ride.departureAt)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Driver ID</p>
                    <CopyableId id={ride.driverId} truncate={false} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vehicle ID</p>
                    <CopyableId id={ride.vehicleId} truncate={false} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">City ID</p>
                    <CopyableId id={ride.cityId} truncate={false} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Created At</p>
                    <p>{formatIst(ride.createdAt)}</p>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </SheetContent>
      </Dialog>
    </div>
  );
}
