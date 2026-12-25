'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  XCircle,
} from 'lucide-react';
import type { ReviewDocumentItem } from '@/features/drivers/types';
import { formatIst, humanizeEnum } from '@/lib/format';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

function isPdfUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.toLowerCase().endsWith('.pdf')) return true;
    const contentType = parsed.searchParams.get('response-content-type') ?? '';
    return contentType.toLowerCase().includes('pdf');
  } catch {
    return url.toLowerCase().includes('.pdf');
  }
}

function ocrBadgeVariant(status: string): BadgeProps['variant'] {
  switch (status) {
    case 'completed':
      return 'info'; // Never green/approved — OCR completion is NOT approval.
    case 'mismatch':
    case 'failed':
      return 'danger';
    case 'queued':
    case 'processing':
      return 'warning';
    default:
      return 'neutral';
  }
}

function ocrLabel(status: string): string {
  switch (status) {
    case 'completed':
      return 'OCR Completed (Review Required)';
    case 'mismatch':
      return 'OCR Mismatch';
    case 'failed':
      return 'OCR Failed';
    case 'processing':
      return 'OCR Processing';
    case 'queued':
      return 'OCR Queued';
    default:
      return 'OCR Not Started';
  }
}

function formatComparisonRows(doc: ReviewDocumentItem) {
  const extracted = doc.ocrExtracted ?? {};
  const corrections = doc.driverCorrections ?? {};

  const rows: Array<{
    label: string;
    stored: string;
    ocr: string;
    correction: string;
  }> = [];

  const pushIfAny = (label: string, stored: string | null | undefined, ocr: string | undefined, corrKey?: string) => {
    const corrVal = corrKey ? corrections[corrKey] : undefined;
    if (!stored && !ocr && !corrVal) return;
    rows.push({
      label,
      stored: stored ?? '—',
      ocr: ocr ?? '—',
      correction: corrVal ?? '—',
    });
  };

  pushIfAny('Document Number', doc.documentNumber, extracted.documentNumber ?? extracted.maskedIdNumber, 'documentNumber');
  pushIfAny('Expiry / Valid Until', doc.expiryDate, extracted.expiryDate ?? extracted.validUntilDate, 'expiryDate');
  pushIfAny('Holder / Owner Name', undefined, extracted.holderName ?? extracted.ownerName, 'holderName');
  pushIfAny('Date of Birth', undefined, extracted.dob, 'dob');
  pushIfAny('Plate Number', undefined, extracted.plateNumber, 'plateNumber');
  pushIfAny('Policy / Cert No.', undefined, extracted.policyNumber ?? extracted.certificateNumber);
  pushIfAny('Insurer / Class', undefined, extracted.insurerName ?? extracted.vehicleClass);

  // Include any remaining driverCorrections keys not yet shown.
  const shownKeys = new Set(['documentNumber', 'expiryDate', 'holderName', 'dob', 'plateNumber']);
  for (const [k, v] of Object.entries(corrections)) {
    if (!shownKeys.has(k) && v) {
      rows.push({ label: humanizeEnum(k), stored: '—', ocr: '—', correction: v });
    }
  }

  return rows;
}

export function DocumentPreviewCard({
  doc,
  requirementBadge,
  submittedPlateNumber,
  onApprove,
  onReject,
}: {
  doc: ReviewDocumentItem;
  requirementBadge?: 'mandatory' | 'optional';
  submittedPlateNumber?: string;
  onApprove?: (doc: ReviewDocumentItem) => void;
  onReject?: (doc: ReviewDocumentItem) => void;
}) {
  const [previewTarget, setPreviewTarget] = useState<{ label: string; url: string } | null>(null);

  const ocrStatus = doc.ocrStatus ?? 'not_started';
  const confidencePct =
    typeof doc.ocrConfidence === 'number' ? Math.round(doc.ocrConfidence * 100) : null;
  const flags = doc.ocrMismatchFlags ?? [];
  const hasPlateIssue = flags.includes('PLATE_MISMATCH') || flags.includes('PLATE_UNREADABLE');
  const comparisonRows = formatComparisonRows(doc);

  return (
    <>
      <Card>
        <CardContent className="space-y-4 p-4">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  {doc.documentTypeName}
                </p>
                {requirementBadge === 'mandatory' ? (
                  <Badge variant="danger" className="text-[10px]">
                    Mandatory
                  </Badge>
                ) : requirementBadge === 'optional' ? (
                  <Badge variant="neutral" className="text-[10px]">
                    Optional
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono">{doc.documentTypeCode}</span> · Uploaded{' '}
                {formatIst(doc.uploadedAt)} · Link expires in {doc.urlExpiresInSeconds}s
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={doc.status} />
              <Badge variant={ocrBadgeVariant(ocrStatus)}>{ocrLabel(ocrStatus)}</Badge>
            </div>
          </div>

          {/* OCR Meta Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Scan:</span>
            <StatusBadge status={doc.scan.status} />
            {confidencePct !== null ? (
              <Badge variant={confidencePct < 75 ? 'warning' : 'info'}>
                OCR Confidence: {confidencePct}%
              </Badge>
            ) : null}
            {doc.ocrProvider ? (
              <Badge variant={doc.ocrProvider === 'mock' ? 'warning' : 'neutral'}>
                Provider: {doc.ocrProvider}
                {doc.ocrProvider === 'mock' ? ' (simulated)' : ''}
              </Badge>
            ) : null}
          </div>

          {flags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Flags:
              </span>
              {flags.map((flag) => (
                <Badge key={flag} variant="danger" className="font-mono text-[10px]">
                  {flag}
                </Badge>
              ))}
            </div>
          ) : null}

          {/* Plate Comparison Callout (Vehicle docs) */}
          {submittedPlateNumber &&
          (doc.ocrExtracted?.plateNumber || hasPlateIssue) ? (
            <div
              className={`grid gap-3 rounded-md border p-3 text-xs sm:grid-cols-2 ${
                hasPlateIssue
                  ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200'
                  : 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200'
              }`}
            >
              <div>
                <p className="text-[11px] opacity-80">Submitted Plate</p>
                <p className="font-mono text-sm font-bold">{submittedPlateNumber}</p>
              </div>
              <div>
                <p className="text-[11px] opacity-80">OCR Extracted Plate</p>
                <p className="font-mono text-sm font-bold">
                  {doc.ocrExtracted?.plateNumber ?? 'Unreadable'}
                </p>
              </div>
            </div>
          ) : null}

          {/* Side-by-side comparison table */}
          {comparisonRows.length > 0 ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                      Field
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                      Submitted / Stored
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                      OCR Extracted
                    </th>
                    <th className="px-3 py-2 text-left font-semibold text-muted-foreground">
                      Driver Corrections
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {comparisonRows.map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 font-medium">{row.label}</td>
                      <td className="px-3 py-2 font-mono">{row.stored}</td>
                      <td className="px-3 py-2 font-mono">{row.ocr}</td>
                      <td className="px-3 py-2 font-mono">{row.correction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {doc.rejectionReason ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              Rejected ({doc.rejectionReasonCode ?? 'N/A'}): {doc.rejectionReason}
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewTarget({ label: `${doc.documentTypeName} — Front`, url: doc.frontUrl })}
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Front
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <a href={doc.frontUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  {isPdfUrl(doc.frontUrl) ? 'Open PDF' : 'Open Front'}
                </a>
              </Button>
              {doc.backUrl ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setPreviewTarget({
                        label: `${doc.documentTypeName} — Back`,
                        url: doc.backUrl as string,
                      })
                    }
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview Back
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <a href={doc.backUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                      {isPdfUrl(doc.backUrl) ? 'Open Back PDF' : 'Open Back'}
                    </a>
                  </Button>
                </>
              ) : null}
            </div>

            {doc.status === 'pending' && onApprove && onReject ? (
              <div className="flex gap-2">
                <Button size="sm" variant="success" onClick={() => onApprove(doc)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => onReject(doc)}>
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Signed Image / PDF Preview Modal */}
      <Dialog
        open={Boolean(previewTarget)}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      >
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{previewTarget?.label ?? 'Document Preview'}</DialogTitle>
            <DialogDescription>
              Signed URL expires after {doc.urlExpiresInSeconds} seconds.
            </DialogDescription>
          </DialogHeader>
          {previewTarget ? (
            <div className="space-y-3">
              {isPdfUrl(previewTarget.url) ? (
                <iframe
                  src={previewTarget.url}
                  title={previewTarget.label}
                  className="h-[70vh] w-full rounded-md border bg-muted"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewTarget.url}
                  alt={previewTarget.label}
                  className="mx-auto max-h-[70vh] rounded-md border object-contain"
                />
              )}
              <div className="flex justify-end">
                <Button variant="outline" size="sm" asChild>
                  <a href={previewTarget.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in new tab
                  </a>
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
