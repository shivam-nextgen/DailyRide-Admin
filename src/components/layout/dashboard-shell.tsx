'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LogOut,
  Menu,
  Moon,
  Sun,
  X,
  KeyRound,
  Shield,
  Loader2,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { NAV_GROUPS } from './nav-config';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { authApi } from '@/lib/api-client';
import type { AdminSessionMeta } from '@/lib/api-types';
import { BikeLoader } from '@/components/shared/bike-loader';

export function useAdminSession() {
  return useQuery({
    queryKey: ['admin-session'],
    queryFn: () => authApi<AdminSessionMeta>('me'),
    staleTime: 60_000,
    retry: false,
  });
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Shield className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">Daily Ride Admin</p>
          <p className="truncate text-[11px] text-muted-foreground">Operations Console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.title}
            </p>
            {group.items.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const isPending = pendingHref === item.href && !isActive;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (!isActive) setPendingHref(item.href);
                    onNavigate?.();
                  }}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                    isActive || isPending
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-sidebar-foreground hover:bg-muted',
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {isPending ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.pending ? (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                      Soon
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useAdminSession();

  const appEnv = process.env.NEXT_PUBLIC_APP_ENV ?? 'staging';

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await Promise.all([
        authApi('logout', { method: 'POST' }),
        new Promise((resolve) => setTimeout(resolve, 1100)),
      ]);
      queryClient.clear();
      router.replace('/login');
    } catch {
      setLoggingOut(false);
      toast.error('Could not sign out cleanly. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-sidebar lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 border-r bg-sidebar shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Badge
              variant={appEnv === 'production' ? 'danger' : 'warning'}
              className="uppercase tracking-wider"
            >
              {appEnv}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {session?.admin ? (
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold leading-tight">{session.admin.name}</p>
                <p className="text-[11px] text-muted-foreground">{session.admin.email}</p>
              </div>
            ) : null}

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle color theme"
            >
              <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            </Button>

            <Button variant="ghost" size="icon" asChild title="Change password">
              <Link href="/settings#security" aria-label="Change password">
                <KeyRound className="h-4 w-4" />
              </Link>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{loggingOut ? 'Signing out…' : 'Logout'}</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {loggingOut ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background p-6">
          <div className="w-full max-w-md">
            <BikeLoader slogan="Parking the Bullet — ride safe, see you soon!" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
