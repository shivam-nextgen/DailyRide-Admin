'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Save, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { ApiClientError } from '@/lib/api-types';
import { formatIst, paiseToRupeesInput, rupeesToPaise } from '@/lib/format';
import { cityConfigFormSchema } from '@/lib/validators';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';
import { EmptyState } from '@/components/shared/empty-state';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/inputs';
import { Switch } from '@/components/ui/switch';
import { BikeLoader } from '@/components/shared/bike-loader';
import { Badge } from '@/components/ui/badge';

interface CityOption {
  id: string;
  name: string;
  cityCode: string;
}

interface VehicleConfig {
  enabled: boolean;
  minPricePerKmPaise: number | null;
  maxPricePerKmPaise: number | null;
}

interface CityConfigDto {
  id: string;
  cityId: string;
  cityCode: string;
  version: number;
  status: string;
  currency: 'INR';
  timezone: string;
  commissionPercent: number;
  commissionBasisPoints: number;
  minFarePaise: number;
  maxDetourMeters: number | null;
  maxPickupRadiusMeters?: number | null;
  maxDropRadiusMeters?: number | null;
  effectiveMaxDetourMeters: number;
  vehicles: { BIKE: VehicleConfig; CAR: VehicleConfig };
  reason: string;
  effectiveFrom: string;
}

export default function CityConfigPage() {
  const queryClient = useQueryClient();
  const [selectedCityId, setSelectedCityId] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Editable form state
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [commissionPercent, setCommissionPercent] = useState('10');
  const [minFareRupees, setMinFareRupees] = useState('20');
  const [maxDetourMeters, setMaxDetourMeters] = useState('');
  const [maxPickupRadiusMeters, setMaxPickupRadiusMeters] = useState('');
  const [maxDropRadiusMeters, setMaxDropRadiusMeters] = useState('');
  const [bikeEnabled, setBikeEnabled] = useState(true);
  const [bikeMin, setBikeMin] = useState('');
  const [bikeMax, setBikeMax] = useState('');
  const [carEnabled, setCarEnabled] = useState(true);
  const [carMin, setCarMin] = useState('');
  const [carMax, setCarMax] = useState('');
  const [reason, setReason] = useState('');

  const citiesQuery = useQuery({
    queryKey: ['cities-options'],
    queryFn: async () => {
      const raw = await adminApi<unknown>('cities', { query: { page: 1, limit: 100 } });
      return normalizePaginatedResponse<CityOption>(raw).items;
    },
  });

  useEffect(() => {
    if (!selectedCityId && citiesQuery.data?.[0]) {
      setSelectedCityId(citiesQuery.data[0].id);
    }
  }, [citiesQuery.data, selectedCityId]);

  const configQuery = useQuery({
    queryKey: ['city-config', selectedCityId],
    queryFn: () => adminApi<CityConfigDto>(`cities/${selectedCityId}/config`),
    enabled: Boolean(selectedCityId),
    retry: false,
  });

  const isMissingConfig =
    configQuery.error instanceof ApiClientError && configQuery.error.status === 404;

  useEffect(() => {
    const cfg = configQuery.data;
    if (!cfg) return;
    setTimezone(cfg.timezone);
    setCommissionPercent(String(cfg.commissionPercent));
    setMinFareRupees(paiseToRupeesInput(cfg.minFarePaise));
    setMaxDetourMeters(cfg.maxDetourMeters === null ? '' : String(cfg.maxDetourMeters));
    setMaxPickupRadiusMeters(
      cfg.maxPickupRadiusMeters === null || cfg.maxPickupRadiusMeters === undefined
        ? ''
        : String(cfg.maxPickupRadiusMeters),
    );
    setMaxDropRadiusMeters(
      cfg.maxDropRadiusMeters === null || cfg.maxDropRadiusMeters === undefined
        ? ''
        : String(cfg.maxDropRadiusMeters),
    );
    setBikeEnabled(cfg.vehicles.BIKE.enabled);
    setBikeMin(paiseToRupeesInput(cfg.vehicles.BIKE.minPricePerKmPaise));
    setBikeMax(paiseToRupeesInput(cfg.vehicles.BIKE.maxPricePerKmPaise));
    setCarEnabled(cfg.vehicles.CAR.enabled);
    setCarMin(paiseToRupeesInput(cfg.vehicles.CAR.minPricePerKmPaise));
    setCarMax(paiseToRupeesInput(cfg.vehicles.CAR.maxPricePerKmPaise));
    setReason('');
  }, [configQuery.data]);

  const buildPatch = () => {
    const parsed = cityConfigFormSchema.safeParse({
      currency: 'INR',
      timezone,
      commissionPercent: Number(commissionPercent),
      minFareRupees: Number(minFareRupees),
      maxDetourMeters: maxDetourMeters.trim() === '' ? '' : Number(maxDetourMeters),
      maxPickupRadiusMeters:
        maxPickupRadiusMeters.trim() === '' ? '' : Number(maxPickupRadiusMeters),
      maxDropRadiusMeters:
        maxDropRadiusMeters.trim() === '' ? '' : Number(maxDropRadiusMeters),
      bike: {
        enabled: bikeEnabled,
        minPricePerKmRupees: bikeMin,
        maxPricePerKmRupees: bikeMax,
      },
      car: {
        enabled: carEnabled,
        minPricePerKmRupees: carMin,
        maxPricePerKmRupees: carMax,
      },
      reason,
    });

    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? 'Invalid configuration values.');
    }

    const v = parsed.data;
    return {
      reason: v.reason,
      patch: {
        currency: 'INR' as const,
        timezone: v.timezone,
        commissionPercent: v.commissionPercent,
        minFarePaise: rupeesToPaise(v.minFareRupees),
        maxDetourMeters: v.maxDetourMeters === '' ? null : v.maxDetourMeters,
        maxPickupRadiusMeters:
          v.maxPickupRadiusMeters === '' ? null : v.maxPickupRadiusMeters,
        maxDropRadiusMeters:
          v.maxDropRadiusMeters === '' ? null : v.maxDropRadiusMeters,
        vehicles: {
          BIKE: {
            enabled: v.bike.enabled,
            minPricePerKmPaise: v.bike.minPricePerKmRupees
              ? rupeesToPaise(v.bike.minPricePerKmRupees)
              : null,
            maxPricePerKmPaise: v.bike.maxPricePerKmRupees
              ? rupeesToPaise(v.bike.maxPricePerKmRupees)
              : null,
          },
          CAR: {
            enabled: v.car.enabled,
            minPricePerKmPaise: v.car.minPricePerKmRupees
              ? rupeesToPaise(v.car.minPricePerKmRupees)
              : null,
            maxPricePerKmPaise: v.car.maxPricePerKmRupees
              ? rupeesToPaise(v.car.maxPricePerKmRupees)
              : null,
          },
        },
      },
    };
  };

  const publishMutation = useMutation({
    mutationFn: () => {
      const { patch, reason: validReason } = buildPatch();
      return adminApi<CityConfigDto>(`cities/${selectedCityId}/config`, {
        method: 'PUT',
        body: {
          patch,
          reason: validReason,
          expectedVersion: configQuery.data?.version,
        },
      });
    },
    onSuccess: async () => {
      toast.success('New city configuration version published.');
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['city-config', selectedCityId] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      if (err instanceof ApiClientError && err.status === 409) {
        toast.error('Version conflict! Reloading latest configuration.');
        void configQuery.refetch();
      } else {
        toast.error(err.message);
      }
    },
  });

  const initMutation = useMutation({
    mutationFn: () =>
      adminApi<CityConfigDto>(`cities/${selectedCityId}/config`, {
        method: 'POST',
        body: { reason: 'Initial configuration from admin console' },
      }),
    onSuccess: async () => {
      toast.success('Initial configuration created.');
      await queryClient.invalidateQueries({ queryKey: ['city-config', selectedCityId] });
    },
    onError: (err) => toast.error(err.message),
  });

  const cfg = configQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="City Configuration"
        description="Versioned commission, minimum fare, detour limit, and vehicle fare bands per city."
        actions={
          selectedCityId ? (
            <Button variant="outline" size="sm" onClick={() => void configQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Latest
            </Button>
          ) : null
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4">
          <div className="w-full max-w-sm space-y-1.5">
            <Label htmlFor="cfg-city">Select City</Label>
            <NativeSelect
              id="cfg-city"
              value={selectedCityId}
              onChange={(e) => setSelectedCityId(e.target.value)}
            >
              <option value="">Choose city…</option>
              {(citiesQuery.data ?? []).map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name} ({city.cityCode})
                </option>
              ))}
            </NativeSelect>
          </div>
          {cfg ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="success">Version v{cfg.version}</Badge>
              <span>Effective {formatIst(cfg.effectiveFrom)}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {!selectedCityId ? (
        <EmptyState title="Select a city" description="Choose a city above to view or publish its configuration." />
      ) : configQuery.isLoading ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md">
            <BikeLoader slogan="Loading city configuration…" />
          </div>
        </Card>
      ) : isMissingConfig ? (
        <EmptyState
          title="No active configuration for this city"
          description="Initialize the first version with backend defaults, then edit fares and commission."
          action={
            <Button onClick={() => initMutation.mutate()} disabled={initMutation.isPending}>
              <PlusCircle className="h-4 w-4" />
              {initMutation.isPending ? 'Initializing…' : 'Create Initial Config'}
            </Button>
          }
        />
      ) : configQuery.error ? (
        <ErrorBanner error={configQuery.error} onRetry={() => void configQuery.refetch()} />
      ) : cfg ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Core Pricing & Rules</CardTitle>
              <CardDescription>
                Values are entered in INR (₹) and converted safely to integer paise before submitting.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Input value="INR" disabled />
                </div>
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Platform Commission (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    max={50}
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Minimum Fare per Seat (₹)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    max={1000}
                    value={minFareRupees}
                    onChange={(e) => setMinFareRupees(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Default floor is ₹20 (2000 paise) enforced on ride publish, update & recurring rides.
                  </p>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Max Detour Meters (leave empty for unset / 0m)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50000}
                    placeholder="Unset (effective 0m)"
                    value={maxDetourMeters}
                    onChange={(e) => setMaxDetourMeters(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Separate from pickup/drop corridor radius limits below.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Max Pickup Radius (meters)</Label>
                  <Input
                    type="number"
                    min={100}
                    max={10000}
                    placeholder="100–10000 (optional)"
                    value={maxPickupRadiusMeters}
                    onChange={(e) => setMaxPickupRadiusMeters(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Max distance from route for passenger pickup
                    {maxPickupRadiusMeters.trim() !== '' && Number.isFinite(Number(maxPickupRadiusMeters))
                      ? ` · ${(Number(maxPickupRadiusMeters) / 1000).toFixed(2)} km`
                      : ''}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Max Drop Radius (meters)</Label>
                  <Input
                    type="number"
                    min={100}
                    max={10000}
                    placeholder="100–10000 (optional)"
                    value={maxDropRadiusMeters}
                    onChange={(e) => setMaxDropRadiusMeters(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Max distance from route for passenger drop
                    {maxDropRadiusMeters.trim() !== '' && Number.isFinite(Number(maxDropRadiusMeters))
                      ? ` · ${(Number(maxDropRadiusMeters) / 1000).toFixed(2)} km`
                      : ''}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Vehicle Fare Bands</CardTitle>
              <CardDescription>
                Set both min and max ₹/km for a vehicle type, or leave both empty.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* BIKE */}
              <div className="space-y-3 rounded-md border p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">BIKE</Label>
                  <Switch checked={bikeEnabled} onCheckedChange={setBikeEnabled} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Min ₹/km</Label>
                    <Input
                      placeholder="e.g. 2"
                      value={bikeMin}
                      onChange={(e) => setBikeMin(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Max ₹/km</Label>
                    <Input
                      placeholder="e.g. 8"
                      value={bikeMax}
                      onChange={(e) => setBikeMax(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* CAR */}
              <div className="space-y-3 rounded-md border p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">CAR</Label>
                  <Switch checked={carEnabled} onCheckedChange={setCarEnabled} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Min ₹/km</Label>
                    <Input
                      placeholder="e.g. 4"
                      value={carMin}
                      onChange={(e) => setCarMin(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Max ₹/km</Label>
                    <Input
                      placeholder="e.g. 15"
                      value={carMax}
                      onChange={(e) => setCarMax(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="cfg-reason">Audit Reason for Change * (3–500 chars)</Label>
                <Textarea
                  id="cfg-reason"
                  rows={2}
                  placeholder="Describe why this new version is being published…"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                />
              </div>
              <Button
                onClick={() => {
                  try {
                    buildPatch();
                    setConfirmOpen(true);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Check form inputs.');
                  }
                }}
              >
                <Save className="h-4 w-4" />
                Publish Version v{cfg.version + 1}
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Publish New City Configuration"
        description={`This creates v${(cfg?.version ?? 0) + 1} and retires v${cfg?.version ?? 0}. Uses optimistic concurrency check (expectedVersion: ${cfg?.version ?? 0}).`}
        confirmLabel="Publish Now"
        variant="success"
        loading={publishMutation.isPending}
        onConfirm={() => publishMutation.mutate()}
      />
    </div>
  );
}
