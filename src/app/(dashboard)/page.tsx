'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  UserCheck,
  Car,
  Route,
  LifeBuoy,
  ShieldAlert,
  AlertOctagon,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';
import { ApiClientError } from '@/lib/api-types';

interface BookingSummary {
  id: string;
  paymentStatus: string;
  aboveHoldPaise: number;
}

async function fetchTotal(path: string, query: Record<string, string | number>): Promise<number> {
  const data = await adminApi<unknown>(path, { query: { ...query, page: 1, limit: 1 } });
  return normalizePaginatedResponse(data).total;
}

async function fetchRecentSettlementExceptions(): Promise<{
  exceptions: number;
  scanned: number;
}> {
  const data = await adminApi<unknown>('bookings', { query: { page: 1, limit: 100 } });
  const page = normalizePaginatedResponse<BookingSummary>(data);
  const exceptions = page.items.filter(
    (b) => b.paymentStatus === 'settlement_exception' || (b.aboveHoldPaise ?? 0) > 0,
  ).length;
  return { exceptions, scanned: page.items.length };
}

function useSafeKpi<T>(key: string[], fn: () => Promise<T>, refetchInterval?: number) {
  return useQuery({
    queryKey: key,
    queryFn: fn,
    refetchInterval,
  });
}

function KpiCard({
  title,
  value,
  subtitle,
  href,
  icon: Icon,
  tone = 'neutral',
  isLoading,
  error,
}: {
  title: string;
  value: number | undefined;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'neutral' | 'emerald' | 'amber' | 'red' | 'sky';
  isLoading: boolean;
  error: unknown;
}) {
  const toneClasses = {
    neutral: 'bg-muted text-foreground',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  }[tone];

  const isForbidden = error instanceof ApiClientError && error.status === 403;

  return (
    <Card className="transition-shadow hover:shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClasses}`}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-8 w-20" />
        ) : isForbidden ? (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">No access</p>
        ) : error ? (
          <p className="text-sm font-medium text-red-600 dark:text-red-400">Unavailable</p>
        ) : (
          <div className="text-3xl font-bold tracking-tight">{value ?? 0}</div>
        )}
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{subtitle}</span>
          <Link
            href={href}
            className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
          >
            View
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function OverviewPage() {
  const pendingDrivers = useSafeKpi(['kpi', 'drivers', 'pending'], () =>
    fetchTotal('drivers', { status: 'pending' }),
  );
  const pendingVehicles = useSafeKpi(['kpi', 'vehicles', 'pending'], () =>
    fetchTotal('vehicles', { status: 'pending' }),
  );
  const activeRides = useSafeKpi(['kpi', 'rides', 'active'], () =>
    fetchTotal('rides', { status: 'started' }),
  );
  const scheduledRides = useSafeKpi(['kpi', 'rides', 'scheduled'], () =>
    fetchTotal('rides', { status: 'scheduled' }),
  );
  const openTickets = useSafeKpi(['kpi', 'support', 'open'], async () => {
    const counts = await Promise.all([
      fetchTotal('support/tickets', { status: 'open' }),
      fetchTotal('support/tickets', { status: 'assigned' }),
      fetchTotal('support/tickets', { status: 'in_progress' }),
      fetchTotal('support/tickets', { status: 'waiting_user' }),
    ]);
    return counts.reduce((sum, n) => sum + n, 0);
  });
  const activeSos = useSafeKpi(
    ['kpi', 'sos', 'active'],
    async () => {
      const counts = await Promise.all([
        fetchTotal('sos/alerts', { status: 'triggered' }),
        fetchTotal('sos/alerts', { status: 'acknowledged' }),
        fetchTotal('sos/alerts', { status: 'escalated' }),
      ]);
      return counts.reduce((sum, n) => sum + n, 0);
    },
    15_000,
  );
  const settlementExceptions = useSafeKpi(
    ['kpi', 'bookings', 'exceptions'],
    fetchRecentSettlementExceptions,
  );

  const refetchAll = () => {
    void pendingDrivers.refetch();
    void pendingVehicles.refetch();
    void activeRides.refetch();
    void scheduledRides.refetch();
    void openTickets.refetch();
    void activeSos.refetch();
    void settlementExceptions.refetch();
  };

  const firstFatalError = [
    pendingDrivers.error,
    pendingVehicles.error,
    activeRides.error,
    openTickets.error,
    activeSos.error,
  ].find((e) => e && !(e instanceof ApiClientError && e.status === 403));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Live operational totals pulled directly from Daily Ride backend endpoints."
        actions={
          <Button variant="outline" size="sm" onClick={refetchAll}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {firstFatalError ? <ErrorBanner error={firstFatalError} onRetry={refetchAll} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          title="Pending Drivers"
          value={pendingDrivers.data}
          subtitle="Awaiting KYC review"
          href="/drivers?status=pending"
          icon={UserCheck}
          tone="amber"
          isLoading={pendingDrivers.isLoading}
          error={pendingDrivers.error}
        />
        <KpiCard
          title="Pending Vehicles"
          value={pendingVehicles.data}
          subtitle="Awaiting RC & doc review"
          href="/vehicles?status=pending"
          icon={Car}
          tone="amber"
          isLoading={pendingVehicles.isLoading}
          error={pendingVehicles.error}
        />
        <KpiCard
          title="Active SOS Alerts"
          value={activeSos.data}
          subtitle="Triggered / Ack / Escalated (15s)"
          href="/sos?status=triggered"
          icon={ShieldAlert}
          tone={(activeSos.data ?? 0) > 0 ? 'red' : 'emerald'}
          isLoading={activeSos.isLoading}
          error={activeSos.error}
        />
        <KpiCard
          title="Active Rides"
          value={activeRides.data}
          subtitle={`Started now · ${scheduledRides.data ?? '—'} scheduled`}
          href="/rides?status=started"
          icon={Route}
          tone="sky"
          isLoading={activeRides.isLoading}
          error={activeRides.error}
        />
        <KpiCard
          title="Open Support Tickets"
          value={openTickets.data}
          subtitle="Open, assigned, in progress & waiting"
          href="/support?status=open"
          icon={LifeBuoy}
          tone="neutral"
          isLoading={openTickets.isLoading}
          error={openTickets.error}
        />
        <KpiCard
          title="Settlement Exceptions"
          value={settlementExceptions.data?.exceptions}
          subtitle={`In latest ${settlementExceptions.data?.scanned ?? 0} bookings`}
          href="/bookings"
          icon={AlertOctagon}
          tone={(settlementExceptions.data?.exceptions ?? 0) > 0 ? 'red' : 'emerald'}
          isLoading={settlementExceptions.isLoading}
          error={settlementExceptions.error}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Data Honesty Notice</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm text-muted-foreground">
          <p>
            Every metric above is computed from live <code className="font-mono text-xs">/admin/*</code> endpoint responses. No synthetic charts or placeholder financial totals are displayed.
          </p>
          <p>
            Because <code className="font-mono text-xs">GET /admin/bookings</code> does not yet accept a{' '}
            <code className="font-mono text-xs">payment_status</code> filter, the Settlement Exceptions counter inspects the latest 100 bookings.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
