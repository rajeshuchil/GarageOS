import type { JobSummary } from '@garageos/shared';
import Link from 'next/link';
import { Plate } from '@/components/shared/plate';
import { Due, JobBadge, Priority, Progress } from './bits';

/** Compact rows for dashboards. Large enough to tap on a phone. */
export function JobList({ jobs }: { jobs: JobSummary[] }) {
  return (
    <ul className="divide-y">
      {jobs.map((job) => (
        <li key={job.id}>
          <Link
            href={`/job-cards/${job.id}`}
            className="hover:bg-accent/50 grid gap-1.5 px-4 py-3 text-sm"
          >
            <span className="flex flex-wrap items-center gap-2">
              <Plate registration={job.registrationNumber} />
              <span className="font-medium">
                {job.manufacturer} {job.model}
              </span>
              <Priority priority={job.priority} />
              <span className="ml-auto">
                <JobBadge status={job.status} />
              </span>
            </span>
            <span className="text-muted-foreground truncate text-[13px]">
              {job.number} · {job.complaints}
            </span>
            <span className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <Due job={job} />
              <Progress done={job.tasksDone} total={job.tasksTotal} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
