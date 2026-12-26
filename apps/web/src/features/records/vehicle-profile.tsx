'use client';

import {
  FUEL_TYPES,
  odometerListSchema,
  vehicleDetailSchema,
  type VehicleDetail,
} from '@garageos/shared';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Plate, plateText } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { formatKm } from '@/lib/format';
import { useRecord } from './api';
import { useArchive } from './archive';
import { ArchivedBadge, BackLink, ConfirmDialog, dayOf, Initials, Loaded } from './kit';
import { OdometerPanel } from './odometer-panel';
import { typeLabel } from './vehicles-page';

export function VehicleProfile({ id }: { id: string }) {
  const vehicle = useRecord(`/vehicles/${id}`, vehicleDetailSchema);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <BackLink href="/vehicles">Vehicles</BackLink>
      <Loaded query={vehicle} title="This vehicle could not be loaded">
        {(v) => <Profile vehicle={v} />}
      </Loaded>
    </div>
  );
}

function Profile({ vehicle: v }: { vehicle: VehicleDetail }) {
  const readings = useRecord(`/vehicles/${v.id}/odometer`, odometerListSchema);
  const archive = useArchive('vehicles');
  const [asking, setAsking] = useState(false);
  const facts = [
    ['Vehicle type', typeLabel(v.vehicleType)],
    ['Fuel', FUEL_TYPES.find((f) => f.value === v.fuelType)?.label],
    ['Year of manufacture', v.manufacturingYear],
    ['Colour', v.colour],
    ['Chassis number', v.chassisNumber],
    ['Engine number', v.engineNumber],
    ['Registered here', dayOf(v.createdAt)],
  ].filter(([, value]) => value);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <Plate registration={v.registrationNumber} className="justify-self-start text-base" />
          <h1 className="text-2xl font-semibold tracking-tight break-words">
            {v.manufacturer} {v.model} {v.variant}
          </h1>
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            {v.latestOdometerKm === null ? 'No reading yet' : formatKm(v.latestOdometerKm)}
            {v.archivedAt && <ArchivedBadge />}
          </p>
        </div>
        <div className="flex gap-2">
          {v.archivedAt ? (
            <Button
              disabled={archive.isPending}
              onClick={() => archive.mutate({ id: v.id, archived: false })}
            >
              Restore
            </Button>
          ) : (
            <>
              <Button asChild variant="outline">
                <Link href={`/vehicles/${v.id}/edit`}>Edit vehicle</Link>
              </Button>
              <Button variant="ghost" onClick={() => setAsking(true)}>
                Archive
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="grid gap-4">
          <Panel title="Customer">
            <Link
              href={`/customers/${v.customerId}`}
              className="hover:bg-accent/50 flex items-center gap-3 px-4 py-3"
            >
              <Initials name={v.customerName} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{v.customerName}</span>
                <span className="text-muted-foreground block text-[13px] tabular-nums">
                  {v.customerPhone}
                </span>
              </span>
            </Link>
          </Panel>
          <Panel title="Details">
            <dl className="divide-y text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted-foreground shrink-0">{label}</dt>
                  <dd className="min-w-0 text-right break-words">{value}</dd>
                </div>
              ))}
            </dl>
            {v.notes && (
              <p className="border-t px-4 py-3 text-sm whitespace-pre-wrap">
                <span className="text-muted-foreground block text-xs">Notes</span>
                {v.notes}
              </p>
            )}
          </Panel>
        </div>

        <div className="grid min-w-0 gap-4">
          <Loaded query={readings} title="Readings could not be loaded">
            {(list) => <OdometerPanel vehicleId={v.id} readings={list} locked={!!v.archivedAt} />}
          </Loaded>
          <Panel title="Service history">
            <EmptyState icon={ClipboardList} title="Nothing to show yet">
              Repairs, replaced parts and bills will appear here once job cards are built.
            </EmptyState>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={asking}
        title={`Archive ${plateText(v.registrationNumber)}?`}
        confirm="Archive"
        onClose={() => setAsking(false)}
        onConfirm={() => archive.mutate({ id: v.id, archived: true })}
      >
        It leaves your lists and search. Its history is kept and you can restore it.
      </ConfirmDialog>
    </>
  );
}
