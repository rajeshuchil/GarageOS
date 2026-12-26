'use client';

import {
  CircleCheck,
  ClipboardPlus,
  Clock,
  History,
  IndianRupee,
  PackagePlus,
  type LucideIcon,
} from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { useGarage } from '@/features/garage/garage-provider';
import { recentActivity, type Activity } from '@/features/garage/selectors';
import { formatHour, relativeDay } from '@/lib/format';

const ICONS: Record<Activity['kind'], LucideIcon> = {
  payment: IndianRupee,
  completed: CircleCheck,
  opened: ClipboardPlus,
  approval: Clock,
  stock: PackagePlus,
};

export function ActivityFeed() {
  const { snapshot, openJob } = useGarage();
  const events = recentActivity(snapshot);

  return (
    <Panel title="Recent activity" description="Since yesterday">
      {events.length === 0 ? (
        <EmptyState icon={History} title="No activity yet">
          New job cards, payments and stock changes are listed here.
        </EmptyState>
      ) : (
        <ol className="py-1">
          {events.map((event) => {
            const Icon = ICONS[event.kind];
            const body = (
              <>
                <Icon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                <span className="min-w-0 flex-1">{event.text}</span>
                <span className="text-muted-foreground shrink-0 text-xs whitespace-nowrap">
                  {event.day === snapshot.today
                    ? formatHour(event.hour!)
                    : relativeDay(event.day, snapshot.today)}
                </span>
              </>
            );
            const row = 'flex w-full items-center gap-3 px-4 py-2 text-left text-sm';
            return (
              <li key={event.id}>
                {event.jobId ? (
                  <button
                    type="button"
                    onClick={() => openJob(event.jobId!)}
                    className={`${row} hover:bg-muted/70`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={row}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
