'use client';

import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { Pencil, Plus, Files } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminDocumentType } from '@/lib/api/document-types';
import { useUpdateDocumentType } from '@/hooks/use-document-types';
import { formatIst } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BikeLoader } from '@/components/shared/bike-loader';
import { EmptyState } from '@/components/shared/empty-state';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';

interface DocumentTypesTableProps {
  items: AdminDocumentType[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  onEdit: (doc: AdminDocumentType) => void;
  onCreateFirst: () => void;
}

export function DocumentTypesTable({
  items,
  isLoading,
  hasActiveFilters,
  onEdit,
  onCreateFirst,
}: DocumentTypesTableProps) {
  const updateMutation = useUpdateDocumentType();
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [deactivateTarget, setDeactivateTarget] = useState<AdminDocumentType | null>(null);

  const runRowToggle = async (
    doc: AdminDocumentType,
    field: 'is_required' | 'is_active',
    nextValue: boolean,
  ) => {
    const busyKey = `${doc.id}:${field}`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: true }));
    try {
      await updateMutation.mutateAsync({
        id: doc.id,
        payload: { [field]: nextValue },
      });
      const label =
        field === 'is_required'
          ? nextValue
            ? 'marked as required'
            : 'marked as optional'
          : nextValue
            ? 'activated'
            : 'deactivated';
      toast.success(`"${doc.name}" ${label}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update document type.');
    } finally {
      setBusyMap((prev) => {
        const copy = { ...prev };
        delete copy[busyKey];
        return copy;
      });
    }
  };

  const columns = useMemo<ColumnDef<AdminDocumentType, unknown>[]>(
    () => [
      {
        id: 'sortOrder',
        header: 'Order',
        cell: ({ row }) => (
          <Badge variant="neutral" className="font-mono">
            {row.original.sortOrder}
          </Badge>
        ),
      },
      {
        id: 'name',
        header: 'Document Name & Code',
        cell: ({ row }) => (
          <div className="space-y-1">
            <p className="font-semibold text-foreground">{row.original.name}</p>
            <span className="inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              {row.original.code}
            </span>
          </div>
        ),
      },
      {
        id: 'appliesTo',
        header: 'Applies To',
        cell: ({ row }) => (
          <Badge variant={row.original.appliesTo === 'driver' ? 'info' : 'warning'}>
            {row.original.appliesTo === 'driver' ? 'Driver' : 'Vehicle'}
          </Badge>
        ),
      },
      {
        id: 'isRequired',
        header: 'Required',
        cell: ({ row }) => {
          const doc = row.original;
          const busy = Boolean(busyMap[`${doc.id}:is_required`]);
          return (
            <div className="flex items-center gap-2">
              <Switch
                checked={doc.isRequired}
                disabled={busy}
                aria-label={`Toggle required for ${doc.name}`}
                onCheckedChange={(checked) => {
                  void runRowToggle(doc, 'is_required', checked);
                }}
              />
              <span className="text-xs text-muted-foreground">
                {busy ? 'Saving…' : doc.isRequired ? 'Required' : 'Optional'}
              </span>
            </div>
          );
        },
      },
      {
        id: 'fieldsAsked',
        header: 'Fields Asked',
        cell: ({ row }) => {
          const { hasExpiry, hasNumber } = row.original;
          if (!hasExpiry && !hasNumber) {
            return <Badge variant="neutral">File only</Badge>;
          }
          return (
            <div className="flex flex-wrap gap-1.5">
              {hasExpiry ? <Badge variant="outline">Expiry Date</Badge> : null}
              {hasNumber ? <Badge variant="outline">Doc Number</Badge> : null}
            </div>
          );
        },
      },
      {
        id: 'isActive',
        header: 'Status',
        cell: ({ row }) => {
          const doc = row.original;
          const busy = Boolean(busyMap[`${doc.id}:is_active`]);
          return (
            <div className="flex items-center gap-2">
              <Switch
                checked={doc.isActive}
                disabled={busy}
                aria-label={`Toggle active status for ${doc.name}`}
                onCheckedChange={(checked) => {
                  if (!checked && doc.isRequired) {
                    setDeactivateTarget(doc);
                    return;
                  }
                  void runRowToggle(doc, 'is_active', checked);
                }}
              />
              <Badge variant={doc.isActive ? 'success' : 'neutral'}>
                {busy ? 'Saving…' : doc.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          );
        },
      },
      {
        id: 'updatedAt',
        header: 'Updated',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatIst(row.original.updatedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(row.original)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busyMap, onEdit],
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) {
    return (
      <Card className="p-8">
        <div className="mx-auto max-w-md">
          <BikeLoader slogan="Loading document rules…" />
        </div>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Files}
        title={hasActiveFilters ? 'No matching document types' : 'No document types configured yet'}
        description={
          hasActiveFilters
            ? 'Try adjusting your tab, status filter, or search query.'
            : 'Add your first KYC document requirement for drivers or vehicles.'
        }
        action={
          <Button size="sm" onClick={onCreateFirst}>
            <Plus className="h-4 w-4" />
            Add Document Type
          </Button>
        }
      />
    );
  }

  return (
    <>
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title="Deactivate Required Document?"
        description={`"${deactivateTarget?.name ?? ''}" is currently marked as required for KYC. Deactivating it will hide it from the driver app without deleting historical submissions.`}
        confirmLabel="Deactivate"
        variant="destructive"
        loading={
          deactivateTarget
            ? Boolean(busyMap[`${deactivateTarget.id}:is_active`])
            : false
        }
        onConfirm={async () => {
          if (!deactivateTarget) return;
          const target = deactivateTarget;
          setDeactivateTarget(null);
          await runRowToggle(target, 'is_active', false);
        }}
      />
    </>
  );
}
