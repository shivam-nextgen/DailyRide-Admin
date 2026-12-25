'use client';

import { useState } from 'react';
import { Car, Bike, Pencil, Plus, RefreshCw, Lock } from 'lucide-react';
import { useVehicleTypesList } from '@/hooks/use-vehicle-types';
import type { AdminVehicleType } from '@/lib/api/vehicle-types';
import { formatIst } from '@/lib/format';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BikeLoader } from '@/components/shared/bike-loader';
import { VehicleTypeDialog } from '@/components/vehicle-types/vehicle-type-dialog';

export default function VehicleTypesPage() {
  const query = useVehicleTypesList();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'create' | 'edit'>('create');
  const [editing, setEditing] = useState<AdminVehicleType | null>(null);

  const openCreate = () => {
    setDialogMode('create');
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (vt: AdminVehicleType) => {
    setDialogMode('edit');
    setEditing(vt);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle Types Management"
        description="Add and configure vehicle categories, passenger seat limits, and required/optional vehicle documents."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Vehicle Type
            </Button>
          </>
        }
      />

      {query.error ? (
        <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md">
            <BikeLoader slogan="Loading vehicle types…" />
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {(query.data ?? []).map((vt) => {
            const Icon = vt.code === 'BIKE' ? Bike : Car;
            return (
              <Card key={vt.id} className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        {vt.name}
                        <Badge variant="neutral" className="font-mono text-[11px]">
                          {vt.code}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Updated {formatIst(vt.updatedAt)}
                      </CardDescription>
                    </div>
                  </div>
                  <StatusBadge status={vt.isActive ? 'active' : 'inactive'} />
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Default Seats</p>
                      <p className="flex items-center gap-1 font-semibold">
                        {vt.defaultPassengerSeats}
                        {vt.code === 'BIKE' ? <Lock className="h-3 w-3 text-muted-foreground" /> : null}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Max Passenger Seats</p>
                      <p className="flex items-center gap-1 font-semibold">
                        {vt.maxPassengerSeats}
                        {vt.code === 'BIKE' ? <Lock className="h-3 w-3 text-muted-foreground" /> : null}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Required Documents
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {vt.requiredDocCodes.length === 0 ? (
                        <span className="text-xs text-muted-foreground">None</span>
                      ) : (
                        vt.requiredDocCodes.map((code) => (
                          <Badge key={code} variant="success" className="font-mono text-[11px]">
                            {code}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Optional Documents
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {vt.optionalDocCodes.length === 0 ? (
                        <span className="text-xs text-muted-foreground">None</span>
                      ) : (
                        vt.optionalDocCodes.map((code) => (
                          <Badge key={code} variant="outline" className="font-mono text-[11px]">
                            {code}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="mt-auto flex justify-end pt-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(vt)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Configuration
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <VehicleTypeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        mode={dialogMode}
        vehicleType={editing}
      />
    </div>
  );
}
