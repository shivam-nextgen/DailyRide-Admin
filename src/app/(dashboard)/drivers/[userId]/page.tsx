'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  History,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { formatPaiseToInr } from '@/lib/format';
import type { RejectReasonFormValues } from '@/lib/validators';
import type { DriverDetailResponse, ReviewDocumentItem } from '@/features/drivers/types';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ReasonModal } from '@/components/shared/reason-modal';
import { SuspendReasonModal } from '@/components/shared/suspend-reason-modal';
import { CopyableId } from '@/components/shared/copyable-id';
import { DocumentPreviewCard } from '@/components/shared/document-preview-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BikeLoader } from '@/components/shared/bike-loader';

function getInitials(name: string | null): string {
  if (!name) return 'DR';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'DR';
}

export default function DriverDetailPage() {
  const params = useParams<{ userId: string }>();
  const userId = params.userId;
  const queryClient = useQueryClient();

  const [confirmApproveDriver, setConfirmApproveDriver] = useState(false);
  const [rejectDriverOpen, setRejectDriverOpen] = useState(false);
  const [suspendDriverOpen, setSuspendDriverOpen] = useState(false);
  const [reactivateDriverOpen, setReactivateDriverOpen] = useState(false);
  const [approveDocTarget, setApproveDocTarget] = useState<ReviewDocumentItem | null>(null);
  const [rejectDocTarget, setRejectDocTarget] = useState<ReviewDocumentItem | null>(null);

  const detailQuery = useQuery({
    queryKey: ['driver-detail', userId],
    queryFn: () => adminApi<DriverDetailResponse>(`drivers/${userId}`),
    enabled: Boolean(userId),
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['drivers'] }),
      queryClient.invalidateQueries({ queryKey: ['driver-detail', userId] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'drivers'] }),
    ]);
  };

  const approveDriverMutation = useMutation({
    mutationFn: () => adminApi(`drivers/${userId}/approve`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Driver approved.');
      setConfirmApproveDriver(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const rejectDriverMutation = useMutation({
    mutationFn: (body: RejectReasonFormValues) =>
      adminApi(`drivers/${userId}/reject`, { method: 'POST', body }),
    onSuccess: async () => {
      toast.success('Driver rejected.');
      setRejectDriverOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const suspendDriverMutation = useMutation({
    mutationFn: (reason: string) =>
      adminApi(`drivers/${userId}/suspend`, { method: 'POST', body: { reason } }),
    onSuccess: async () => {
      toast.success('Driver suspended.');
      setSuspendDriverOpen(false);
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const reactivateDriverMutation = useMutation({
    mutationFn: () => adminApi(`drivers/${userId}/reactivate`, { method: 'POST' }),
    onSuccess: async () => {
      toast.success('Driver reactivated.');
      setReactivateDriverOpen(false);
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

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/drivers">
            <ArrowLeft className="h-4 w-4" />
            Back to Drivers
          </Link>
        </Button>
      </div>

      <PageHeader
        title={detail?.user.name ?? 'Driver KYC Review'}
        description="Review profile photo, identity documents, OCR extraction comparisons, and account lifecycle."
        actions={
          <>
            {detail ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/audit-logs?entity=driver_profile&entity_id=${detail.profile.id}`}>
                  <History className="h-3.5 w-3.5" />
                  View Audit History
                </Link>
              </Button>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => void detailQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </>
        }
      />

      {detailQuery.isLoading ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md">
            <BikeLoader slogan="Loading driver KYC profile…" />
          </div>
        </Card>
      ) : detailQuery.error ? (
        <ErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
      ) : detail ? (
        <>
          <Card>
            <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start">
              {/* Profile photo or fallback initials */}
              <div className="shrink-0">
                {detail.user.profilePhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={detail.user.profilePhotoUrl}
                    alt={detail.user.name ?? 'Driver'}
                    className="h-20 w-20 rounded-full border object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border bg-muted text-xl font-semibold text-muted-foreground">
                    {getInitials(detail.user.name)}
                  </div>
                )}
              </div>

              <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                  <p className="text-xs text-muted-foreground">Language</p>
                  <p className="text-sm uppercase">{detail.user.language}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">User ID</p>
                  <CopyableId id={detail.user.id} />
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
                  <p className="text-sm font-medium">{detail.profile.cancellationStrikeCount}</p>
                </div>
              </div>
            </CardContent>

            {detail.profile.rejectionReason ? (
              <div className="mx-5 mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
                <p className="font-semibold">
                  Reason ({detail.profile.rejectionReasonCode ?? 'N/A'})
                </p>
                <p className="mt-0.5">{detail.profile.rejectionReason}</p>
              </div>
            ) : null}

            {/* Lifecycle Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5">
              {detail.profile.kycStatus === 'pending' ? (
                <>
                  <Button variant="destructive" size="sm" onClick={() => setRejectDriverOpen(true)}>
                    <XCircle className="h-4 w-4" />
                    Reject Driver
                  </Button>
                  <Button variant="success" size="sm" onClick={() => setConfirmApproveDriver(true)}>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Driver
                  </Button>
                </>
              ) : null}

              {detail.profile.kycStatus === 'approved' ? (
                <Button variant="destructive" size="sm" onClick={() => setSuspendDriverOpen(true)}>
                  <Ban className="h-4 w-4" />
                  Suspend Driver
                </Button>
              ) : null}

              {detail.profile.kycStatus === 'suspended' ? (
                <Button variant="success" size="sm" onClick={() => setReactivateDriverOpen(true)}>
                  <RotateCcw className="h-4 w-4" />
                  Reactivate Driver
                </Button>
              ) : null}
            </div>
          </Card>

          <div className="space-y-4">
            <h3 className="text-base font-semibold">
              Uploaded Documents ({detail.documents.length})
            </h3>
            {detail.documents.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  No documents uploaded yet.
                </CardContent>
              </Card>
            ) : (
              detail.documents.map((doc) => (
                <DocumentPreviewCard
                  key={doc.id}
                  doc={doc}
                  onApprove={(d) => setApproveDocTarget(d)}
                  onReject={(d) => setRejectDocTarget(d)}
                />
              ))
            )}
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmApproveDriver}
        onOpenChange={setConfirmApproveDriver}
        title="Approve Driver KYC"
        description="Approving this driver allows them to publish rides once they have an approved vehicle. Backend verifies all required documents are approved and unexpired."
        confirmLabel="Approve Driver"
        variant="success"
        loading={approveDriverMutation.isPending}
        onConfirm={() => approveDriverMutation.mutate()}
      />

      <ReasonModal
        open={rejectDriverOpen}
        onOpenChange={setRejectDriverOpen}
        title="Reject Driver KYC"
        description="Choose a reason code and optional note."
        confirmLabel="Reject Driver"
        loading={rejectDriverMutation.isPending}
        onSubmit={(body) => rejectDriverMutation.mutate(body)}
      />

      <SuspendReasonModal
        open={suspendDriverOpen}
        onOpenChange={setSuspendDriverOpen}
        title="Suspend Driver"
        description="Suspending this driver immediately prevents them from accepting or publishing rides."
        confirmLabel="Suspend Driver"
        loading={suspendDriverMutation.isPending}
        onConfirm={(reason) => suspendDriverMutation.mutate(reason)}
      />

      <ConfirmDialog
        open={reactivateDriverOpen}
        onOpenChange={setReactivateDriverOpen}
        title="Reactivate Driver"
        description="Restore this suspended driver back to approved status?"
        confirmLabel="Reactivate Driver"
        variant="success"
        loading={reactivateDriverMutation.isPending}
        onConfirm={() => reactivateDriverMutation.mutate()}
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
