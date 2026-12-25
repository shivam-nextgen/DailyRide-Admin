'use client';

import { useMemo, useState } from 'react';
import {
  Plus,
  RefreshCw,
  Search,
  Files,
  UserCheck,
  Car,
  ShieldCheck,
} from 'lucide-react';
import type {
  AdminDocumentType,
  DocumentAppliesTo,
} from '@/lib/api/document-types';
import { useDocumentTypesList } from '@/hooks/use-document-types';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/inputs';
import { Skeleton } from '@/components/ui/table';
import { DocumentTypesTable } from '@/components/document-types/document-types-table';
import { DocumentTypeDialog } from '@/components/document-types/document-type-dialog';

type TabFilter = 'all' | DocumentAppliesTo;
type StatusFilter = 'all' | 'active' | 'inactive';

function KpiSummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
  isLoading,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'neutral' | 'sky' | 'amber' | 'emerald';
  isLoading: boolean;
}) {
  const toneClass = {
    neutral: 'bg-muted text-foreground',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  }[tone];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent className="space-y-1">
        {isLoading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <div className="text-2xl font-bold tracking-tight">{value}</div>
        )}
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

export default function DocumentTypesPage() {
  const [tab, setTab] = useState<TabFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'create' | 'edit'>('create');
  const [editingDoc, setEditingDoc] = useState<AdminDocumentType | null>(null);

  const queryFilter = useMemo(
    () => ({
      appliesTo: tab === 'all' ? undefined : tab,
      isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    }),
    [tab, statusFilter],
  );

  // Filtered query drives the table and satisfies exact TanStack Query key contract.
  const listQuery = useDocumentTypesList(queryFilter);
  // Unfiltered query keeps tab & KPI counts accurate regardless of active filters.
  const summaryQuery = useDocumentTypesList({});

  const counts = useMemo(() => {
    const allItems = summaryQuery.data ?? [];
    const driverItems = allItems.filter((item) => item.appliesTo === 'driver');
    const vehicleItems = allItems.filter((item) => item.appliesTo === 'vehicle');
    return {
      total: allItems.length,
      driverTotal: driverItems.length,
      driverActive: driverItems.filter((item) => item.isActive).length,
      vehicleTotal: vehicleItems.length,
      vehicleActive: vehicleItems.filter((item) => item.isActive).length,
      required: allItems.filter((item) => item.isRequired).length,
    };
  }, [summaryQuery.data]);

  const filteredItems = useMemo(() => {
    const items = listQuery.data ?? [];
    const needle = search.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.code.toLowerCase().includes(needle),
    );
  }, [listQuery.data, search]);

  const openCreateDialog = () => {
    setDialogMode('create');
    setEditingDoc(null);
    setDialogOpen(true);
  };

  const openEditDialog = (doc: AdminDocumentType) => {
    setDialogMode('edit');
    setEditingDoc(doc);
    setDialogOpen(true);
  };

  const defaultAppliesTo: DocumentAppliesTo = tab === 'vehicle' ? 'vehicle' : 'driver';
  const hasActiveFilters =
    tab !== 'all' || statusFilter !== 'all' || search.trim().length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Types"
        description="Configure which KYC documents drivers must upload for their profile and each vehicle. Changes apply immediately in the driver app."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void listQuery.refetch();
                void summaryQuery.refetch();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Add Document Type
            </Button>
          </>
        }
      />

      {/* KPI Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiSummaryCard
          title="Total Document Types"
          value={counts.total}
          subtitle="Configured across driver & vehicle"
          icon={Files}
          tone="neutral"
          isLoading={summaryQuery.isLoading}
        />
        <KpiSummaryCard
          title="Driver Documents"
          value={`${counts.driverActive} / ${counts.driverTotal}`}
          subtitle="Active / total profile docs"
          icon={UserCheck}
          tone="sky"
          isLoading={summaryQuery.isLoading}
        />
        <KpiSummaryCard
          title="Vehicle Documents"
          value={`${counts.vehicleActive} / ${counts.vehicleTotal}`}
          subtitle="Active / total vehicle docs"
          icon={Car}
          tone="amber"
          isLoading={summaryQuery.isLoading}
        />
        <KpiSummaryCard
          title="Required Documents"
          value={counts.required}
          subtitle="Mandatory for KYC approval"
          icon={ShieldCheck}
          tone="emerald"
          isLoading={summaryQuery.isLoading}
        />
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
          {(
            [
              { key: 'all' as const, label: 'All', count: counts.total },
              { key: 'driver' as const, label: 'Driver Documents', count: counts.driverTotal },
              { key: 'vehicle' as const, label: 'Vehicle Documents', count: counts.vehicleTotal },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search name or code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
              aria-label="Search document types"
            />
          </div>

          <NativeSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="sm:w-40"
            aria-label="Filter by active status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </NativeSelect>
        </div>
      </div>

      {/* Table / Error */}
      {listQuery.error ? (
        <ErrorBanner
          error={listQuery.error}
          onRetry={() => {
            void listQuery.refetch();
            void summaryQuery.refetch();
          }}
        />
      ) : (
        <DocumentTypesTable
          items={filteredItems}
          isLoading={listQuery.isLoading}
          hasActiveFilters={hasActiveFilters}
          onEdit={openEditDialog}
          onCreateFirst={openCreateDialog}
        />
      )}

      <DocumentTypeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        mode={dialogMode}
        initialDoc={editingDoc}
        defaultAppliesTo={defaultAppliesTo}
      />
    </div>
  );
}
