'use client';

import { isClosed, jobPageSchema } from '@garageos/shared';
import { ClipboardList, Plus } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { useRecord } from '@/features/records/api';
import { dayOf, Loaded } from '@/features/records/kit';
import { formatKm } from '@/lib/format';
import { JobBadge } from './bits';

const SHOWN = 10;

/** Service history is the job cards themselves; nothing is copied into a second place. */
export function VisitHistory({
  vehicleId,
  customerId,
  newJobHref,
}: {
  vehicleId?: string;
  customerId?: string;
  newJobHref?: string;
}) {
  const query = new URLSearchParams({
    status: 'all',
    pageSize: String(SHOWN),
    ...(vehicleId ? { vehicleId } : { customerId: customerId! }),
  });
  const visits = useRecord(`/job-cards?${query}`, jobPageSchema);

  return (
    <Panel
      title="Service history"
      actions={
        newJobHref && (
          <Button asChild size="sm">
            <Link href={newJobHref}>
              <Plus aria-hidden /> New job card
            </Link>
          </Button>
        )
      }
    >
      <Loaded query={visits} title="History could not be loaded">
        {({ items, total }) =>
          items.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No visits yet">
              Each job card appears here, with what was found and done.
            </EmptyState>
          ) : (
            <ul className="divide-y text-sm">
              {items.map((job) => (
                <li key={job.id} className="grid gap-1 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/job-cards/${job.id}`} className="font-semibold underline">
                      {job.number}
                    </Link>
                    <JobBadge status={job.status} />
                    {!isClosed(job.status) && (
                      <span className="text-info text-xs">In the workshop now</span>
                    )}
                    {customerId && <Plate registration={job.registrationNumber} />}
                    <span className="text-muted-foreground ml-auto text-xs">
                      {dayOf(job.receivedAt)}
                      {job.odometerKm !== null && ` · ${formatKm(job.odometerKm)}`}
                    </span>
                  </div>
                  <p className="break-words">{job.complaints}</p>
                  {job.findings && (
                    <p className="text-muted-foreground break-words">Found: {job.findings}</p>
                  )}
                  {job.completedWork.length > 0 && (
                    <p className="text-muted-foreground break-words">
                      Done: {job.completedWork.join(', ')}
                    </p>
                  )}
                </li>
              ))}
              {total > items.length && (
                <li className="text-muted-foreground px-4 py-2 text-xs">
                  Showing the latest {items.length} of {total} visits.
                </li>
              )}
            </ul>
          )
        }
      </Loaded>
    </Panel>
  );
}
