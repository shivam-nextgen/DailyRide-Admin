'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Lock, RefreshCw, Search, Eye } from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { ErrorBanner } from '@/components/shared/error-banner';
import { CopyableId } from '@/components/shared/copyable-id';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, NativeSelect } from '@/components/ui/inputs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface AdminAuditLogView {
  id: string;
  actorType: 'admin' | 'user' | 'system';
  actorId: string;
  action: string;
  entity: string;
  entityId: string;
  oldValue: unknown;
  newValue: unknown;
  ip: string | null;
  requestId: string | null;
  createdAt: string;
}

function FormattedJson({ value }: { value: unknown }) {
  const text = JSON.stringify(value ?? null, null, 2);
  const lines = text.split('\n');
  return (
    <pre className="max-h-96 overflow-auto rounded-md border bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
      {lines.map((line, idx) => {
        const redacted = line.includes('[REDACTED]');
        return (
          <div
            key={idx}
            className={
              redacted
                ? 'rounded bg-amber-500/20 px-1 text-amber-300'
                : undefined
            }
          >
            {line}
          </div>
        );
      })}
    </pre>
  );
}

function AuditLogsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const entity = searchParams.get('entity') ?? '';
  const entityId = searchParams.get('entity_id') ?? '';
  const action = searchParams.get('action') ?? '';
  const actorType = searchParams.get('actor_type') ?? '';
  const actorId = searchParams.get('actor_id') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [entityDraft, setEntityDraft] = useState(entity);
  const [entityIdDraft, setEntityIdDraft] = useState(entityId);
  const [actionDraft, setActionDraft] = useState(action);
  const [actorIdDraft, setActorIdDraft] = useState(actorId);
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogView | null>(null);

  const applyFilters = (next: {
    entity?: string;
    entity_id?: string;
    action?: string;
    actor_type?: string;
    actor_id?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const e = next.entity ?? entity;
    const eid = next.entity_id ?? entityId;
    const act = next.action ?? action;
    const at = next.actor_type ?? actorType;
    const aid = next.actor_id ?? actorId;
    if (e) params.set('entity', e);
    if (eid) params.set('entity_id', eid);
    if (act) params.set('action', act);
    if (at) params.set('actor_type', at);
    if (aid) params.set('actor_id', aid);
    params.set('page', String(next.page ?? 1));
    router.replace(`/audit-logs?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['admin', 'audit-logs', entity, entityId, action, actorType, actorId, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('audit-logs', {
        query: {
          entity: entity || undefined,
          entity_id: entityId || undefined,
          action: action || undefined,
          actor_type: actorType || undefined,
          actor_id: actorId || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<AdminAuditLogView>(raw);
    },
  });

  const columns = useMemo<ColumnDef<AdminAuditLogView, unknown>[]>(
    () => [
      {
        header: 'Timestamp (IST)',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatIst(row.original.createdAt)}
          </span>
        ),
      },
      {
        header: 'Actor',
        cell: ({ row }) => (
          <div className="space-y-1">
            <Badge
              variant={
                row.original.actorType === 'admin'
                  ? 'info'
                  : row.original.actorType === 'user'
                    ? 'neutral'
                    : 'warning'
              }
              className="uppercase text-[10px]"
            >
              {row.original.actorType}
            </Badge>
            <div>
              <CopyableId id={row.original.actorId} />
            </div>
          </div>
        ),
      },
      {
        header: 'Action',
        cell: ({ row }) => (
          <Badge variant="outline" className="font-mono text-[11px]">
            {row.original.action}
          </Badge>
        ),
      },
      {
        header: 'Entity / ID',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-xs font-medium">{row.original.entity}</p>
            <CopyableId id={row.original.entityId} />
          </div>
        ),
      },
      {
        header: 'Request ID',
        cell: ({ row }) =>
          row.original.requestId ? (
            <CopyableId id={row.original.requestId} />
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        header: 'Diff',
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedLog(row.original)}
          >
            <Eye className="h-3.5 w-3.5" />
            View Changes
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Read-only immutable trail of admin, user, and system changes across the platform."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        <span>
          Immutable audit log — records are append-only and sensitive fields are masked as{' '}
          <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
            [REDACTED]
          </span>
          .
        </span>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <div className="space-y-1">
            <Label htmlFor="audit-entity" className="text-xs">Entity</Label>
            <Input
              id="audit-entity"
              placeholder="driver_profile, vehicle…"
              value={entityDraft}
              onChange={(e) => setEntityDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit-entity-id" className="text-xs">Entity ID</Label>
            <Input
              id="audit-entity-id"
              placeholder="ObjectId"
              className="font-mono text-xs"
              value={entityIdDraft}
              onChange={(e) => setEntityIdDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit-action" className="text-xs">Action</Label>
            <Input
              id="audit-action"
              placeholder="document_type.updated"
              className="font-mono text-xs"
              value={actionDraft}
              onChange={(e) => setActionDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit-actor-type" className="text-xs">Actor Type</Label>
            <NativeSelect
              id="audit-actor-type"
              value={actorType}
              onChange={(e) => applyFilters({ actor_type: e.target.value, page: 1 })}
            >
              <option value="">All actors</option>
              <option value="admin">Admin</option>
              <option value="user">User</option>
              <option value="system">System</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit-actor-id" className="text-xs">Actor ID</Label>
            <Input
              id="audit-actor-id"
              placeholder="Actor ID"
              className="font-mono text-xs"
              value={actorIdDraft}
              onChange={(e) => setActorIdDraft(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() =>
                applyFilters({
                  entity: entityDraft.trim(),
                  entity_id: entityIdDraft.trim(),
                  action: actionDraft.trim(),
                  actor_id: actorIdDraft.trim(),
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
                setEntityDraft('');
                setEntityIdDraft('');
                setActionDraft('');
                setActorIdDraft('');
                router.replace('/audit-logs');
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
          emptyTitle="No audit entries found"
          emptyDescription="Adjust filters to inspect other events."
          pagination={listQuery.data}
          onPageChange={(nextPage) => applyFilters({ page: nextPage })}
        />
      )}

      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              Audit Diff
              {selectedLog ? (
                <Badge variant="outline" className="font-mono text-xs">
                  {selectedLog.action}
                </Badge>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              {selectedLog
                ? `${selectedLog.entity} (${selectedLog.entityId}) · ${formatIst(selectedLog.createdAt)}`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {selectedLog ? (
            <div className="space-y-4">
              <div className="grid gap-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-muted-foreground">Actor: </span>
                  <span className="font-mono">
                    {selectedLog.actorType}:{selectedLog.actorId}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">IP: </span>
                  <span className="font-mono">{selectedLog.ip ?? '—'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Request ID: </span>
                  <span className="font-mono">{selectedLog.requestId ?? '—'}</span>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Previous Value (oldValue)
                  </p>
                  <FormattedJson value={selectedLog.oldValue} />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    New Value (newValue)
                  </p>
                  <FormattedJson value={selectedLog.newValue} />
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <Suspense>
      <AuditLogsClient />
    </Suspense>
  );
}
