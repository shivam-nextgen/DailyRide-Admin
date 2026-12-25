'use client';

import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-types';
import {
  buildVehicleTypeSchema,
  createVehicleTypeSchema,
  type AdminVehicleType,
} from '@/lib/api/vehicle-types';
import { useCreateVehicleType, useUpdateVehicleType } from '@/hooks/use-vehicle-types';
import { useDocumentTypesList } from '@/hooks/use-document-types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label, Textarea } from '@/components/ui/inputs';
import { Switch } from '@/components/ui/switch';
import { ErrorBanner } from '@/components/shared/error-banner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function VehicleTypeDialog({
  open,
  onOpenChange,
  mode,
  vehicleType,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  vehicleType: AdminVehicleType | null;
}) {
  const createMutation = useCreateVehicleType();
  const updateMutation = useUpdateVehicleType();
  const docTypesQuery = useDocumentTypesList({ appliesTo: 'vehicle' });

  const isEdit = mode === 'edit' && Boolean(vehicleType);
  const isBusy = createMutation.isPending || updateMutation.isPending;

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [defaultSeats, setDefaultSeats] = useState('1');
  const [maxSeats, setMaxSeats] = useState('3');
  const [requiredCodes, setRequiredCodes] = useState<string[]>([]);
  const [optionalCodes, setOptionalCodes] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(false);
  const [sortOrder, setSortOrder] = useState('3');
  const [reason, setReason] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) return;
    setCodeError(null);
    setValidationError(null);
    setServerError(null);

    if (isEdit && vehicleType) {
      setCode(vehicleType.code);
      setName(vehicleType.name);
      setDefaultSeats(String(vehicleType.code === 'BIKE' ? 1 : vehicleType.defaultPassengerSeats));
      setMaxSeats(String(vehicleType.code === 'BIKE' ? 1 : vehicleType.maxPassengerSeats));
      setRequiredCodes([...vehicleType.requiredDocCodes]);
      setOptionalCodes([...vehicleType.optionalDocCodes]);
      setIsActive(vehicleType.isActive);
      setSortOrder(String(vehicleType.sortOrder));
      setReason('');
    } else {
      setCode('');
      setName('');
      setDefaultSeats('1');
      setMaxSeats('3');
      setRequiredCodes(['VEHICLE_RC', 'VEHICLE_PHOTO']);
      setOptionalCodes(['VEHICLE_INSURANCE', 'VEHICLE_PUC']);
      setIsActive(false);
      setSortOrder('3');
      setReason('');
    }
  }, [open, isEdit, vehicleType]);

  const availableDocOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const doc of docTypesQuery.data ?? []) {
      map.set(doc.code, doc.name);
    }
    if (vehicleType) {
      for (const c of [...vehicleType.requiredDocCodes, ...vehicleType.optionalDocCodes]) {
        if (!map.has(c)) map.set(c, c);
      }
    }
    return Array.from(map.entries()).map(([docCode, label]) => ({ code: docCode, label }));
  }, [docTypesQuery.data, vehicleType]);

  if (mode === 'edit' && !vehicleType) return null;

  const normalizedCode = (isEdit && vehicleType ? vehicleType.code : code).trim().toUpperCase();
  const isBike = normalizedCode === 'BIKE';

  const setDocPlacement = (docCode: string, target: 'none' | 'required' | 'optional') => {
    setRequiredCodes((prev) => {
      const next = prev.filter((c) => c !== docCode);
      return target === 'required' ? [...next, docCode] : next;
    });
    setOptionalCodes((prev) => {
      const next = prev.filter((c) => c !== docCode);
      return target === 'optional' ? [...next, docCode] : next;
    });
  };

  const handleSave = async () => {
    setCodeError(null);
    setValidationError(null);
    setServerError(null);

    const parseIntInput = (raw: string): number =>
      raw.trim() === '' ? Number.NaN : Number(raw);

    if (isEdit && vehicleType) {
      const schema = buildVehicleTypeSchema(vehicleType);
      const parsed = schema.safeParse({
        name,
        default_passenger_seats: isBike ? 1 : parseIntInput(defaultSeats),
        max_passenger_seats: isBike ? 1 : parseIntInput(maxSeats),
        required_doc_codes: requiredCodes,
        optional_doc_codes: optionalCodes,
        is_active: isActive,
        sort_order: parseIntInput(sortOrder),
        reason,
      });

      if (!parsed.success) {
        setValidationError(parsed.error.issues[0]?.message ?? 'Check form values.');
        return;
      }

      const v = parsed.data;
      try {
        await updateMutation.mutateAsync({
          code: vehicleType.code,
          payload: {
            name: v.name,
            default_passenger_seats: v.default_passenger_seats,
            max_passenger_seats: v.max_passenger_seats,
            required_doc_codes: v.required_doc_codes,
            optional_doc_codes: v.optional_doc_codes,
            is_active: v.is_active,
            sort_order: v.sort_order,
            reason: v.reason,
          },
        });
        toast.success(`${vehicleType.code} configuration updated.`);
        onOpenChange(false);
      } catch (err) {
        setServerError(err);
      }
      return;
    }

    const parsed = createVehicleTypeSchema.safeParse({
      code,
      name,
      default_passenger_seats: isBike ? 1 : parseIntInput(defaultSeats),
      max_passenger_seats: isBike ? 1 : parseIntInput(maxSeats),
      required_doc_codes: requiredCodes,
      optional_doc_codes: optionalCodes,
      is_active: isActive,
      sort_order: parseIntInput(sortOrder),
      reason,
    });

    if (!parsed.success) {
      const codeIssue = parsed.error.issues.find((i) => i.path[0] === 'code');
      if (codeIssue) {
        setCodeError(codeIssue.message);
      }
      setValidationError(parsed.error.issues[0]?.message ?? 'Check form values.');
      return;
    }

    const v = parsed.data;
    try {
      const created = await createMutation.mutateAsync({
        code: v.code,
        name: v.name,
        default_passenger_seats: v.default_passenger_seats,
        max_passenger_seats: v.max_passenger_seats,
        required_doc_codes: v.required_doc_codes,
        optional_doc_codes: v.optional_doc_codes,
        is_active: v.is_active,
        sort_order: v.sort_order,
        reason: v.reason,
      });
      toast.success(`Vehicle type "${created.name}" (${created.code}) created.`);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setCodeError('A vehicle type with this code already exists.');
        return;
      }
      setServerError(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEdit && vehicleType ? (
              <>
                Edit Vehicle Type: <Badge variant="neutral">{vehicleType.code}</Badge>
              </>
            ) : (
              'Add Vehicle Type'
            )}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Changes apply to new vehicle registrations and approvals. Existing approved vehicles are unaffected.'
              : 'Create a new vehicle category (e.g. AUTO, SUV, EV_CAR) with its seat limits and KYC document requirements.'}
          </DialogDescription>
        </DialogHeader>

        {serverError ? <ErrorBanner error={serverError} /> : null}
        {validationError ? (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {validationError}
          </div>
        ) : null}

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {!isEdit ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vt_code">Vehicle Type Code *</Label>
                <Input
                  id="vt_code"
                  placeholder="AUTO, SUV, EV_CAR"
                  className="font-mono uppercase"
                  maxLength={24}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (codeError) setCodeError(null);
                  }}
                />
                {codeError ? (
                  <p className="text-xs text-red-600">{codeError}</p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    2–24 uppercase letters, digits, or underscores, starting with a letter. Locked after creation.
                  </p>
                )}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="vt_name">Display Name *</Label>
              <Input
                id="vt_name"
                placeholder={isEdit ? undefined : 'Auto Rickshaw'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vt_sort">Sort Order</Label>
              <Input
                id="vt_sort"
                type="text"
                inputMode="numeric"
                placeholder="e.g. 1, 2, 3"
                maxLength={5}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vt_default_seats" className="flex items-center gap-1.5">
                Default Passenger Seats
                {isBike ? <Lock className="h-3 w-3 text-muted-foreground" /> : null}
              </Label>
              <Input
                id="vt_default_seats"
                type="text"
                inputMode="numeric"
                placeholder="1–10"
                maxLength={2}
                disabled={isBike}
                value={isBike ? '1' : defaultSeats}
                onChange={(e) => setDefaultSeats(e.target.value.replace(/\D/g, ''))}
              />
              {isBike ? (
                <p className="text-[11px] text-muted-foreground">
                  Locked to 1 seat by platform safety rule.
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vt_max_seats" className="flex items-center gap-1.5">
                Max Passenger Seats
                {isBike ? <Lock className="h-3 w-3 text-muted-foreground" /> : null}
              </Label>
              <Input
                id="vt_max_seats"
                type="text"
                inputMode="numeric"
                placeholder="1–10"
                maxLength={2}
                disabled={isBike}
                value={isBike ? '1' : maxSeats}
                onChange={(e) => setMaxSeats(e.target.value.replace(/\D/g, ''))}
              />
              {isBike ? (
                <p className="text-[11px] text-muted-foreground">
                  Locked to 1 seat by platform safety rule.
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="vt_active" className="text-sm font-medium cursor-pointer">
                Active for New Registrations & Approvals
              </Label>
              <p className="text-xs text-muted-foreground">
                Controls whether drivers can register this vehicle type.
              </p>
            </div>
            <Switch id="vt_active" checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <div className="space-y-2">
            <Label>Vehicle Document Requirements</Label>
            <p className="text-xs text-muted-foreground">
              Each document code can be either Required, Optional, or Not Assigned (never both).
            </p>
            <div className="divide-y rounded-lg border">
              {availableDocOptions.map((opt) => {
                const placement = requiredCodes.includes(opt.code)
                  ? 'required'
                  : optionalCodes.includes(opt.code)
                    ? 'optional'
                    : 'none';
                return (
                  <div
                    key={opt.code}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium leading-tight">{opt.label}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{opt.code}</p>
                    </div>
                    <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
                      {(['required', 'optional', 'none'] as const).map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          onClick={() => setDocPlacement(opt.code, choice)}
                          className={`rounded px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer ${
                            placement === choice
                              ? choice === 'required'
                                ? 'bg-emerald-600 text-white'
                                : choice === 'optional'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-card text-foreground shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {choice === 'none' ? 'Off' : choice}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vt_reason">Mandatory Audit Reason * (1–300 chars)</Label>
            <Textarea
              id="vt_reason"
              rows={2}
              placeholder={
                isEdit
                  ? 'Explain why this vehicle type configuration is being changed…'
                  : 'Explain why this new vehicle type is being added…'
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isBusy}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={isBusy}>
            {isBusy
              ? isEdit
                ? 'Saving…'
                : 'Creating…'
              : isEdit
                ? 'Save Changes'
                : 'Create Vehicle Type'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
