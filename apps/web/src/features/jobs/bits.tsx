import { JOB_STATUS_LABEL, type JobCardStatus, type JobSummary } from '@garageos/shared';
import {
  CircleCheck,
  CircleDashed,
  CircleSlash,
  Clock,
  KeyRound,
  ScanSearch,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { formatMoment } from '@/lib/format';
import { cn } from '@/lib/utils';

// The same four meanings as the rest of the product: grey = not started, amber = waiting on
// someone, blue = being worked on, green = finished.
export const STATUS_LOOK: Record<JobCardStatus, { tone: keyof typeof TONES; icon: LucideIcon }> = {
  received: { tone: 'neutral', icon: CircleDashed },
  inspection: { tone: 'neutral', icon: ScanSearch },
  awaiting_approval: { tone: 'warning', icon: Clock },
  in_progress: { tone: 'info', icon: Wrench },
  quality_check: { tone: 'info', icon: ShieldCheck },
  ready: { tone: 'success', icon: KeyRound },
  delivered: { tone: 'neutral', icon: CircleCheck },
  cancelled: { tone: 'neutral', icon: CircleSlash },
};

export const TONES = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
};

export function JobBadge({ status }: { status: JobCardStatus }) {
  const { tone, icon: Icon } = STATUS_LOOK[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONES[tone],
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {JOB_STATUS_LABEL[status]}
    </span>
  );
}

/** Only shown when it is not the ordinary case, so it stays worth noticing. */
export function Priority({ priority }: { priority: JobSummary['priority'] }) {
  if (priority === 'normal') return null;
  return (
    <span
      className={cn(
        'rounded-sm border px-1.5 text-xs font-semibold',
        priority === 'urgent'
          ? 'border-destructive/40 text-destructive'
          : 'border-warning/40 text-warning',
      )}
    >
      {priority === 'urgent' ? 'Urgent' : 'High'}
    </span>
  );
}

export function Due({
  job,
}: {
  job: Pick<JobSummary, 'expectedDeliveryAt' | 'overdue' | 'deliveredAt'>;
}) {
  if (job.deliveredAt) return <>Delivered {formatMoment(job.deliveredAt)}</>;
  if (!job.expectedDeliveryAt) return <>No delivery time</>;
  return (
    <span className={cn(job.overdue && 'text-destructive font-semibold')}>
      {job.overdue ? 'Late: ' : 'Due '}
      {formatMoment(job.expectedDeliveryAt)}
    </span>
  );
}

export function Progress({ done, total }: { done: number; total: number }) {
  if (!total) return <span className="text-muted-foreground text-xs">No tasks</span>;
  return (
    <span className="flex items-center gap-2 text-xs tabular-nums">
      <span aria-hidden className="bg-muted h-1.5 w-12 overflow-hidden rounded-full">
        <span
          className={cn('block h-full', done === total ? 'bg-success' : 'bg-info')}
          style={{ width: `${(done / total) * 100}%` }}
        />
      </span>
      <span>
        {done}/{total} <span className="sr-only">tasks done</span>
      </span>
    </span>
  );
}
