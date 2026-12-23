'use client';

import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, XCircle, ExternalLink, FileText, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst, formatPaiseToInr } from '@/lib/format';
import { KYC_STATUSES, type KycStatus } from '@/lib/api-types';
import type { RejectReasonFormValues } from '@/lib/validators';
import type { DriverDetailResponse, DriverListItem, ReviewDocumentItem } from './types';
import { PageHeader } from '@/components/shared/page-header';
import { DataTable } from '@/components/shared/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ReasonModal } from '@/components/shared/reason-modal';
import { CopyableId } from '@/components/shared/copyable-id';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/table';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from '@/components/ui/dialog';

export function DriversPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const statusParam = (searchParams.get('status') as KycStatus | null) ?? 'pending';
  const status: KycStatus = KYC_STATUSES.includes(statusParam) ? statusParam : 'pending';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [confirmApproveDriver, setConfirmApproveDriver] = useState(false);
  const [rejectDriverOpen, setRejectDriverOpen] = useState(false);
  const [approveDocTarget, setApproveDocTarget] = useState<ReviewDocumentItem | null>(null);
  const [rejectDocTarget, setRejectDocTarget] = useState<ReviewDocumentItem | null>(null);

  const updateUrl = (next: { status?: KycStatus; page?: number }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.status) params.set('status', next.status);
    params.set('page', String(next.page ?? 1));
    router.replace(`/drivers?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['drivers', status, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('drivers', { query: { status, page, limit: 20 } });
      return normalizePaginatedResponse<DriverListItem>(raw);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['driver-detail', selectedUserId],
    queryFn: () => adminApi<DriverDetailResponse>(`drivers/${selectedUserId}`),
    enabled: Boolean(selectedUserId),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['drivers'] }),
      queryClient.invalidateQueries({ queryKey: ['driver-detail', selectedUserId] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'drivers'] }),
    ]);
  };

  const approveDriverMutation = useMutation({
    mutationFn: (userId: string) =>
      adminApi(`drivers/${userId}/approve`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Driver approved.');
      setConfirmApproveDriver(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectDriverMutation = useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: RejectReasonFormValues }) =>
      adminApi(`drivers/${userId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Driver rejected.');
      setRejectDriverOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const approveDocMutation = useMutation({
    mutationFn: (docId: string) =>
      adminApi(`driver-documents/${docId}/approve`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Document approved.');
      setApproveDocTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectDocMutation = useMutation({
    mutationFn: ({ docId, body }: { docId: string; body: RejectReasonFormValues }) =>
      adminApi(`driver-documents/${docId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Document rejected.');
      setRejectDocTarget(null);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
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
          <Button
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedUserId(row.original.userId);
            }}
          >
            Review
          </Button>
        ),
      },
    ],
    [],
  );

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Drivers KYC Queue"
        description="Review driver profiles and uploaded KYC documents before approving onboarding."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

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

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          isLoading={listQuery.isLoading}
          emptyTitle={`No ${status} drivers`}
          emptyDescription="Drivers matching this KYC status will appear here."
          pagination={listQuery.data}
          onPageChange={(nextPage) => updateUrl({ status, page: nextPage })}
          onRowClick={(item) => setSelectedUserId(item.userId)}
        />
      )}

      <Dialog
        open={Boolean(selectedUserId)}
        onOpenChange={(open) => {
          if (!open) setSelectedUserId(null);
        }}
      >
        <SheetContent>
          <div className="border-b px-6 py-4 pr-12">
            <DialogHeader>
              <DialogTitle>Driver Review</DialogTitle>
              <DialogDescription>
                Verify every required document before approving this driver.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : detailQuery.error ? (
              <ErrorBanner
                error={detailQuery.error}
                onRetry={() => void detailQuery.refetch()}
              />
            ) : detail ? (
              <>
                <Card>
                  <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Name</p>
                      <p className="font-medium">{detail.user.name ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Mobile</p>
                      <p className="font-medium">{detail.user.mobile}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date of Birth</p>
                      <p className="text-sm">{detail.user.dob ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">KYC Status</p>
                      <StatusBadge status={detail.profile.kycStatus} className="mt-1" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Rides</p>
                      <p className="text-sm font-medium">{detail.profile.totalRides}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total Earnings</p>
                      <p className="text-sm font-medium">
                        {formatPaiseToInr(detail.profile.totalEarningsPaise)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Cancellation Strikes</p>
                      <p className="text-sm font-medium">
                        {detail.profile.cancellationStrikeCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Language</p>
                      <p className="text-sm uppercase">{detail.user.language}</p>
                    </div>
                    {detail.profile.rejectionReason ? (
                      <div className="sm:col-span-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                        <p className="font-semibold">
                          Rejection Reason ({detail.profile.rejectionReasonCode ?? 'N/A'})
                        </p>
                        <p className="mt-0.5">{detail.profile.rejectionReason}</p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold">
                      Uploaded Documents ({detail.documents.length})
                    </h4>
                  </div>

                  {detail.documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
                  ) : (
                    detail.documents.map((doc) => (
                      <Card key={doc.id}>
                        <CardContent className="space-y-3 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="flex items-center gap-1.5 text-sm font-semibold">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                {doc.documentTypeName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Code: {doc.documentTypeCode} · Uploaded {formatIst(doc.uploadedAt)}
                              </p>
                            </div>
                            <StatusBadge status={doc.status} />
                          </div>

                          <div className="grid gap-2 text-xs sm:grid-cols-3">
                            <div>
                              <span className="text-muted-foreground">Number: </span>
                              <span className="font-mono">{doc.documentNumber ?? '—'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Expiry: </span>
                              <span>{doc.expiryDate ?? '—'}</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Scan: </span>
                              <StatusBadge status={doc.scan.status} />
                            </div>
                          </div>

                          {doc.rejectionReason ? (
                            <p className="text-xs text-red-600 dark:text-red-400">
                              Rejected: {doc.rejectionReason}
                            </p>
                          ) : null}

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                            <div className="flex flex-wrap gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <a href={doc.frontUrl} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Front Image
                                </a>
                              </Button>
                              {doc.backUrl ? (
                                <Button variant="outline" size="sm" asChild>
                                  <a href={doc.backUrl} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Back Image
                                  </a>
                                </Button>
                              ) : null}
                            </div>

                            {doc.status === 'pending' ? (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="success"
                                  onClick={() => setApproveDocTarget(doc)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => setRejectDocTarget(doc)}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </>
            ) : null}
          </div>

          {detail ? (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card px-6 py-4">
              {detail.profile.kycStatus === 'pending' ? (
                <>
                  <Button
                    variant="destructive"
                    onClick={() => setRejectDriverOpen(true)}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Driver
                  </Button>
                  <Button
                    variant="success"
                    onClick={() => setConfirmApproveDriver(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Driver
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Driver status is <strong className="text-foreground">{detail.profile.kycStatus}</strong>.
                </p>
              )}
            </div>
          ) : null}
        </SheetContent>
      </Dialog>

      <ConfirmDialog
        open={confirmApproveDriver}
        onOpenChange={setConfirmApproveDriver}
        title="Approve Driver KYC"
        description="Approving this driver allows them to publish rides once they have an approved vehicle. Backend verifies all required documents are approved and unexpired."
        confirmLabel="Approve Driver"
        variant="success"
        loading={approveDriverMutation.isPending}
        onConfirm={() => {
          if (selectedUserId) approveDriverMutation.mutate(selectedUserId);
        }}
      />

      <ReasonModal
        open={rejectDriverOpen}
        onOpenChange={setRejectDriverOpen}
        title="Reject Driver KYC"
        description="Choose a reason code and optional note. This will be shown to the driver."
        confirmLabel="Reject Driver"
        loading={rejectDriverMutation.isPending}
        onSubmit={(body) => {
          if (selectedUserId) rejectDriverMutation.mutate({ userId: selectedUserId, body });
        }}
      />

      <ConfirmDialog
        open={Boolean(approveDocTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveDocTarget(null);
        }}
        title="Approve Document"
        description={`Mark "${approveDocTarget?.documentTypeName ?? 'document'}" as approved?`}
        confirmLabel="Approve Document"
        variant="success"
        loading={approveDocMutation.isPending}
        onConfirm={() => {
          if (approveDocTarget) approveDocMutation.mutate(approveDocTarget.id);
        }}
      />

      <ReasonModal
        open={Boolean(rejectDocTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectDocTarget(null);
        }}
        title={`Reject ${rejectDocTarget?.documentTypeName ?? 'Document'}`}
        description="Rejecting a document while the driver is pending review will also reject the driver application."
        confirmLabel="Reject Document"
        loading={rejectDocMutation.isPending}
        onSubmit={(body) => {
          if (rejectDocTarget) rejectDocMutation.mutate({ docId: rejectDocTarget.id, body });
        }}
      />
    </div>
  );
}
