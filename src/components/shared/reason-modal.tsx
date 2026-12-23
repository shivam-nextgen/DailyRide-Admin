'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label, NativeSelect, Textarea } from '@/components/ui/inputs';
import { REVIEW_REASON_CODES, REVIEW_REASON_LABELS } from '@/lib/api-types';
import { rejectReasonSchema, type RejectReasonFormValues } from '@/lib/validators';

export function ReasonModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Reject',
  loading = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onSubmit: (values: RejectReasonFormValues) => void | Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<RejectReasonFormValues>({
    resolver: zodResolver(rejectReasonSchema),
    defaultValues: { reason_code: 'DOCUMENT_UNREADABLE', note: '' },
  });

  const reasonCode = watch('reason_code');

  useEffect(() => {
    if (open) {
      reset({ reason_code: 'DOCUMENT_UNREADABLE', note: '' });
    }
  }, [open, reset]);

  const submitHandler = handleSubmit(async (values) => {
    const cleanedNote = values.note?.trim();
    await onSubmit({
      reason_code: values.reason_code,
      ...(cleanedNote ? { note: cleanedNote } : {}),
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submitHandler} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reason_code">Reason Code</Label>
            <NativeSelect id="reason_code" {...register('reason_code')}>
              {REVIEW_REASON_CODES.map((code) => (
                <option key={code} value={code}>
                  {REVIEW_REASON_LABELS[code]}
                </option>
              ))}
            </NativeSelect>
            {errors.reason_code ? (
              <p className="text-xs text-red-600">{errors.reason_code.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason_note">
              Note {reasonCode === 'OTHER' ? <span className="text-red-600">*</span> : '(optional)'}
            </Label>
            <Textarea
              id="reason_note"
              placeholder={
                reasonCode === 'OTHER'
                  ? 'Provide a clear reason for the driver (no line breaks).'
                  : 'Optional additional context shown to the driver.'
              }
              maxLength={300}
              {...register('note')}
            />
            {errors.note ? (
              <p className="text-xs text-red-600">{errors.note.message}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Single-line plain text, max 300 characters.</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={loading}>
              {loading ? 'Submitting…' : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
