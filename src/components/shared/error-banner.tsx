'use client';

import { AlertTriangle, Copy, Check, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api-types';
import { ForbiddenState } from './forbidden-state';

export function ErrorBanner({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  if (error instanceof ApiClientError && error.status === 403) {
    return <ForbiddenState message={error.message} requestId={error.requestId} />;
  }

  const message =
    error instanceof Error ? error.message : 'Something went wrong while loading data.';
  const code = error instanceof ApiClientError ? error.code : null;
  const requestId = error instanceof ApiClientError ? error.requestId : null;
  const details =
    error instanceof ApiClientError && error.errors.length > 0 ? error.errors : [];

  const handleCopy = async () => {
    if (!requestId) return;
    await navigator.clipboard.writeText(requestId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="alert"
      className={`rounded-lg border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 ${className ?? ''}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div className="space-y-1 text-sm">
            <div className="font-semibold">
              {message}
              {code ? (
                <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-red-700 dark:bg-red-900/60 dark:text-red-300">
                  {code}
                </span>
              ) : null}
            </div>
            {details.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-4 text-xs text-red-800 dark:text-red-300">
                {details.map((item, idx) => (
                  <li key={idx}>
                    {item.path ? <span className="font-mono font-medium">{item.path}: </span> : null}
                    {item.message ?? JSON.stringify(item)}
                  </li>
                ))}
              </ul>
            ) : null}
            {requestId ? (
              <div className="flex items-center gap-2 pt-1 text-xs text-red-700 dark:text-red-300">
                <span className="font-mono">Request ID: {requestId}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}
