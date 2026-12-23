'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, RefreshCw, Play, Archive, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { SERVICE_AREA_STATUSES, type ServiceAreaStatus } from '@/lib/api-types';
import { objectIdSchema, parseGeoJsonBoundary } from '@/lib/validators';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CopyableId } from '@/components/shared/copyable-id';
import { MapPreview, type GeoJsonPolygonData } from '@/components/shared/map-preview';
import { Button } from '@/components/ui/button';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/inputs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ServiceAreaItem {
  id: string;
  cityId: string;
  zoneCode: string;
  name: string;
  version: number;
  status: ServiceAreaStatus;
  source?: string;
  notes?: string;
  boundary?: GeoJsonPolygonData;
  createdAt: string;
  updatedAt: string;
}

interface CityOption {
  id: string;
  name: string;
  cityCode: string;
}

export function ServiceAreasPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const statusFilter = searchParams.get('status') ?? '';
  const cityIdFilter = searchParams.get('cityId') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [createOpen, setCreateOpen] = useState(false);
  const [activateTarget, setActivateTarget] = useState<ServiceAreaItem | null>(null);
  const [retireTarget, setRetireTarget] = useState<ServiceAreaItem | null>(null);

  // Create form
  const [cityId, setCityId] = useState('');
  const [zoneCode, setZoneCode] = useState('');
  const [name, setName] = useState('');
  const [source, setSource] = useState('');
  const [notes, setNotes] = useState('');
  const [geoJsonText, setGeoJsonText] = useState('');

  const parsedPreview = useMemo(() => {
    if (!geoJsonText.trim()) return null;
    return parseGeoJsonBoundary(geoJsonText);
  }, [geoJsonText]);

  const updateUrl = (next: { status?: string; cityId?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? statusFilter;
    const c = next.cityId ?? cityIdFilter;
    if (s) params.set('status', s);
    if (c) params.set('cityId', c);
    params.set('page', String(next.page ?? 1));
    router.replace(`/service-areas?${params.toString()}`);
  };

  const citiesQuery = useQuery({
    queryKey: ['cities-options'],
    queryFn: async () => {
      const raw = await adminApi<unknown>('cities', { query: { page: 1, limit: 100 } });
      return normalizePaginatedResponse<CityOption>(raw).items;
    },
  });

  const listQuery = useQuery({
    queryKey: ['service-areas', statusFilter, cityIdFilter, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('service-areas', {
        query: {
          status: statusFilter || undefined,
          cityId: cityIdFilter || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<ServiceAreaItem>(raw);
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['service-areas'] });
  };

  const createMutation = useMutation({
    mutationFn: () => {
      const cityCheck = objectIdSchema.safeParse(cityId);
      if (!cityCheck.success) throw new Error('Select a valid city.');
      const boundaryCheck = parseGeoJsonBoundary(geoJsonText);
      if (!boundaryCheck.ok) throw new Error(boundaryCheck.error);

      return adminApi<ServiceAreaItem>('service-areas', {
        method: 'POST',
        body: {
          cityId: cityCheck.data,
          zoneCode: zoneCode.trim().toUpperCase(),
          name: name.trim(),
          boundary: boundaryCheck.boundary,
          ...(source.trim() ? { source: source.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        },
      });
    },
    onSuccess: async () => {
      toast.success('Service area draft created.');
      setCreateOpen(false);
      setZoneCode('');
      setName('');
      setSource('');
      setNotes('');
      setGeoJsonText('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const activateMutation = useMutation({
    mutationFn: (areaId: string) =>
      adminApi(`service-areas/${areaId}/activate`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Service area activated.');
      setActivateTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const retireMutation = useMutation({
    mutationFn: (areaId: string) =>
      adminApi(`service-areas/${areaId}/retire`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Service area retired.');
      setRetireTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setGeoJsonText(text);
    e.target.value = '';
  };

  const columns = useMemo<ColumnDef<ServiceAreaItem, unknown>[]>(
    () => [
      {
        header: 'Zone',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.zoneCode} · v{row.original.version}
            </p>
          </div>
        ),
      },
      {
        header: 'Area ID',
        cell: ({ row }) => <CopyableId id={row.original.id} />,
      },
      {
        header: 'City ID',
        cell: ({ row }) => <CopyableId id={row.original.cityId} />,
      },
      {
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: 'Updated',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatIst(row.original.updatedAt)}
          </span>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex gap-2">
            {row.original.status === 'draft' ? (
              <Button
                size="sm"
                variant="success"
                onClick={() => setActivateTarget(row.original)}
              >
                <Play className="h-3.5 w-3.5" />
                Activate
              </Button>
            ) : null}
            {row.original.status === 'active' ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRetireTarget(row.original)}
              >
                <Archive className="h-3.5 w-3.5" />
                Retire
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Areas (Geofences)"
        description="Manage versioned GeoJSON polygons per city. Activating a draft retires the previous active version."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (!cityId && citiesQuery.data?.[0]) {
                  setCityId(citiesQuery.data[0].id);
                }
                setCreateOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              New Draft Zone
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <NativeSelect
          value={cityIdFilter}
          onChange={(e) => updateUrl({ cityId: e.target.value, page: 1 })}
          aria-label="Filter by city"
        >
          <option value="">All cities</option>
          {(citiesQuery.data ?? []).map((city) => (
            <option key={city.id} value={city.id}>
              {city.name} ({city.cityCode})
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          value={statusFilter}
          onChange={(e) => updateUrl({ status: e.target.value, page: 1 })}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {SERVICE_AREA_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()}
            </option>
          ))}
        </NativeSelect>
        <Button variant="outline" onClick={() => router.replace('/service-areas')}>
          Clear Filters
        </Button>
      </div>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle="No service areas found"
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ page: nextPage })}
        />
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Service Area Draft</DialogTitle>
            <DialogDescription>
              Paste a GeoJSON Polygon/MultiPolygon (or Feature/FeatureCollection) or upload a `.geojson` file to preview on the map before submitting.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>City *</Label>
                <NativeSelect value={cityId} onChange={(e) => setCityId(e.target.value)}>
                  <option value="">Select city…</option>
                  {(citiesQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.cityCode})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label>Zone Code *</Label>
                <Input
                  placeholder="SURAT_CORE"
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Zone Name *</Label>
                <Input
                  placeholder="Surat Municipal Area"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Source (optional)</Label>
                <Input
                  placeholder="SMC official boundary"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Notes (optional)</Label>
                <Input
                  placeholder="Initial geofence release"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>GeoJSON Boundary *</Label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  Upload .geojson
                  <input
                    type="file"
                    accept=".geojson,.json,application/geo+json,application/json"
                    className="hidden"
                    onChange={(e) => void handleFileUpload(e)}
                  />
                </label>
              </div>
              <Textarea
                rows={5}
                className="font-mono text-xs"
                placeholder='{"type":"Polygon","coordinates":[[[72.8,21.1],[72.9,21.1],[72.9,21.2],[72.8,21.2],[72.8,21.1]]]}'
                value={geoJsonText}
                onChange={(e) => setGeoJsonText(e.target.value)}
              />
              {parsedPreview && !parsedPreview.ok ? (
                <p className="text-xs text-red-600">{parsedPreview.error}</p>
              ) : null}
            </div>

            {parsedPreview?.ok ? (
              <div className="space-y-1">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Live Boundary Preview ({parsedPreview.boundary.type})
                </p>
                <MapPreview geoJson={parsedPreview.boundary} heightClassName="h-60" />
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !cityId ||
                !zoneCode.trim() ||
                !name.trim() ||
                !parsedPreview?.ok ||
                createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Creating Draft…' : 'Create Draft'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(activateTarget)}
        onOpenChange={(open) => {
          if (!open) setActivateTarget(null);
        }}
        title="Activate Service Area"
        description={`Activate ${activateTarget?.name ?? ''} (v${activateTarget?.version ?? ''})? The previously active version for zone ${activateTarget?.zoneCode ?? ''} will be retired automatically.`}
        confirmLabel="Activate"
        variant="success"
        loading={activateMutation.isPending}
        onConfirm={() => {
          if (activateTarget) activateMutation.mutate(activateTarget.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(retireTarget)}
        onOpenChange={(open) => {
          if (!open) setRetireTarget(null);
        }}
        title="Retire Service Area"
        description={`Retire ${retireTarget?.name ?? ''} (${retireTarget?.zoneCode ?? ''})? New rides will no longer match this zone.`}
        confirmLabel="Retire Zone"
        variant="destructive"
        loading={retireMutation.isPending}
        onConfirm={() => {
          if (retireTarget) retireMutation.mutate(retireTarget.id);
        }}
      />
    </div>
  );
}
