'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { truncateId } from '@/lib/format';

export function CopyableId({
  id,
  truncate = true,
  className,
}: {
  id: string;
  truncate?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={id}
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer ${className ?? ''}`}
    >
      <span>{truncate ? truncateId(id, 6) : id}</span>
      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3 opacity-60" />}
    </button>
  );
}
