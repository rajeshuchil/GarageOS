'use client';

import { recordsSummarySchema } from '@garageos/shared';
import { Car, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { useRecord } from '@/features/records/api';
import { dayOf, Initials, Loaded } from '@/features/records/kit';
import { formatLongDate, plural } from '@/lib/format';
import { Onboarding } from './onboarding';

/** A signed-in garage: only figures that come from its own records. */
export function LiveDashboard() {
  const { can } = useGarage();
  return can('customers:manage') ? <Records /> : <Onboarding />;
}

function Records() {
  const { snapshot } = useGarage();
  const summary = useRecord('/records-summary', recordsSummarySchema);

  return (
    <Loaded query={summary} title="The dashboard could not be loaded">
      {({ customers, vehicles, recentCustomers, recentVehicles }) =>
        customers + vehicles === 0 ? (
          <Onboarding records={{ customers, vehicles }} />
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
                  <Button asChild>
                    <Link href="/vehicles/new">
                      <Plus aria-hidden /> Add vehicle
                    </Link>
                  </Button>
                </>
              }
            />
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
            <Onboarding records={{ customers, vehicles }} embedded />
          </div>
        )
      }
    </Loaded>
  );
}
