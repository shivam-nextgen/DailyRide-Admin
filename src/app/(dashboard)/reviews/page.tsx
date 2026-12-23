'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { ApiClientError } from '@/lib/api-types';
import { formatIst } from '@/lib/format';
import { objectIdSchema } from '@/lib/validators';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/inputs';

const moderateSchema = z.object({
  reviewId: objectIdSchema,
  decision: z.enum(['visible', 'hidden']),
  reason: z.string().trim().max(300, 'Max 300 characters').optional(),
});

type ModerateFormValues = z.infer<typeof moderateSchema>;

interface ReviewDto {
  id: string;
  bookingId: string;
  rideId: string;
  reviewerId: string;
  revieweeId: string;
  direction: string;
  rating: number;
  comment: string | null;
  tags: string[];
  moderationStatus: string;
  createdAt: string;
}

export default function ReviewsPage() {
  const [pendingValues, setPendingValues] = useState<ModerateFormValues | null>(null);
  const [result, setResult] = useState<ReviewDto | null>(null);
  const [error, setError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ModerateFormValues>({
    resolver: zodResolver(moderateSchema),
    defaultValues: { reviewId: '', decision: 'hidden', reason: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: ModerateFormValues) =>
      adminApi<ReviewDto>(`reviews/${values.reviewId}/moderate`, {
        method: 'PUT',
        body: {
          decision: values.decision,
          ...(values.reason?.trim() ? { reason: values.reason.trim() } : {}),
        },
      }),
    onSuccess: (data) => {
      setResult(data);
      setError(null);
      setPendingValues(null);
      toast.success(`Review marked as ${data.moderationStatus}.`);
    },
    onError: (err) => {
      setPendingValues(null);
      setError(err);
      if (err instanceof ApiClientError && err.status === 409) {
        toast.error('Review was already moderated by another admin.');
      } else {
        toast.error(err.message);
      }
    },
  });

  const onSubmit = handleSubmit((values) => {
    setPendingValues(values);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review Moderation"
        description="Hide or restore a ride review by its Review ID. Listing all reviews is not yet available in the backend API."
      />

      {error ? <ErrorBanner error={error} /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Moderate Review</CardTitle>
            <CardDescription>
              Calls <code className="font-mono text-xs">PUT /admin/reviews/:reviewId/moderate</code>.
              Handles concurrent updates (<code className="font-mono text-xs">409 CONFLICT</code>).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reviewId">Review ID</Label>
                <Input
                  id="reviewId"
                  placeholder="24-character hex ObjectId"
                  className="font-mono"
                  {...register('reviewId')}
                />
                {errors.reviewId ? (
                  <p className="text-xs text-red-600">{errors.reviewId.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision">Moderation Decision</Label>
                <NativeSelect id="decision" {...register('decision')}>
                  <option value="hidden">Hidden (remove from public view)</option>
                  <option value="visible">Visible (restore publicly)</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Textarea
                  id="reason"
                  placeholder="Abusive language, spam, irrelevant content, etc."
                  maxLength={300}
                  {...register('reason')}
                />
                {errors.reason ? (
                  <p className="text-xs text-red-600">{errors.reason.message}</p>
                ) : null}
              </div>

              <Button type="submit" disabled={mutation.isPending}>
                <ShieldCheck className="h-4 w-4" />
                Apply Moderation
              </Button>
            </form>
          </CardContent>
        </Card>

        {result ? (
          <Card>
            <CardHeader>
              <CardTitle>Last Moderated Review</CardTitle>
              <CardDescription>Updated record returned by backend.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-muted-foreground">{result.id}</span>
                <StatusBadge status={result.moderationStatus} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <span className="text-muted-foreground">Rating</span>
                <span className="font-medium">{result.rating} / 5</span>
                <span className="text-muted-foreground">Direction</span>
                <span>{result.direction}</span>
                <span className="text-muted-foreground">Booking ID</span>
                <span className="font-mono">{result.bookingId}</span>
                <span className="text-muted-foreground">Created</span>
                <span>{formatIst(result.createdAt)}</span>
              </div>
              <div className="rounded-md bg-muted p-3 text-xs">
                {result.comment ?? 'No comment text'}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(pendingValues)}
        onOpenChange={(open) => {
          if (!open) setPendingValues(null);
        }}
        title="Confirm Review Moderation"
        description={`Mark review ${pendingValues?.reviewId ?? ''} as "${pendingValues?.decision ?? ''}"?`}
        confirmLabel="Confirm"
        variant={pendingValues?.decision === 'hidden' ? 'destructive' : 'success'}
        loading={mutation.isPending}
        onConfirm={() => {
          if (pendingValues) mutation.mutate(pendingValues);
        }}
      />
    </div>
  );
}
