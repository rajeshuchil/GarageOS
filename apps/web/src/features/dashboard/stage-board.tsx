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
      <ol className="bg-border grid grid-cols-3 gap-px overflow-hidden rounded-b-lg xl:grid-cols-6">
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
                  'hover:bg-muted/70 relative flex w-full flex-col items-start gap-1.5 px-3 pt-3 pb-2.5 sm:px-4 text-left focus-visible:-outline-offset-2',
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
                <span className="flex min-h-8 items-start gap-1.5 text-[13px] leading-4 font-medium md:min-h-0">
                  <Icon
                    aria-hidden
                    className="text-muted-foreground hidden size-3.5 shrink-0 sm:block"
                  />
                  {label}
                </span>
                <span
                  className={cn(
                    'mt-auto text-2xl leading-none md:mt-0 font-semibold tabular-nums',
                    jobs.length === 0 && 'text-muted-foreground',
                  )}
                >
                  {jobs.length}
                </span>
                <span className="hidden min-h-5 items-center gap-1.5 md:flex">
                  {jobs[0] && <Plate registration={jobs[0].vehicle.registration} />}
                  {jobs.length > 1 && (
                    <span className="text-muted-foreground text-xs whitespace-nowrap">
                      +{jobs.length - 1}
                    </span>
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
