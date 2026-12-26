'use client';

import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { isNewGarage, RANGES, type RangeKey } from '@/features/garage/selectors';
import { JobCardsTable } from '@/features/job-cards/job-cards-table';
import type { StageFilter } from '@/features/job-cards/table';
import { formatLongDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ActivityFeed } from './activity-feed';
import { LiveDashboard } from './live-dashboard';
import { LowStock } from './low-stock';
import { MoneyPanel } from './money-panel';
import { Onboarding } from './onboarding';
import { StageBoard } from './stage-board';
import { TaskQueue } from './task-queue';

export function Dashboard() {
  const { isDemo } = useGarage();
  return isDemo ? <DemoDashboard /> : <LiveDashboard />;
}

function DemoDashboard() {
  const { snapshot, setNewJobOpen } = useGarage();
  const [range, setRange] = useState<RangeKey>('7d');
  const [stage, setStage] = useState<StageFilter>('active');
  const tableRef = useRef<HTMLDivElement>(null);

  if (isNewGarage(snapshot)) return <Onboarding />;

  const selectStage = (next: StageFilter) => {
    setStage(next);
    if (next !== 'active')
      tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Dashboard"
        description={formatLongDate(snapshot.today)}
        actions={
          <>
            <div
              role="group"
              aria-label="Date range for money and work"
              className="bg-card flex rounded-md border p-0.5"
            >
              {RANGES.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={range === key}
                  onClick={() => setRange(key)}
                  className={cn(
                    'h-8 rounded-sm px-2.5 text-[13px] font-medium whitespace-nowrap sm:px-3',
                    range === key
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button onClick={() => setNewJobOpen(true)}>
              <Plus aria-hidden /> New job card
            </Button>
          </>
        }
      />

      <StageBoard stage={stage} onSelect={selectStage} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 xl:grid-cols-12">
        <TaskQueue className="xl:col-span-5" />
        <MoneyPanel range={range} className="xl:col-span-7" />
      </div>

      <div ref={tableRef} className="scroll-mt-16">
        <Panel title="Job cards" description="Select a row for the full details">
          <JobCardsTable stage={stage} onStageChange={setStage} />
        </Panel>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <LowStock />
        <ActivityFeed />
      </div>
    </div>
  );
}
