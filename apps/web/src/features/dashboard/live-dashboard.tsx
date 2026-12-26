'use client';

import {
  BOARD_STATUSES,
  JOB_STATUS_LABEL,
  jobSummaryCountsSchema,
  recordsSummarySchema,
} from '@garageos/shared';
import { Car, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import type { z } from 'zod';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { JobList } from '@/features/jobs/job-list';
import { MechanicHome } from '@/features/jobs/mechanic-home';
import { StatRow } from '@/features/jobs/stat-row';
import { useRecord } from '@/features/records/api';
import { dayOf, Initials, Loaded } from '@/features/records/kit';
import { formatLongDate, plural } from '@/lib/format';
import { Onboarding } from './onboarding';

/** A signed-in garage: only figures that come from its own records. */
export function LiveDashboard() {
  const { can } = useGarage();
  return can('jobs:manage') ? <Records /> : <MechanicHome />;
}

function Records() {
  const { snapshot } = useGarage();
  const summary = useRecord('/records-summary', recordsSummarySchema);
  const jobs = useRecord('/job-cards/summary', jobSummaryCountsSchema);

  return (
    <Loaded query={summary} title="The dashboard could not be loaded">
      {({ customers, vehicles, recentCustomers, recentVehicles }) =>
        customers + vehicles === 0 ? (
          <Onboarding records={{ customers, vehicles, jobs: 0 }} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
            <PageHeader
              title="Dashboard"
              description={formatLongDate(snapshot.today)}
              actions={
                <>
                  <Button asChild variant="outline">
                    <Link href="/customers/new">
                      <Plus aria-hidden /> Add customer
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/vehicles/new">
                      <Plus aria-hidden /> Add vehicle
                    </Link>
                  </Button>
                  <Button asChild>
                    <Link href="/job-cards/new">
                      <Plus aria-hidden /> New job card
                    </Link>
                  </Button>
                </>
              }
            />
            <Loaded query={jobs} title="Job figures could not be loaded">
              {(data) => <Workshop data={data} />}
            </Loaded>
            <div className="bg-card grid grid-cols-2 divide-x rounded-lg border">
              {[
                { href: '/customers', icon: Users, value: customers, word: 'customer' },
                { href: '/vehicles', icon: Car, value: vehicles, word: 'vehicle' },
              ].map(({ href, icon: Icon, value, word }) => (
                <Link
                  key={href}
                  href={href}
                  className="hover:bg-accent/50 flex items-center gap-3 p-4"
                >
                  <Icon aria-hidden className="text-muted-foreground size-5" />
                  <span className="min-w-0">
                    <span className="block text-2xl font-semibold tabular-nums">{value}</span>
                    <span className="text-muted-foreground block text-[13px]">
                      active {plural(value, word).replace(/^\d+ /, '')}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
              <Panel title="Recently added vehicles">
                <ul className="divide-y">
                  {recentVehicles.map((v) => (
                    <li key={v.id}>
                      <Link
                        href={`/vehicles/${v.id}`}
                        className="hover:bg-accent/50 flex items-center gap-3 px-4 py-2.5 text-sm"
                      >
                        <Plate registration={v.registrationNumber} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">
                            {v.manufacturer} {v.model}
                          </span>
                          <span className="text-muted-foreground block truncate text-[13px]">
                            {v.customerName}
                          </span>
                        </span>
                        <span className="text-muted-foreground hidden text-[13px] sm:block">
                          {dayOf(v.createdAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                  {recentVehicles.length === 0 && (
                    <li className="text-muted-foreground px-4 py-5 text-sm">No vehicles yet.</li>
                  )}
                </ul>
              </Panel>
              <Panel title="Recently added customers">
                <ul className="divide-y">
                  {recentCustomers.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/customers/${c.id}`}
                        className="hover:bg-accent/50 flex items-center gap-3 px-4 py-2.5 text-sm"
                      >
                        <Initials name={c.fullName} />
                        <span className="min-w-0 flex-1 truncate font-medium">{c.fullName}</span>
                        <span className="text-muted-foreground text-[13px] tabular-nums">
                          {c.phone}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
            {jobs.data?.total === 0 && (
              <Onboarding records={{ customers, vehicles, jobs: 0 }} embedded />
            )}
          </div>
        )
      }
    </Loaded>
  );
}

/** Today's workshop, from job cards. Money arrives with invoicing, so none is shown. */
function Workshop({ data }: { data: z.infer<typeof jobSummaryCountsSchema> }) {
  const view = (status: string) => `/job-cards?view=table&status=${status}`;
  return (
    <>
      <Panel
        title="Vehicles in the workshop"
        description={`${plural(data.active, 'open job')}. Choose a stage to list them.`}
      >
        <div className="p-3">
          <StatRow
            items={BOARD_STATUSES.map((status) => ({
              label: JOB_STATUS_LABEL[status],
              value: data.byStatus[status],
              href: view(status),
            }))}
          />
        </div>
      </Panel>
      <StatRow
        items={[
          { label: 'Received today', value: data.receivedToday },
          { label: 'Delivered today', value: data.deliveredToday, href: view('closed') },
          { label: 'Late', value: data.overdue, alert: data.overdue > 0 },
          { label: 'Unassigned', value: data.unassigned },
          { label: 'Tasks left', value: data.openTasks },
        ]}
      />
      {data.total > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
          <Panel title="Due next">
            {data.attention.length ? (
              <JobList jobs={data.attention} />
            ) : (
              <p className="text-muted-foreground px-4 py-5 text-sm">Nothing open right now.</p>
            )}
          </Panel>
          <Panel title="Recently updated">
            <JobList jobs={data.recent} />
          </Panel>
        </div>
      )}
    </>
  );
}
