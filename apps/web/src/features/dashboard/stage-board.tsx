'use client';

import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { useGarage } from '@/features/garage/garage-provider';
import { pipeline } from '@/features/garage/selectors';
import { JOB_STATUS } from '@/features/garage/status';
import type { StageFilter } from '@/features/job-cards/table';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';

const BAR = {
  neutral: 'bg-muted-foreground/45',
  info: 'bg-info',
  warning: 'bg-warning',
  success: 'bg-success',
};

/** Where every vehicle is right now. Choosing a stage filters the job card list below. */
export function StageBoard({
  stage,
  onSelect,
}: {
  stage: StageFilter;
  onSelect: (stage: StageFilter) => void;
}) {
  const { snapshot } = useGarage();
  const stages = pipeline(snapshot);
  const total = stages.reduce((sum, s) => sum + s.jobs.length, 0);

  return (
    <Panel
      title="Vehicles in the workshop"
      description={`${plural(total, 'vehicle')}, from arrival to handover. Choose a stage to list them.`}
    >
      <ol className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-b-lg sm:grid-cols-3 xl:grid-cols-6">
        {stages.map(({ status, jobs }) => {
          const { label, tone, icon: Icon } = JOB_STATUS[status];
          const selected = stage === status;
          return (
            <li key={status} className="bg-card flex">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(selected ? 'active' : status)}
                className={cn(
                  'hover:bg-muted/70 relative flex w-full flex-col items-start gap-2 px-4 pt-4 pb-3 text-left focus-visible:-outline-offset-2',
                  selected && 'bg-accent',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-0 top-0 h-[3px]',
                    jobs.length ? BAR[tone] : 'bg-border',
                  )}
                />
                <span className="flex items-center gap-1.5 text-[13px] font-medium">
                  <Icon aria-hidden className="text-muted-foreground size-3.5 shrink-0" />
                  {label}
                </span>
                <span
                  className={cn(
                    'text-3xl leading-none font-semibold tabular-nums',
                    jobs.length === 0 && 'text-muted-foreground',
                  )}
                >
                  {jobs.length}
                </span>
                <span className="flex min-h-11 flex-col items-start gap-1">
                  {jobs.slice(0, 2).map(({ job, vehicle }) => (
                    <Plate key={job.id} registration={vehicle.registration} />
                  ))}
                  {jobs.length > 2 && (
                    <span className="text-muted-foreground text-xs">+{jobs.length - 2} more</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
