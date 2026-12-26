'use client';

import { customerDetailSchema, vehicleSummarySchema } from '@garageos/shared';
import { Car, ClipboardList, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { formatKm } from '@/lib/format';
import { useRecord } from './api';
import { useArchive } from './archive';
import { ArchivedBadge, BackLink, ConfirmDialog, dayOf, Initials, Loaded } from './kit';

export function CustomerProfile({ id }: { id: string }) {
  const customer = useRecord(`/customers/${id}`, customerDetailSchema);
  const vehicles = useRecord(`/customers/${id}/vehicles`, z.array(vehicleSummarySchema));
  const archive = useArchive('customers');
  const [asking, setAsking] = useState(false);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <BackLink href="/customers">Customers</BackLink>
      <Loaded query={customer} title="This customer could not be loaded">
        {(c) => {
          const place = [c.address, c.city, c.state, c.postalCode].filter(Boolean).join(', ');
          const facts = [
            ['Phone', c.phone],
            ['Alternate phone', c.alternatePhone],
            ['Email', c.email],
            ['Address', place],
            ['Customer since', dayOf(c.createdAt)],
          ].filter(([, value]) => value);
          const addVehicle = (
            <Button asChild size="sm">
              <Link href={`/vehicles/new?customerId=${c.id}`}>
                <Plus aria-hidden /> Add vehicle
              </Link>
            </Button>
          );
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Initials name={c.fullName} large />
                  <div className="min-w-0">
                    <h1 className="text-2xl font-semibold tracking-tight break-words">
                      {c.fullName}
                    </h1>
                    {c.archivedAt ? (
                      <ArchivedBadge />
                    ) : (
                      <a href={`tel:${c.phone}`} className="text-primary text-sm tabular-nums">
                        {c.phone}
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  {c.archivedAt ? (
                    <Button
                      disabled={archive.isPending}
                      onClick={() => archive.mutate({ id: c.id, archived: false })}
                    >
                      Restore
                    </Button>
                  ) : (
                    <>
                      <Button asChild variant="outline">
                        <Link href={`/customers/${c.id}/edit`}>Edit</Link>
                      </Button>
                      <Button variant="ghost" onClick={() => setAsking(true)}>
                        Archive
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                <Panel title="Details">
                  <dl className="divide-y text-sm">
                    {facts.map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
                        <dt className="text-muted-foreground shrink-0">{label}</dt>
                        <dd className="min-w-0 text-right break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {c.notes && (
                    <p className="border-t px-4 py-3 text-sm whitespace-pre-wrap">
                      <span className="text-muted-foreground block text-xs">Internal notes</span>
                      {c.notes}
                    </p>
                  )}
                </Panel>

                <div className="grid gap-4">
                  <Panel title="Vehicles" actions={!c.archivedAt && addVehicle}>
                    <Loaded query={vehicles} title="Vehicles could not be loaded">
                      {(list) =>
                        list.length === 0 ? (
                          <EmptyState icon={Car} title="No vehicles yet">
                            Add the vehicle they bring in, so its history has a home.
                          </EmptyState>
                        ) : (
                          <ul className="divide-y">
                            {list.map((v) => (
                              <li key={v.id}>
                                <Link
                                  href={`/vehicles/${v.id}`}
                                  className="hover:bg-accent/50 flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3"
                                >
                                  <Plate registration={v.registrationNumber} />
                                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                    {v.manufacturer} {v.model} {v.variant}
                                  </span>
                                  {v.archivedAt && <ArchivedBadge />}
                                  <span className="text-muted-foreground text-[13px] tabular-nums">
                                    {v.latestOdometerKm === null
                                      ? 'No reading'
                                      : formatKm(v.latestOdometerKm)}
                                  </span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )
                      }
                    </Loaded>
                  </Panel>
                  <Panel title="Service history">
                    <EmptyState icon={ClipboardList} title="Nothing to show yet">
                      Visits, estimates and bills will appear here once job cards are built.
                    </EmptyState>
                  </Panel>
                </div>
              </div>

              <ConfirmDialog
                open={asking}
                title={`Archive ${c.fullName}?`}
                confirm="Archive"
                onClose={() => setAsking(false)}
                onConfirm={() => archive.mutate({ id: c.id, archived: true })}
              >
                They leave your lists and search. Their vehicles must be archived first.
              </ConfirmDialog>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
