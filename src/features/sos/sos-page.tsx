'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, RefreshCw, ShieldAlert, CheckCircle2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { SOS_STATUSES, type SosStatus } from '@/lib/api-types';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { CopyableId } from '@/components/shared/copyable-id';
import { MapPreview } from '@/components/shared/map-preview';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label, NativeSelect, Textarea } from '@/components/ui/inputs';
import { Skeleton } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SosAlertDto {
  id: string;
  alertCode: string;
  triggeredByUserId: string;
  triggeredByRole: string;
  rideId: string | null;
  bookingId: string | null;
  location: { lat: number; lng: number };
  status: SosStatus;
  severity: 'high' | 'critical';
  note: string | null;
  emergencyContactsNotified: number;
  operationsNotified: boolean;
  escalationLevel: number;
  escalationReason: string | null;
  escalatedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export function SosPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const status = searchParams.get('status') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveStatus, setResolveStatus] = useState<'resolved' | 'false_alarm'>('resolved');
  const [resolveNote, setResolveNote] = useState('');

  const updateUrl = (next: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    if (s) params.set('status', s);
    params.set('page', String(next.page ?? 1));
    router.replace(`/sos?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['sos-alerts', status, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('sos/alerts', {
        query: { status: status || undefined, page, limit: 20 },
      });
      return normalizePaginatedResponse<SosAlertDto>(raw);
    },
    refetchInterval: 15_000,
  });

  const selected =
    listQuery.data?.items.find((a) => a.id === selectedId) ??
    listQuery.data?.items[0] ??
    null;

  const isTerminal =
    selected?.status === 'resolved' || selected?.status === 'false_alarm';

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['sos-alerts'] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'sos'] }),
    ]);
  };

  const escalateMutation = useMutation({
    mutationFn: ({ alertId, reason }: { alertId: string; reason?: string }) =>
      adminApi<SosAlertDto>(`sos/alerts/${alertId}/escalate`, {
        method: 'PUT',
        body: reason?.trim() ? { reason: reason.trim() } : {},
      }),
    onSuccess: async () => {
      toast.success('SOS alert escalated.');
      setEscalateOpen(false);
      setEscalateReason('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const resolveMutation = useMutation({
    mutationFn: ({
      alertId,
      targetStatus,
      resolution_note,
    }: {
      alertId: string;
      targetStatus: 'resolved' | 'false_alarm';
      resolution_note: string;
    }) =>
      adminApi<SosAlertDto>(`sos/alerts/${alertId}/resolve`, {
        method: 'PUT',
        body: { status: targetStatus, resolution_note },
      }),
    onSuccess: async () => {
      toast.success('SOS alert closed.');
      setResolveOpen(false);
      setResolveNote('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Emergency SOS Desk"
        description="Live alert monitoring (auto-refreshes every 15 seconds) with pinpointed coordinates."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Now
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={status === '' ? 'default' : 'outline'}
          onClick={() => updateUrl({ status: '', page: 1 })}
        >
          All Alerts
        </Button>
        {SOS_STATUSES.map((s) => (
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
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5 overflow-hidden">
            <div className="divide-y max-h-[680px] overflow-y-auto">
              {listQuery.isLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (listQuery.data?.items.length ?? 0) === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={ShieldAlert}
                    title="No SOS alerts"
                    description="Active and historical alerts matching this filter appear here."
                  />
                </div>
              ) : (
                listQuery.data?.items.map((alert) => {
                  const active = selected?.id === alert.id;
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => setSelectedId(alert.id)}
                      className={`w-full p-4 text-left transition-colors hover:bg-muted/50 cursor-pointer ${
                        active ? 'bg-red-50/70 dark:bg-red-950/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs font-semibold">{alert.alertCode}</span>
                        <div className="flex gap-1">
                          <StatusBadge status={alert.severity} />
                          <StatusBadge status={alert.status} />
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {alert.triggeredByRole} · {formatIst(alert.createdAt)}
                      </p>
                      {alert.note ? (
                        <p className="mt-1 line-clamp-1 text-xs text-foreground">{alert.note}</p>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
            {listQuery.data ? (
              <PaginationBar
                page={listQuery.data.page}
                limit={listQuery.data.limit}
                total={listQuery.data.total}
                totalPages={listQuery.data.totalPages}
                hasNext={listQuery.data.hasNext}
                onPageChange={(nextPage) => updateUrl({ page: nextPage })}
              />
            ) : null}
          </Card>

          <Card className="lg:col-span-7">
            {!selected ? (
              <CardContent className="p-8">
                <EmptyState
                  icon={ShieldAlert}
                  title="No alert selected"
                  description="Select an SOS alert from the list to view location and respond."
                />
              </CardContent>
            ) : (
              <CardContent className="space-y-5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-4">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">{selected.alertCode}</p>
                    <h3 className="text-lg font-semibold">
                      Emergency Alert ({selected.triggeredByRole})
                    </h3>
                  </div>
                  <div className="flex gap-1.5">
                    <StatusBadge status={selected.severity} />
                    <StatusBadge status={selected.status} />
                  </div>
                </div>

                <MapPreview
                  heightClassName="h-64"
                  markers={[
                    {
                      id: selected.id,
                      lat: selected.location.lat,
                      lng: selected.location.lng,
                      label: `${selected.alertCode} (${selected.location.lat.toFixed(5)}, ${selected.location.lng.toFixed(5)})`,
                    },
                  ]}
                />

                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Coordinates</p>
                    <p className="font-mono text-xs">
                      {selected.location.lat.toFixed(6)}, {selected.location.lng.toFixed(6)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Triggered At</p>
                    <p className="text-xs">{formatIst(selected.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Triggered By</p>
                    <CopyableId id={selected.triggeredByUserId} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Escalation Level</p>
                    <p className="text-xs font-medium">
                      Level {selected.escalationLevel} · Contacts notified:{' '}
                      {selected.emergencyContactsNotified}
                    </p>
                  </div>
                  {selected.note ? (
                    <div className="sm:col-span-2 rounded-md bg-muted p-3 text-xs">
                      <span className="font-semibold">User Note: </span>
                      {selected.note}
                    </div>
                  ) : null}
                  {selected.resolutionNote ? (
                    <div className="sm:col-span-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <span className="font-semibold">Resolution Note: </span>
                      {selected.resolutionNote}
                    </div>
                  ) : null}
                </div>

                {isTerminal ? (
                  <div className="flex items-center gap-2 rounded-md border bg-muted p-3 text-xs text-muted-foreground">
                    <Lock className="h-4 w-4 shrink-0" />
                    This alert is terminal ({selected.status}) and cannot be modified.
                  </div>
                ) : (
                  <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                    <Button variant="destructive" onClick={() => setEscalateOpen(true)}>
                      <AlertTriangle className="h-4 w-4" />
                      Escalate
                    </Button>
                    <Button variant="success" onClick={() => setResolveOpen(true)}>
                      <CheckCircle2 className="h-4 w-4" />
                      Resolve / False Alarm
                    </Button>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </div>
      )}

      <Dialog open={escalateOpen} onOpenChange={setEscalateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Escalate SOS Alert</DialogTitle>
            <DialogDescription>
              Increments the escalation level for alert {selected?.alertCode}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="escalate-reason">Reason (optional)</Label>
            <Textarea
              id="escalate-reason"
              placeholder="Unable to reach passenger, police dispatch needed, etc."
              value={escalateReason}
              onChange={(e) => setEscalateReason(e.target.value)}
              maxLength={500}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEscalateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={escalateMutation.isPending}
              onClick={() => {
                if (selected) {
                  escalateMutation.mutate({ alertId: selected.id, reason: escalateReason });
                }
              }}
            >
              {escalateMutation.isPending ? 'Escalating…' : 'Escalate Alert'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close SOS Alert</DialogTitle>
            <DialogDescription>
              Provide a mandatory resolution note (at least 3 characters).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="resolve-status">Outcome</Label>
              <NativeSelect
                id="resolve-status"
                value={resolveStatus}
                onChange={(e) =>
                  setResolveStatus(e.target.value as 'resolved' | 'false_alarm')
                }
              >
                <option value="resolved">Resolved</option>
                <option value="false_alarm">False Alarm</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resolve-note">Resolution Note *</Label>
              <Textarea
                id="resolve-note"
                placeholder="Describe how the incident was verified and closed."
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                maxLength={500}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="success"
              disabled={resolveNote.trim().length < 3 || resolveMutation.isPending}
              onClick={() => {
                if (selected) {
                  resolveMutation.mutate({
                    alertId: selected.id,
                    targetStatus: resolveStatus,
                    resolution_note: resolveNote.trim(),
                  });
                }
              }}
            >
              {resolveMutation.isPending ? 'Saving…' : 'Close Alert'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
