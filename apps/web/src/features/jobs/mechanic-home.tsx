'use client';

import { jobPageSchema, jobSummaryCountsSchema } from '@garageos/shared';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { useRecord } from '@/features/records/api';
import { Loaded } from '@/features/records/kit';
import { JobList } from './job-list';
import { StatRow } from './stat-row';

/** A mechanic's first screen: their own work, soonest promise first. */
export function MechanicHome() {
  const counts = useRecord('/job-cards/summary', jobSummaryCountsSchema);
  const open = useRecord('/job-cards?sort=expected&direction=asc&pageSize=50', jobPageSchema);
  const done = useRecord('/job-cards?status=closed&sort=updated&pageSize=5', jobPageSchema);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader title="My work" description="Vehicles assigned to you." />
      <Loaded query={counts} title="Your work could not be loaded">
        {({ byStatus, active, openTasks, overdue }) => (
          <StatRow
            items={[
              { label: 'Assigned', value: active },
              { label: 'To inspect', value: byStatus.received + byStatus.inspection },
              { label: 'In progress', value: byStatus.in_progress },
              { label: 'Tasks left', value: openTasks },
              { label: 'Late', value: overdue, alert: overdue > 0 },
            ]}
          />
        )}
      </Loaded>
      <Panel title="Assigned to me">
        <Loaded query={open} title="Your work could not be loaded">
          {({ items }) =>
            items.length ? (
              <JobList jobs={items} />
            ) : (
              <EmptyState icon={ClipboardList} title="No work assigned to you yet">
                Jobs appear here when the owner or a manager assigns them to you.
              </EmptyState>
            )
          }
        </Loaded>
      </Panel>
      {!!done.data?.items.length && (
        <Panel title="Recently finished">
          <JobList jobs={done.data.items} />
        </Panel>
      )}
      <Link href="/job-cards" className="text-primary justify-self-start text-sm underline">
        See my jobs on the board
      </Link>
    </div>
  );
}
