'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, RefreshCw, Pencil, Power } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { LANGUAGES, type ActivationStatus, type Language } from '@/lib/api-types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CopyableId } from '@/components/shared/copyable-id';
import { Button } from '@/components/ui/button';
import { Input, Label, NativeSelect } from '@/components/ui/inputs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CityDto {
  id: string;
  countryCode: string;
  stateCode: string;
  cityCode: string;
  name: string;
  localNames: { en?: string; hi?: string; gu?: string };
  supportedLanguages: Language[];
  status: ActivationStatus;
  createdAt: string;
  updatedAt: string;
}

export function CitiesPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const statusFilter = searchParams.get('status') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CityDto | null>(null);
  const [statusTarget, setStatusTarget] = useState<CityDto | null>(null);

  // Create form state
  const [countryCode, setCountryCode] = useState('IN');
  const [stateCode, setStateCode] = useState('GJ');
  const [cityCode, setCityCode] = useState('');
  const [name, setName] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [nameGu, setNameGu] = useState('');
  const [selectedLangs, setSelectedLangs] = useState<Language[]>(['en', 'hi', 'gu']);
  const [initialStatus, setInitialStatus] = useState<ActivationStatus>('inactive');

  const updateUrl = (next: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? statusFilter;
    if (s) params.set('status', s);
    params.set('page', String(next.page ?? 1));
    router.replace(`/cities?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['cities', statusFilter, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('cities', {
        query: { status: statusFilter || undefined, page, limit: 20 },
      });
      return normalizePaginatedResponse<CityDto>(raw);
    },
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['cities'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi<CityDto>('cities', {
        method: 'POST',
        body: {
          countryCode: countryCode.trim().toUpperCase(),
          stateCode: stateCode.trim().toUpperCase(),
          cityCode: cityCode.trim().toUpperCase(),
          name: name.trim(),
          localNames: {
            ...(name.trim() ? { en: name.trim() } : {}),
            ...(nameHi.trim() ? { hi: nameHi.trim() } : {}),
            ...(nameGu.trim() ? { gu: nameGu.trim() } : {}),
          },
          supportedLanguages: selectedLangs.length > 0 ? selectedLangs : ['en'],
          status: initialStatus,
        },
      }),
    onSuccess: async () => {
      toast.success('City created.');
      setCreateOpen(false);
      setCityCode('');
      setName('');
      setNameHi('');
      setNameGu('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editTarget) throw new Error('No city selected');
      return adminApi<CityDto>(`cities/${editTarget.id}`, {
        method: 'PUT',
        body: {
          name: name.trim(),
          localNames: {
            ...(name.trim() ? { en: name.trim() } : {}),
            ...(nameHi.trim() ? { hi: nameHi.trim() } : {}),
            ...(nameGu.trim() ? { gu: nameGu.trim() } : {}),
          },
          supportedLanguages: selectedLangs.length > 0 ? selectedLangs : ['en'],
        },
      });
    },
    onSuccess: async () => {
      toast.success('City updated.');
      setEditTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (city: CityDto) =>
      adminApi<CityDto>(`cities/${city.id}/status`, {
        method: 'PUT',
        body: { status: city.status === 'active' ? 'inactive' : 'active' },
      }),
    onSuccess: async (updated) => {
      toast.success(`City is now ${updated.status}.`);
      setStatusTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleLang = (lang: Language) => {
    setSelectedLangs((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((l) => l !== lang)
          : prev
        : [...prev, lang],
    );
  };

  const openCreate = () => {
    setCountryCode('IN');
    setStateCode('GJ');
    setCityCode('');
    setName('');
    setNameHi('');
    setNameGu('');
    setSelectedLangs(['en', 'hi', 'gu']);
    setInitialStatus('inactive');
    setCreateOpen(true);
  };

  const openEdit = (city: CityDto) => {
    setName(city.name);
    setNameHi(city.localNames?.hi ?? '');
    setNameGu(city.localNames?.gu ?? '');
    setSelectedLangs(city.supportedLanguages?.length ? city.supportedLanguages : ['en']);
    setEditTarget(city);
  };

  const columns = useMemo<ColumnDef<CityDto, unknown>[]>(
    () => [
      {
        header: 'City',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.countryCode} / {row.original.stateCode} / {row.original.cityCode}
            </p>
          </div>
        ),
      },
      {
        header: 'City ID',
        cell: ({ row }) => <CopyableId id={row.original.id} />,
      },
      {
        header: 'Languages',
        cell: ({ row }) => (
          <span className="text-xs uppercase text-muted-foreground">
            {row.original.supportedLanguages.join(', ')}
          </span>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => openEdit(row.original)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant={row.original.status === 'active' ? 'destructive' : 'success'}
              size="sm"
              onClick={() => setStatusTarget(row.original)}
            >
              <Power className="h-3.5 w-3.5" />
              {row.original.status === 'active' ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cities Catalog"
        description="Manage operating cities, localized names, languages, and active status."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Add City
            </Button>
          </>
        }
      />

      <div className="flex gap-2">
        {(['', 'active', 'inactive'] as const).map((s) => (
          <Button
            key={s || 'all'}
            size="sm"
            variant={statusFilter === s ? 'default' : 'outline'}
            onClick={() => updateUrl({ status: s, page: 1 })}
          >
            {s === '' ? 'All' : s === 'active' ? 'Active' : 'Inactive'}
          </Button>
        ))}
      </div>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle="No cities found"
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ page: nextPage })}
        />
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create City</DialogTitle>
            <DialogDescription>Codes are uppercase and immutable after creation.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Country Code</Label>
              <Input value={countryCode} onChange={(e) => setCountryCode(e.target.value)} maxLength={2} />
            </div>
            <div className="space-y-1.5">
              <Label>State Code</Label>
              <Input value={stateCode} onChange={(e) => setStateCode(e.target.value)} maxLength={4} />
            </div>
            <div className="space-y-1.5">
              <Label>City Code</Label>
              <Input placeholder="SURAT" value={cityCode} onChange={(e) => setCityCode(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Initial Status</Label>
              <NativeSelect
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as ActivationStatus)}
              >
                <option value="inactive">Inactive</option>
                <option value="active">Active</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>City Name (English) *</Label>
              <Input placeholder="Surat" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Hindi Name (optional)</Label>
              <Input placeholder="सूरत" value={nameHi} onChange={(e) => setNameHi(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Gujarati Name (optional)</Label>
              <Input placeholder="સુરત" value={nameGu} onChange={(e) => setNameGu(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Supported Languages</Label>
              <div className="flex gap-2">
                {LANGUAGES.map((lang) => (
                  <Button
                    key={lang}
                    type="button"
                    size="sm"
                    variant={selectedLangs.includes(lang) ? 'default' : 'outline'}
                    onClick={() => toggleLang(lang)}
                  >
                    {lang.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!cityCode.trim() || !name.trim() || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Creating…' : 'Create City'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {editTarget?.name}</DialogTitle>
            <DialogDescription>Update display names and supported languages.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>City Name (English) *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Hindi Name</Label>
              <Input value={nameHi} onChange={(e) => setNameHi(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Gujarati Name</Label>
              <Input value={nameGu} onChange={(e) => setNameGu(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Supported Languages</Label>
              <div className="flex gap-2">
                {LANGUAGES.map((lang) => (
                  <Button
                    key={lang}
                    type="button"
                    size="sm"
                    variant={selectedLangs.includes(lang) ? 'default' : 'outline'}
                    onClick={() => toggleLang(lang)}
                  >
                    {lang.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button
              disabled={!name.trim() || updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
            >
              {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={`${statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'} City`}
        description={`Set "${statusTarget?.name ?? ''}" to ${statusTarget?.status === 'active' ? 'inactive' : 'active'}?`}
        confirmLabel={statusTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        variant={statusTarget?.status === 'active' ? 'destructive' : 'success'}
        loading={toggleStatusMutation.isPending}
        onConfirm={() => {
          if (statusTarget) toggleStatusMutation.mutate(statusTarget);
        }}
      />
    </div>
  );
}
