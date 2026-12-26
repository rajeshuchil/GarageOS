'use client';

import { Check, Phone, User, Wrench } from 'lucide-react';
import { Plate } from '@/components/shared/plate';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useGarage } from '@/features/garage/garage-provider';
import { jobViews } from '@/features/garage/selectors';
import { ACTIVE_STAGES, JOB_STATUS } from '@/features/garage/status';
import { formatDate, formatKm, formatMoney } from '@/lib/format';
import { comingSoon } from '@/lib/preview';
import { cn } from '@/lib/utils';

/** Side drawer with everything about one job card. */
export function JobCardSheet() {
  const { snapshot, openJobId, openJob } = useGarage();
  const view = openJobId ? jobViews(snapshot).find((v) => v.job.id === openJobId) : undefined;

  return (
    <Dialog open={!!view} onOpenChange={(open) => !open && openJob(null)}>
      {view && (
        <DialogContent
          side="right"
          className="outline-none"
          // Focus the drawer itself, so an accidental Enter does not press an action.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
        >
          <div className="border-b px-5 py-4 pr-14">
            <DialogTitle className="font-mono text-base font-semibold">
              {view.job.number}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              {view.job.complaint}
            </DialogDescription>
            <StatusBadge status={view.job.status} className="mt-2" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
              <div>
                <p className="font-semibold">{view.vehicle.model}</p>
                <p className="text-muted-foreground text-sm">
                  {formatKm(view.vehicle.odometerKm)} on the odometer
                </p>
              </div>
              <Plate registration={view.vehicle.registration} className="text-sm" />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t px-5 py-4 text-sm">
              <Detail icon={User} label="Customer">
                {view.customer.name}
              </Detail>
              <Detail icon={Phone} label="Phone (fictional)">
                <span className="tabular-nums">{view.customer.phone}</span>
              </Detail>
              <Detail icon={Wrench} label="Mechanic">
                {view.mechanic?.name ?? 'Not assigned yet'}
              </Detail>
              <Detail label="Opened">{formatDate(view.job.openedOn)}</Detail>
              <Detail label={view.job.completedOn ? 'Completed' : 'Promised'}>
                {formatDate(view.job.completedOn ?? view.job.promisedOn)}
              </Detail>
              <Detail label="Area">{view.customer.area}</Detail>
            </dl>

            <section className="border-t px-5 py-4">
              <h3 className="text-sm font-semibold">
                {view.job.status === 'completed' ? 'Work done' : 'Estimate'}
              </h3>
              <ul className="mt-2 divide-y text-sm">
                {view.job.items.map((item) => (
                  <li key={item.label} className="flex justify-between gap-4 py-2">
                    <span>
                      {item.label}
                      <span className="text-muted-foreground ml-2 text-xs">
                        {item.kind === 'part' ? 'Part' : 'Labour'}
                      </span>
                    </span>
                    <span className="tabular-nums">{formatMoney(item.amountPaise)}</span>
                  </li>
                ))}
                <li className="flex justify-between py-2 font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(view.estimatePaise)}</span>
                </li>
              </ul>
            </section>

            {view.job.status !== 'completed' && (
              <section className="border-t px-5 py-4">
                <h3 className="text-sm font-semibold">Progress</h3>
                <ol className="mt-3 grid gap-2.5 text-sm">
                  {ACTIVE_STAGES.map((stage, index) => {
                    const current = ACTIVE_STAGES.indexOf(
                      view.job.status as (typeof ACTIVE_STAGES)[number],
                    );
                    return (
                      <li
                        key={stage}
                        aria-current={index === current ? 'step' : undefined}
                        className={cn(
                          'flex items-center gap-2.5',
                          index > current && 'text-muted-foreground',
                          index === current && 'font-semibold',
                        )}
                      >
                        <span
                          className={cn(
                            'grid size-5 place-items-center rounded-full border text-[11px]',
                            index < current && 'bg-foreground text-background border-foreground',
                            index === current && 'border-primary border-2',
                          )}
                        >
                          {index < current ? <Check aria-hidden className="size-3" /> : index + 1}
                        </span>
                        {JOB_STATUS[stage].label}
                        {index < current && <span className="sr-only">(done)</span>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
            {view.job.status !== 'completed' && (
              <Button onClick={() => comingSoon('Updating a job status', 5)}>Update status</Button>
            )}
            <Button variant="outline" onClick={() => comingSoon('Messaging a customer', 9)}>
              Message customer
            </Button>
            <p className="text-muted-foreground w-full text-xs">
              Demo record. These buttons are previews.
            </p>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon?: typeof User;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
        {Icon && <Icon aria-hidden className="size-3.5" />}
        {label}
      </dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
