import { Badge, type BadgeProps } from '@/components/ui/badge';
import { humanizeEnum } from '@/lib/format';

const STATUS_VARIANT_MAP: Record<string, BadgeProps['variant']> = {
  // Positive / Active
  approved: 'success',
  active: 'success',
  completed: 'success',
  paid: 'success',
  resolved: 'success',
  visible: 'success',
  confirmed: 'success',
  clean: 'success',
  // Pending / Warning
  pending: 'warning',
  incomplete: 'neutral',
  awaiting_driver: 'warning',
  waiting_user: 'warning',
  draft: 'warning',
  paused: 'warning',
  in_progress: 'info',
  assigned: 'info',
  open: 'warning',
  acknowledged: 'warning',
  scheduled: 'info',
  started: 'info',
  picked_up: 'info',
  held: 'info',
  full: 'warning',
  partially_refunded: 'warning',
  refunded: 'neutral',
  medium: 'warning',
  low: 'neutral',
  // Danger / Critical
  rejected: 'danger',
  suspended: 'danger',
  blocked: 'danger',
  failed: 'danger',
  expired: 'neutral',
  cancelled: 'neutral',
  cancelled_by_passenger: 'neutral',
  cancelled_by_driver: 'danger',
  no_show: 'danger',
  settlement_exception: 'danger',
  triggered: 'danger',
  escalated: 'danger',
  critical: 'danger',
  urgent: 'danger',
  high: 'warning',
  hidden: 'danger',
  false_alarm: 'neutral',
  retired: 'neutral',
  inactive: 'neutral',
  closed: 'neutral',
  skipped: 'neutral',
  not_due: 'neutral',
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const variant = STATUS_VARIANT_MAP[status.toLowerCase()] ?? 'neutral';
  return (
    <Badge variant={variant} className={className}>
      {label ?? humanizeEnum(status)}
    </Badge>
  );
}
