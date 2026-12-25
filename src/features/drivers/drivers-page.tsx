'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw, Search, ArrowUpRight } from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { KYC_STATUSES, type KycStatus } from '@/lib/api-types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { DriverListItem } from './types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { CopyableId } from '@/components/shared/copyable-id';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/inputs';

export function DriversPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const statusParam = (searchParams.get('status') as KycStatus | null) ?? 'pending';
  const status: KycStatus = KYC_STATUSES.includes(statusParam) ? statusParam : 'pending';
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
    router.replace(`/drivers?${params.toString()}`);
  }, [debouncedSearch, searchParam, status, router]);

  const updateUrl = (next: { status?: KycStatus; page?: number; search?: string }) => {
    const params = new URLSearchParams();
    params.set('status', next.status ?? status);
    const s = next.search !== undefined ? next.search : searchParam;
    if (s) params.set('search', s);
    params.set('page', String(next.page ?? 1));
    router.replace(`/drivers?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['drivers', status, searchParam, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('drivers', {
        query: {
          status,
          search: searchParam || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<DriverListItem>(raw);
    },
  });

  const columns = useMemo<ColumnDef<DriverListItem, unknown>[]>(
    () => [
      {
        header: 'Driver',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name ?? 'Unnamed Driver'}</p>
            <p className="text-xs text-muted-foreground">{row.original.mobile ?? '—'}</p>
          </div>
        ),
      },
      {
        header: 'User ID',
        cell: ({ row }) => <CopyableId id={row.original.userId} />,
      },
      {
        header: 'KYC Status',
        cell: ({ row }) => <StatusBadge status={row.original.kycStatus} />,
      },
      {
        header: 'Registered',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.registeredAt)}
          </span>
        ),
      },
      {
        header: 'Last Updated',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.updatedAt)}
          </span>
        ),
      },
      {
        header: '',
        id: 'actions',
        cell: ({ row }) => (
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/drivers/${row.original.userId}`}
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
        title="Drivers KYC Queue"
        description="Search drivers by name or mobile, inspect OCR vs submitted details, and manage lifecycle status."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {KYC_STATUSES.map((s) => (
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
            placeholder="Search name or mobile…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-8"
            aria-label="Search drivers by name or mobile"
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
          emptyTitle={`No ${status} drivers`}
          emptyDescription={
            searchParam
              ? 'No drivers matched your search query.'
              : 'Drivers matching this KYC status will appear here.'
          }
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ status, page: nextPage })}
          onRowClick={(item) => router.push(`/drivers/${item.userId}`)}
        />
      )}
    </div>
  );
}
