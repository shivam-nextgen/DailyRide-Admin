import { ShieldOff } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export function ForbiddenState({
  message,
  requestId,
}: {
  message?: string;
  requestId?: string | null;
}) {
  return (
    <Card className="border-amber-200 dark:border-amber-900/60">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
          <ShieldOff className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">Access Restricted</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            {message ?? 'Your admin account does not have permission to view or perform this action.'}
          </p>
          {requestId ? (
            <p className="font-mono text-xs text-muted-foreground">Request ID: {requestId}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
