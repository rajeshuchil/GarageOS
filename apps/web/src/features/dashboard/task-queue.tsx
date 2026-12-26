'use client';

import {
  BellRing,
  CircleCheck,
  Clock,
  IndianRupee,
  KeyRound,
  PackageOpen,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { tasks, type Task } from '@/features/garage/selectors';
import { cn } from '@/lib/utils';

const ICONS: Record<Task['kind'], LucideIcon> = {
  approval: Clock,
  pickup: KeyRound,
  payment: IndianRupee,
  stock: PackageOpen,
  reminder: BellRing,
};

const SHOWN = 6;

export function TaskQueue({ className }: { className?: string }) {
  const { snapshot, openJob, link } = useGarage();
  const [all, setAll] = useState(false);
  const list = tasks(snapshot);
  const urgent = list.filter((t) => t.urgent).length;

  return (
    <Panel
      title="What to do next"
      description={urgent ? `${urgent} urgent, most pressing first` : 'Most pressing first'}
      className={className}
    >
      {list.length === 0 ? (
        <EmptyState icon={CircleCheck} title="Nothing needs you right now">
          Approvals, pickups, unpaid bills and low stock appear here.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {list.slice(0, all ? list.length : SHOWN).map((task) => {
            const Icon = ICONS[task.kind];
            return (
              <li key={task.id} className="flex items-center gap-3 px-4 py-2.5">
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-md',
                    task.urgent
                      ? 'bg-destructive-soft text-destructive'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-muted-foreground text-[13px]">
                    {task.urgent && <span className="text-destructive font-medium">Urgent. </span>}
                    {task.detail}
                  </p>
                </div>
                {task.jobId ? (
                  <Button variant="outline" size="sm" onClick={() => openJob(task.jobId!)}>
                    {task.actionLabel}
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={link(task.href!)}>{task.actionLabel}</Link>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {list.length > SHOWN && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className="text-primary hover:bg-muted/70 mt-auto border-t py-2.5 text-sm font-medium"
        >
          {all ? 'Show fewer' : `Show all ${list.length}`}
        </button>
      )}
    </Panel>
  );
}
