'use client';

import type { JobSummary } from '@garageos/shared';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { Plate } from '@/components/shared/plate';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { dayOf, RowMenu, tableClass, tdClass, thClass } from '@/features/records/kit';
import { MoveDialog, useJobChange } from './actions';
import { Due, JobBadge, Priority, Progress } from './bits';

export function JobTable({ jobs }: { jobs: JobSummary[] }) {
  return (
    <table className={tableClass}>
      <thead className="border-b">
        <tr>
          <th className={thClass}>Job</th>
          <th className={`${thClass} hidden sm:table-cell`}>Vehicle</th>
          <th className={`${thClass} hidden lg:table-cell`}>Customer and mechanic</th>
          <th className={thClass}>Status</th>
          <th className={`${thClass} hidden md:table-cell`}>Tasks</th>
          <th className={`${thClass} hidden md:table-cell`}>Delivery</th>
          <th className={`${thClass} hidden xl:table-cell`}>Received</th>
          <th className={thClass}>
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {jobs.map((job) => (
          <Row key={job.id} job={job} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ job }: { job: JobSummary }) {
  const router = useRouter();
  const change = useJobChange(job.id);
  const [asking, setAsking] = useState<JobSummary['moves'][number] | null>(null);
  const open = () => router.push(`/job-cards/${job.id}`);
  return (
    <tr
      className="hover:bg-accent/50 cursor-pointer"
      onClick={(event) => {
        // Links, menus and dialogs inside the row do their own thing.
        const inside = event.currentTarget.contains(event.target as Node);
        if (inside && !(event.target as Element).closest('a, button')) open();
      }}
    >
      <td className={tdClass}>
        <Link href={`/job-cards/${job.id}`} className="grid gap-1">
          <span className="font-semibold whitespace-nowrap tabular-nums">{job.number}</span>
          <Plate registration={job.registrationNumber} className="justify-self-start sm:hidden" />
        </Link>
      </td>
      <td className={`${tdClass} hidden sm:table-cell`}>
        <span className="grid gap-0.5">
          <Plate registration={job.registrationNumber} className="justify-self-start" />
          <span className="text-muted-foreground text-[13px]">
            {job.manufacturer} {job.model}
          </span>
        </span>
      </td>
      <td className={`${tdClass} hidden lg:table-cell`}>
        <span className="block">{job.customerName}</span>
        <span className="text-muted-foreground block text-[13px]">
          {job.mechanicName ?? 'Unassigned'}
        </span>
      </td>
      <td className={tdClass}>
        <span className="flex flex-wrap items-center gap-1">
          <JobBadge status={job.status} />
          <Priority priority={job.priority} />
        </span>
      </td>
      <td className={`${tdClass} hidden md:table-cell`}>
        <Progress done={job.tasksDone} total={job.tasksTotal} />
      </td>
      <td className={`${tdClass} hidden text-[13px] md:table-cell`}>
        <Due job={job} />
      </td>
      <td className={`${tdClass} hidden whitespace-nowrap xl:table-cell`}>
        {dayOf(job.receivedAt)}
      </td>
      <td className={tdClass}>
        <RowMenu label={`Actions for ${job.number}`}>
          <DropdownMenuItem onSelect={open}>Open job card</DropdownMenuItem>
          {job.moves.map((move) => (
            <DropdownMenuItem
              key={move.to}
              disabled={!!move.blocked || change.isPending}
              onSelect={() =>
                move.needsReason || move.to === 'delivered'
                  ? setAsking(move)
                  : change.mutate({
                      path: '/transition',
                      body: { version: job.version, to: move.to },
                    })
              }
            >
              {move.label}
            </DropdownMenuItem>
          ))}
        </RowMenu>
        <MoveDialog job={job} move={asking} onClose={() => setAsking(null)} />
      </td>
    </tr>
  );
}
