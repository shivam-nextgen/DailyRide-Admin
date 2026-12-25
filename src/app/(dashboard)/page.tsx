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
  Ban,
  CheckCircle2,
  FileCheck2,
} from 'lucide-react';
import { fetchDashboardSummary } from '@/lib/dashboard-summary';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/table';
import { PageHeader } from '@/components/shared/page-header';
import { ErrorBanner } from '@/components/shared/error-banner';

function KpiCard({
  title,
  value,
  subtitle,
  href,
  icon: Icon,
  tone = 'neutral',
  isLoading,
  restricted,
}: {
  title: string;
  value: number | undefined;
  subtitle: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'neutral' | 'emerald' | 'amber' | 'red' | 'sky';
  isLoading: boolean;
  restricted?: boolean;
}) {
  const toneClasses = {
    neutral: 'bg-muted text-foreground',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
    sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  }[tone];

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
        ) : restricted ? (
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">No access</p>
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
  const summaryQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'summary'],
    queryFn: fetchDashboardSummary,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const data = summaryQuery.data;
  const isLoading = summaryQuery.isLoading;
  const isFallback = data?.source === 'fallback';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Live operational totals pulled directly from Daily Ride backend endpoints."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void summaryQuery.refetch()}
            disabled={summaryQuery.isFetching}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${summaryQuery.isFetching ? 'animate-spin' : ''}`} />
            {summaryQuery.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        }
      />

      {summaryQuery.error ? (
        <ErrorBanner
          error={summaryQuery.error}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : null}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Drivers & Vehicles
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            title="Pending Driver KYC"
            value={data?.drivers?.pending}
            subtitle="Awaiting KYC review"
            href="/drivers?status=pending"
            icon={UserCheck}
            tone="amber"
            isLoading={isLoading}
            restricted={Boolean(data && data.drivers === null)}
          />
          <KpiCard
            title="Approved Drivers"
            value={data?.drivers?.approved}
            subtitle="Active verified drivers"
            href="/drivers?status=approved"
            icon={CheckCircle2}
            tone="emerald"
            isLoading={isLoading}
            restricted={Boolean(data && data.drivers === null)}
          />
          <KpiCard
            title="Suspended Drivers"
            value={data?.drivers?.suspended}
            subtitle="Temporarily blocked"
            href="/drivers?status=suspended"
            icon={Ban}
            tone="red"
            isLoading={isLoading}
            restricted={Boolean(data && data.drivers === null)}
          />
          <KpiCard
            title="Pending Vehicles"
            value={data?.vehicles?.pending}
            subtitle="Awaiting RC & doc review"
            href="/vehicles?status=pending"
            icon={Car}
            tone="amber"
            isLoading={isLoading}
            restricted={Boolean(data && data.vehicles === null)}
          />
          <KpiCard
            title="Approved Vehicles"
            value={data?.vehicles?.approved}
            subtitle="Eligible for rides"
            href="/vehicles?status=approved"
            icon={CheckCircle2}
            tone="emerald"
            isLoading={isLoading}
            restricted={Boolean(data && data.vehicles === null)}
          />
          <KpiCard
            title="Suspended Vehicles"
            value={data?.vehicles?.suspended}
            subtitle="Suspended from service"
            href="/vehicles?status=suspended"
            icon={Ban}
            tone="red"
            isLoading={isLoading}
            restricted={Boolean(data && data.vehicles === null)}
          />
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Operations & Configuration
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            title="Active SOS Alerts"
            value={data?.sos?.active}
            subtitle="Triggered / Ack / Escalated"
            href="/sos?status=triggered"
            icon={ShieldAlert}
            tone={(data?.sos?.active ?? 0) > 0 ? 'red' : 'emerald'}
            isLoading={isLoading}
            restricted={Boolean(data && data.sos === null)}
          />
          <KpiCard
            title="Active Rides"
            value={data?.rides?.active}
            subtitle={`Started now · ${data?.rides?.scheduled ?? '—'} scheduled`}
            href="/rides?status=started"
            icon={Route}
            tone="sky"
            isLoading={isLoading}
            restricted={Boolean(data && data.rides === null)}
          />
          <KpiCard
            title="Open Support Tickets"
            value={data?.support?.open}
            subtitle="Open, assigned, in progress & waiting"
            href="/support?status=open"
            icon={LifeBuoy}
            tone="neutral"
            isLoading={isLoading}
            restricted={Boolean(data && data.support === null)}
          />
          <KpiCard
            title="Settlement Exceptions"
            value={data?.bookings?.settlementExceptions}
            subtitle={isFallback ? 'In latest 100 bookings (fallback)' : 'All-time exact count'}
            href="/bookings"
            icon={AlertOctagon}
            tone={(data?.bookings?.settlementExceptions ?? 0) > 0 ? 'red' : 'emerald'}
            isLoading={isLoading}
            restricted={Boolean(data && data.bookings === null)}
          />
          <KpiCard
            title="Active Document Types"
            value={data?.config?.activeDocumentTypes}
            subtitle="Driver & vehicle KYC rules"
            href="/document-types"
            icon={FileCheck2}
            tone="sky"
            isLoading={isLoading}
            restricted={Boolean(data && data.config === null)}
          />
          <KpiCard
            title="Active Vehicle Types"
            value={data?.config?.activeVehicleTypes}
            subtitle="Enabled vehicle categories"
            href="/vehicle-types"
            icon={Car}
            tone="emerald"
            isLoading={isLoading}
            restricted={Boolean(data && data.config === null)}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Data Honesty Notice</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm text-muted-foreground">
          <p>
            Every metric above is computed from live <code className="font-mono text-xs">/admin/*</code> endpoint responses. No hardcoded counts or synthetic charts are displayed.
          </p>
          {isFallback ? (
            <p className="text-amber-700 dark:text-amber-400">
              Using parallel fallback queries because <code className="font-mono text-xs">GET /admin/dashboard/summary</code> is not yet deployed on the connected backend. Once deployed, the dashboard automatically switches to a single fast request.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
