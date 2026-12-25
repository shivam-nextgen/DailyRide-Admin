'use client';

import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Info } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-types';
import {
  buildUpdateDocumentTypePayload,
  createDocumentTypeFormSchema,
  type AdminDocumentType,
  type CreateDocumentTypeFormValues,
  type DocumentAppliesTo,
} from '@/lib/api/document-types';
import { useCreateDocumentType, useUpdateDocumentType } from '@/hooks/use-document-types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/inputs';
import { Switch } from '@/components/ui/switch';
import { ErrorBanner } from '@/components/shared/error-banner';

type FormFieldName = keyof CreateDocumentTypeFormValues;

const KNOWN_FIELDS = new Set<string>([
  'code',
  'name',
  'applies_to',
  'is_required',
  'has_expiry',
  'has_number',
  'is_active',
  'sort_order',
]);

interface DocumentTypeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialDoc?: AdminDocumentType | null;
  defaultAppliesTo?: DocumentAppliesTo;
}

export function DocumentTypeDialog({
  open,
  onOpenChange,
  mode,
  initialDoc = null,
  defaultAppliesTo = 'driver',
}: DocumentTypeDialogProps) {
  const createMutation = useCreateDocumentType();
  const updateMutation = useUpdateDocumentType();
  const [formError, setFormError] = useState<unknown>(null);

  const isEdit = mode === 'edit' && Boolean(initialDoc);
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<CreateDocumentTypeFormValues>({
    resolver: zodResolver(createDocumentTypeFormSchema),
    defaultValues: {
      code: '',
      name: '',
      applies_to: defaultAppliesTo,
      is_required: false,
      has_expiry: false,
      has_number: false,
      is_active: true,
      sort_order: 0,
    },
  });

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (isEdit && initialDoc) {
      reset({
        code: initialDoc.code,
        name: initialDoc.name,
        applies_to: initialDoc.appliesTo,
        is_required: initialDoc.isRequired,
        has_expiry: initialDoc.hasExpiry,
        has_number: initialDoc.hasNumber,
        is_active: initialDoc.isActive,
        sort_order: initialDoc.sortOrder,
      });
    } else {
      reset({
        code: '',
        name: '',
        applies_to: defaultAppliesTo,
        is_required: false,
        has_expiry: false,
        has_number: false,
        is_active: true,
        sort_order: 0,
      });
    }
  }, [open, isEdit, initialDoc, defaultAppliesTo, reset]);

  const watchedAppliesTo = watch('applies_to');
  const watchedHasNumber = watch('has_number');
  const watchedValues = watch();

  const hasChanges =
    !isEdit || !initialDoc
      ? true
      : Object.keys(
          buildUpdateDocumentTypePayload(initialDoc, {
            name: watchedValues.name ?? '',
            is_required: Boolean(watchedValues.is_required),
            has_expiry: Boolean(watchedValues.has_expiry),
            has_number: Boolean(watchedValues.has_number),
            is_active: Boolean(watchedValues.is_active),
            sort_order: Number(watchedValues.sort_order),
          }),
        ).length > 0;

  const applyServerValidationErrors = (err: ApiClientError) => {
    let mappedAny = false;
    for (const detail of err.errors) {
      if (detail.path && KNOWN_FIELDS.has(detail.path) && detail.message) {
        setError(detail.path as FormFieldName, {
          type: 'server',
          message: detail.message,
        });
        mappedAny = true;
      }
    }
    if (!mappedAny) {
      setFormError(err);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    if (isEdit && initialDoc) {
      const payload = buildUpdateDocumentTypePayload(initialDoc, {
        name: values.name,
        is_required: values.is_required,
        has_expiry: values.has_expiry,
        has_number: values.has_number,
        is_active: values.is_active,
        sort_order: values.sort_order,
      });

      if (Object.keys(payload).length === 0) {
        return;
      }

      try {
        await updateMutation.mutateAsync({ id: initialDoc.id, payload });
        toast.success(`Updated "${values.name.trim()}"`);
        onOpenChange(false);
      } catch (err) {
        if (err instanceof ApiClientError) {
          if (err.status === 422) {
            applyServerValidationErrors(err);
            return;
          }
          if (err.status === 403) {
            toast.error('You do not have permission to update document types.');
          }
        }
        setFormError(err);
      }
      return;
    }

    try {
      const created = await createMutation.mutateAsync({
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        applies_to: values.applies_to,
        is_required: values.is_required,
        has_expiry: values.has_expiry,
        has_number: values.has_number,
        is_active: values.is_active,
        sort_order: values.sort_order,
      });
      toast.success(`Created document type "${created.name}"`);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setError('code', {
            type: 'server',
            message: 'A document type with this code already exists',
          });
          return;
        }
        if (err.status === 422) {
          applyServerValidationErrors(err);
          return;
        }
        if (err.status === 403) {
          toast.error('You do not have permission to create document types.');
        }
      }
      setFormError(err);
    }
  });

  const codeField = register('code', {
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      event.target.value = event.target.value.toUpperCase();
    },
    onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
      event.target.value = event.target.value.trim().toUpperCase();
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Document Type' : 'Add Document Type'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update display settings and upload requirements. Code and target cannot be changed after creation.'
              : 'Define a new KYC document requirement for driver profiles or vehicles.'}
          </DialogDescription>
        </DialogHeader>

        {formError ? <ErrorBanner error={formError} /> : null}

        <form onSubmit={onSubmit} className="space-y-5">
          {/* Applies To */}
          <div className="space-y-2">
            <Label>Applies To</Label>
            {isEdit && initialDoc ? (
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                <Badge variant={initialDoc.appliesTo === 'driver' ? 'info' : 'secondary'}>
                  {initialDoc.appliesTo === 'driver' ? 'Driver Profile' : 'Vehicle'}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Locked after creation
                </span>
              </div>
            ) : (
              <Controller
                name="applies_to"
                control={control}
                render={({ field }) => (
                  <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-1">
                    {(['driver', 'vehicle'] as const).map((option) => {
                      const active = field.value === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => field.onChange(option)}
                          className={`rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-card text-foreground shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {option === 'driver' ? 'Driver Profile' : 'Vehicle'}
                        </button>
                      );
                    })}
                  </div>
                )}
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {/* Code */}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="doc_type_code">Code</Label>
              {isEdit && initialDoc ? (
                <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2">
                  <span className="font-mono text-sm font-medium">{initialDoc.code}</span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Lock className="h-3 w-3" />
                    Code and target cannot be changed after creation
                  </span>
                </div>
              ) : (
                <>
                  <Input
                    id="doc_type_code"
                    placeholder="POLICE_VERIFICATION"
                    className="font-mono uppercase"
                    maxLength={50}
                    {...codeField}
                  />
                  {errors.code ? (
                    <p className="text-xs text-red-600">{errors.code.message}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      e.g. POLICE_VERIFICATION or VEHICLE_PERMIT (2–50 uppercase chars)
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Display Name */}
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="doc_type_name">Display Name</Label>
              <Input
                id="doc_type_name"
                placeholder="Police verification certificate"
                maxLength={100}
                {...register('name')}
              />
              {errors.name ? (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              ) : null}
            </div>

            {/* Sort Order */}
            <div className="space-y-1.5 sm:col-span-1">
              <Label htmlFor="doc_type_sort_order">Sort Order</Label>
              <Input
                id="doc_type_sort_order"
                type="number"
                min={0}
                max={10000}
                step={1}
                {...register('sort_order', { valueAsNumber: true })}
              />
              {errors.sort_order ? (
                <p className="text-xs text-red-600">{errors.sort_order.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">0 to 10,000 (lower appears first)</p>
              )}
            </div>
          </div>

          {/* Switch Cards */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                {
                  name: 'is_required' as const,
                  label: 'Required for KYC',
                  description: 'Driver cannot complete review without uploading this.',
                },
                {
                  name: 'has_expiry' as const,
                  label: 'Ask Expiry Date',
                  description: 'Upload form requires an expiry_date.',
                },
                {
                  name: 'has_number' as const,
                  label: 'Ask Document Number',
                  description: 'Upload form requires an encrypted document_number.',
                },
                {
                  name: 'is_active' as const,
                  label: 'Active',
                  description: 'Visible immediately in the driver app.',
                },
              ] as const
            ).map((item) => (
              <Controller
                key={item.name}
                name={item.name}
                control={control}
                render={({ field }) => (
                  <div className="flex items-start justify-between gap-3 rounded-lg border bg-card p-3">
                    <div className="space-y-0.5">
                      <Label htmlFor={`switch_${item.name}`} className="text-sm font-medium cursor-pointer">
                        {item.label}
                      </Label>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                    <Switch
                      id={`switch_${item.name}`}
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </div>
                )}
              />
            ))}
          </div>

          {watchedAppliesTo === 'driver' && watchedHasNumber ? (
            <div className="flex items-start gap-2.5 rounded-md border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <p>
                Compliance reminder: Do not collect Aadhaar numbers as a required document number field.
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (isEdit && !hasChanges)}
            >
              {isSubmitting
                ? isEdit
                  ? 'Saving…'
                  : 'Creating…'
                : isEdit
                  ? 'Save Changes'
                  : 'Create Document Type'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
