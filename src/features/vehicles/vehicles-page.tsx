'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, Search, ArrowUpRight, Info } from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { VEHICLE_STATUSES, type VehicleStatus } from '@/lib/api-types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { VehicleListItem } from './types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/inputs';

export function VehiclesPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const statusParam = (searchParams.get('status') as VehicleStatus | null) ?? 'pending';
  const status: VehicleStatus = VEHICLE_STATUSES.includes(statusParam) ? statusParam : 'pending';
  const searchParam = searchParams.get('search') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(searchParam);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  useEffect(() => {
    if (debouncedSearch === searchParam) return;
    const params = new URLSearchParams();
    params.set('status', status);
    if (debouncedSearch) params.set('search', debouncedSearch);
    params.set('page', '1');
    router.replace(`/vehicles?${params.toString()}`);
  }, [debouncedSearch, searchParam, status, router]);

  const updateUrl = (next: { status?: VehicleStatus; page?: number; search?: string }) => {
    const params = new URLSearchParams();
    params.set('status', next.status ?? status);
    const s = next.search !== undefined ? next.search : searchParam;
    if (s) params.set('search', s);
    params.set('page', String(next.page ?? 1));
    router.replace(`/vehicles?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['vehicles', status, searchParam, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('vehicles', {
        query: {
          status,
          search: searchParam || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<VehicleListItem>(raw);
    },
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
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/vehicles/${row.original.id}`}
              onClick={(e) => e.stopPropagation()}
            >
              Review
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle Onboarding Queue"
        description="Verify RC, OCR plate match, and passenger seat capacity (BIKE is capped at 1 seat)."
        actions={
          <>
            <Badge variant="info" className="gap-1">
              <Info className="h-3 w-3" />
              Max 1 Bike + 1 Car per driver
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search plate number…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-8 font-mono uppercase"
            aria-label="Search vehicles by plate number"
          />
        </div>
      </div>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle={`No ${status} vehicles`}
          emptyDescription={
            searchParam
              ? 'No vehicles matched that plate number.'
              : 'Vehicles matching this status will appear here.'
          }
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ status, page: nextPage })}
          onRowClick={(item) => router.push(`/vehicles/${item.id}`)}
        />
      )}
    </div>
  );
}
