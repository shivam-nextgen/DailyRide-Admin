'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Send, UserPlus, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api-client';
import { normalizePaginatedResponse } from '@/lib/pagination';
import { formatIst } from '@/lib/format';
import {
  ALLOWED_TICKET_TRANSITIONS,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  type SupportPriority,
  type SupportStatus,
} from '@/lib/api-types';
import { objectIdSchema } from '@/lib/validators';
import { useAdminSession } from '@/components/layout/dashboard-shell';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ErrorBanner } from '@/components/shared/error-banner';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { CopyableId } from '@/components/shared/copyable-id';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Label, NativeSelect, Textarea } from '@/components/ui/inputs';
import { Skeleton } from '@/components/ui/table';

interface SupportMessageDto {
  senderKind: 'user' | 'admin';
  senderId: string;
  body: string;
  createdAt: string;
}

interface SupportTicketDto {
  id: string;
  ticketCode: string;
  userId: string;
  userRole: string;
  category: string;
  priority: SupportPriority;
  status: SupportStatus;
  subject: string;
  description: string;
  bookingId: string | null;
  rideId: string | null;
  assignedAdminId: string | null;
  resolutionNote: string | null;
  messages: SupportMessageDto[];
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function SupportPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session } = useAdminSession();

  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [assignIdInput, setAssignIdInput] = useState('');
  const [nextStatus, setNextStatus] = useState<SupportStatus | ''>('');
  const [resolutionNote, setResolutionNote] = useState('');

  const updateUrl = (next: { status?: string; priority?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    const p = next.priority ?? priority;
    if (s) params.set('status', s);
    if (p) params.set('priority', p);
    params.set('page', String(next.page ?? 1));
    router.replace(`/support?${params.toString()}`);
  };

  const listQuery = useQuery({
    queryKey: ['support-tickets', status, priority, page],
    queryFn: async () => {
      const raw = await adminApi<unknown>('support/tickets', {
        query: {
          status: status || undefined,
          priority: priority || undefined,
          page,
          limit: 20,
        },
      });
      return normalizePaginatedResponse<SupportTicketDto>(raw);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['support-ticket-detail', selectedId],
    queryFn: () => adminApi<SupportTicketDto>(`support/tickets/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const ticket = detailQuery.data;
  const isClosed = ticket?.status === 'closed';
  const allowedNextStatuses = ticket ? ALLOWED_TICKET_TRANSITIONS[ticket.status] : [];

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['support-tickets'] }),
      queryClient.invalidateQueries({ queryKey: ['support-ticket-detail', selectedId] }),
      queryClient.invalidateQueries({ queryKey: ['kpi', 'support'] }),
    ]);
  };

  const assignMutation = useMutation({
    mutationFn: ({ ticketId, assigned_admin_id }: { ticketId: string; assigned_admin_id: string }) =>
      adminApi<SupportTicketDto>(`support/tickets/${ticketId}/assign`, {
        method: 'PUT',
        body: { assigned_admin_id },
      }),
    onSuccess: async () => {
      toast.success('Ticket assigned.');
      setAssignIdInput('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      ticketId,
      targetStatus,
      note,
    }: {
      ticketId: string;
      targetStatus: SupportStatus;
      note?: string;
    }) =>
      adminApi<SupportTicketDto>(`support/tickets/${ticketId}/status`, {
        method: 'PUT',
        body: {
          status: targetStatus,
          ...(note?.trim() ? { resolution_note: note.trim() } : {}),
        },
      }),
    onSuccess: async () => {
      toast.success('Ticket status updated.');
      setNextStatus('');
      setResolutionNote('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const replyMutation = useMutation({
    mutationFn: ({ ticketId, body }: { ticketId: string; body: string }) =>
      adminApi<SupportTicketDto>(`support/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: { body },
      }),
    onSuccess: async () => {
      toast.success('Reply sent.');
      setReplyBody('');
      await invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleAssignSubmit = (targetAdminId: string) => {
    if (!ticket) return;
    const parsed = objectIdSchema.safeParse(targetAdminId);
    if (!parsed.success) {
      toast.error('Enter a valid 24-character admin ObjectId.');
      return;
    }
    assignMutation.mutate({ ticketId: ticket.id, assigned_admin_id: parsed.data });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support Desk"
        description="Triage passenger and driver tickets, assign ownership, transition status, and reply."
        actions={
          <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <NativeSelect
          value={status}
          onChange={(e) => updateUrl({ status: e.target.value, page: 1 })}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {SUPPORT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          value={priority}
          onChange={(e) => updateUrl({ priority: e.target.value, page: 1 })}
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          {SUPPORT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p.toUpperCase()}
            </option>
          ))}
        </NativeSelect>
        <Button
          variant="outline"
          onClick={() => {
            router.replace('/support');
          }}
        >
          Clear Filters
        </Button>
      </div>

      {listQuery.error ? (
        <ErrorBanner error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Queue */}
          <Card className="lg:col-span-5 overflow-hidden">
            <div className="divide-y max-h-[680px] overflow-y-auto">
              {listQuery.isLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (listQuery.data?.items.length ?? 0) === 0 ? (
                <div className="p-4">
                  <EmptyState title="No tickets found" description="Try another status or priority filter." />
                </div>
              ) : (
                listQuery.data?.items.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                        setNextStatus('');
                      }}
                      className={`w-full p-4 text-left transition-colors hover:bg-muted/50 cursor-pointer ${
                        active ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs font-semibold">{item.ticketCode}</span>
                        <div className="flex gap-1">
                          <StatusBadge status={item.priority} />
                          <StatusBadge status={item.status} />
                        </div>
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm font-medium">{item.subject}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.userRole} · {item.category.replace(/_/g, ' ')} · {formatIst(item.createdAt)}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
            {listQuery.data ? (
              <PaginationBar
                page={listQuery.data.page}
                limit={listQuery.data.limit}
                total={listQuery.data.total}
                totalPages={listQuery.data.totalPages}
                hasNext={listQuery.data.hasNext}
                onPageChange={(nextPage) => updateUrl({ page: nextPage })}
              />
            ) : null}
          </Card>

          {/* Detail & Thread */}
          <Card className="lg:col-span-7 flex flex-col">
            {!selectedId ? (
              <CardContent className="flex flex-1 items-center justify-center p-8">
                <EmptyState
                  title="Select a support ticket"
                  description="Choose a ticket from the queue on the left to inspect messages and respond."
                />
              </CardContent>
            ) : detailQuery.isLoading ? (
              <CardContent className="space-y-4 p-5">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-48 w-full" />
              </CardContent>
            ) : detailQuery.error ? (
              <CardContent className="p-5">
                <ErrorBanner
                  error={detailQuery.error}
                  onRetry={() => void detailQuery.refetch()}
                />
              </CardContent>
            ) : ticket ? (
              <CardContent className="flex flex-1 flex-col gap-5 p-5">
                <div className="space-y-2 border-b pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-muted-foreground">{ticket.ticketCode}</p>
                      <h3 className="text-lg font-semibold">{ticket.subject}</h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge status={ticket.priority} />
                      <StatusBadge status={ticket.status} />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{ticket.description}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      User: <CopyableId id={ticket.userId} /> ({ticket.userRole})
                    </span>
                    {ticket.assignedAdminId ? (
                      <span>
                        Assigned: <CopyableId id={ticket.assignedAdminId} />
                      </span>
                    ) : (
                      <span>Unassigned</span>
                    )}
                    {ticket.bookingId ? (
                      <span>
                        Booking: <CopyableId id={ticket.bookingId} />
                      </span>
                    ) : null}
                  </div>
                </div>

                {isClosed ? (
                  <div className="flex items-center gap-2 rounded-md border bg-muted p-3 text-xs text-muted-foreground">
                    <Lock className="h-4 w-4 shrink-0" />
                    This ticket is closed. Assignment, status updates, and replies are locked.
                  </div>
                ) : (
                  <div className="grid gap-4 rounded-md border bg-muted/30 p-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-xs">Assign Ticket</Label>
                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Admin ObjectId"
                          value={assignIdInput}
                          onChange={(e) => setAssignIdInput(e.target.value)}
                          className="h-8 font-mono text-xs"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={assignMutation.isPending}
                          onClick={() => handleAssignSubmit(assignIdInput)}
                        >
                          Set
                        </Button>
                      </div>
                      {session?.admin.id ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          disabled={assignMutation.isPending}
                          onClick={() => handleAssignSubmit(session.admin.id)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Assign to me
                        </Button>
                      ) : null}
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs">Transition Status</Label>
                      <NativeSelect
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value as SupportStatus | '')}
                        className="h-8 text-xs"
                      >
                        <option value="">Choose next status…</option>
                        {allowedNextStatuses.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                          </option>
                        ))}
                      </NativeSelect>
                      <Input
                        placeholder="Resolution note (optional)"
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={!nextStatus || statusMutation.isPending}
                        onClick={() => {
                          if (!nextStatus) return;
                          statusMutation.mutate({
                            ticketId: ticket.id,
                            targetStatus: nextStatus,
                            note: resolutionNote,
                          });
                        }}
                      >
                        Update Status
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex-1 space-y-3 max-h-72 overflow-y-auto pr-1">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Conversation ({ticket.messages.length})
                  </h4>
                  {ticket.messages.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No replies yet.</p>
                  ) : (
                    ticket.messages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border p-3 text-sm ${
                          msg.senderKind === 'admin'
                            ? 'ml-6 border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30'
                            : 'mr-6 bg-card'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-semibold uppercase">{msg.senderKind}</span>
                          <span>{formatIst(msg.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{msg.body}</p>
                      </div>
                    ))
                  )}
                </div>

                {!isClosed ? (
                  <div className="space-y-2 border-t pt-3">
                    <Textarea
                      placeholder="Write a reply to the user…"
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      maxLength={2000}
                    />
                    <div className="flex justify-end">
                      <Button
                        disabled={replyBody.trim().length === 0 || replyMutation.isPending}
                        onClick={() =>
                          replyMutation.mutate({ ticketId: ticket.id, body: replyBody.trim() })
                        }
                      >
                        <Send className="h-4 w-4" />
                        {replyMutation.isPending ? 'Sending…' : 'Send Reply'}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}
