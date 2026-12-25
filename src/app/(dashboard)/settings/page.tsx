'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { bpsToPercentLabel } from '@/lib/format';
import { bookingSettingsSchema } from '@/lib/validators';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/inputs';
import { Switch } from '@/components/ui/switch';
import { BikeLoader } from '@/components/shared/bike-loader';
import { ChangePasswordCard } from '@/features/auth/change-password-card';

interface BookingSettings {
  approvalTimeoutMinutes: number;
  instantBookingAllowed: boolean;
  freeCancelMinutesBeforeDeparture: number;
  lateCancelMinutesBeforeDeparture: number;
  lateCancelFeeBasisPoints: number;
  veryLateCancelFeeBasisPoints: number;
  driverStrikeSuspensionThreshold: number;
}

export default function BookingSettingsPage() {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [approvalTimeoutMinutes, setApprovalTimeoutMinutes] = useState('15');
  const [instantBookingAllowed, setInstantBookingAllowed] = useState(true);
  const [freeCancelMinutes, setFreeCancelMinutes] = useState('60');
  const [lateCancelMinutes, setLateCancelMinutes] = useState('15');
  const [lateCancelFeeBps, setLateCancelFeeBps] = useState('1000');
  const [veryLateCancelFeeBps, setVeryLateCancelFeeBps] = useState('2500');
  const [strikeThreshold, setStrikeThreshold] = useState('3');
  const [reason, setReason] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['booking-settings'],
    queryFn: () => adminApi<BookingSettings>('settings/booking'),
  });

  useEffect(() => {
    const s = settingsQuery.data;
    if (!s) return;
    setApprovalTimeoutMinutes(String(s.approvalTimeoutMinutes));
    setInstantBookingAllowed(s.instantBookingAllowed);
    setFreeCancelMinutes(String(s.freeCancelMinutesBeforeDeparture));
    setLateCancelMinutes(String(s.lateCancelMinutesBeforeDeparture));
    setLateCancelFeeBps(String(s.lateCancelFeeBasisPoints));
    setVeryLateCancelFeeBps(String(s.veryLateCancelFeeBasisPoints));
    setStrikeThreshold(String(s.driverStrikeSuspensionThreshold));
    setReason('');
  }, [settingsQuery.data]);

  const validateForm = () => {
    const parsed = bookingSettingsSchema.safeParse({
      approvalTimeoutMinutes: Number(approvalTimeoutMinutes),
      instantBookingAllowed,
      freeCancelMinutesBeforeDeparture: Number(freeCancelMinutes),
      lateCancelMinutesBeforeDeparture: Number(lateCancelMinutes),
      lateCancelFeeBasisPoints: Number(lateCancelFeeBps),
      veryLateCancelFeeBasisPoints: Number(veryLateCancelFeeBps),
      driverStrikeSuspensionThreshold: Number(strikeThreshold),
      reason,
    });
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? 'Invalid booking settings.');
    }
    return parsed.data;
  };

  const updateMutation = useMutation({
    mutationFn: () => {
      const valid = validateForm();
      const { reason: validReason, ...patch } = valid;
      return adminApi<BookingSettings>('settings/booking', {
        method: 'PUT',
        body: { patch, reason: validReason },
      });
    },
    onSuccess: async () => {
      toast.success('Global booking settings updated.');
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['booking-settings'] });
    },
    onError: (err) => {
      setConfirmOpen(false);
      toast.error(err.message);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Booking Settings"
        description="Configure approval timeouts, cancellation policy windows, fees (basis points), and driver strike threshold."
        actions={
          <Button variant="outline" size="sm" onClick={() => void settingsQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {settingsQuery.isLoading ? (
        <Card className="p-8">
          <div className="mx-auto max-w-md">
            <BikeLoader slogan="Loading booking settings…" />
          </div>
        </Card>
      ) : settingsQuery.error ? (
        <ErrorBanner error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Booking & Driver Rules</CardTitle>
              <CardDescription>Global defaults across all active cities.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm font-medium">Instant Booking Allowed</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow drivers to enable auto-confirmed instant bookings.
                  </p>
                </div>
                <Switch
                  checked={instantBookingAllowed}
                  onCheckedChange={setInstantBookingAllowed}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Approval Timeout (1–120 minutes)</Label>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={approvalTimeoutMinutes}
                  onChange={(e) => setApprovalTimeoutMinutes(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Driver Strike Suspension Threshold (1–10)</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={strikeThreshold}
                  onChange={(e) => setStrikeThreshold(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cancellation Windows & Fees</CardTitle>
              <CardDescription>
                Invariants enforced: late window ≤ free window, late fee ≤ very-late fee.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Free Cancel Window (min)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={1440}
                    value={freeCancelMinutes}
                    onChange={(e) => setFreeCancelMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Late Cancel Window (min)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={1440}
                    value={lateCancelMinutes}
                    onChange={(e) => setLateCancelMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Late Cancel Fee (bps) —{' '}
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {bpsToPercentLabel(Number(lateCancelFeeBps))}
                    </span>
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={10000}
                    value={lateCancelFeeBps}
                    onChange={(e) => setLateCancelFeeBps(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Very-Late Fee (bps) —{' '}
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {bpsToPercentLabel(Number(veryLateCancelFeeBps))}
                    </span>
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={10000}
                    value={veryLateCancelFeeBps}
                    onChange={(e) => setVeryLateCancelFeeBps(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="settings-reason">Audit Reason * (3–500 chars)</Label>
                <Textarea
                  id="settings-reason"
                  rows={2}
                  placeholder="Why are global booking settings being updated?"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                />
              </div>
              <Button
                onClick={() => {
                  try {
                    validateForm();
                    setConfirmOpen(true);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Check form inputs.');
                  }
                }}
              >
                <Save className="h-4 w-4" />
                Save Settings
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <ChangePasswordCard />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Global Settings Update"
        description="These changes apply immediately to new bookings and cancellation evaluations across all cities."
        confirmLabel="Save Settings"
        variant="success"
        loading={updateMutation.isPending}
        onConfirm={() => updateMutation.mutate()}
      />
    </div>
  );
}
