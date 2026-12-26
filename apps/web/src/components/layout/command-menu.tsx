'use client';

import { Command } from 'cmdk';
import { ClipboardList, Plus, Search, User, Car } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Plate } from '@/components/shared/plate';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useGarage } from '@/features/garage/garage-provider';
import { JOB_STATUS } from '@/features/garage/status';
import { searchRecords } from '@/features/search/search';
import { NAV_ITEMS } from './nav-config';

/** Search and commands, opened with Ctrl+K or Cmd+K. */
export function CommandMenu() {
  const { searchOpen, setSearchOpen } = useGarage();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(!searchOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  return (
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
      <DialogContent hideClose className="max-w-xl">
        <DialogTitle className="sr-only">Search GarageOS</DialogTitle>
        <DialogDescription className="sr-only">
          Type a name, registration number or job card number.
        </DialogDescription>
        <SearchResults />
      </DialogContent>
    </Dialog>
  );
}

function SearchResults() {
  const { snapshot, setSearchOpen, openJob, setNewJobOpen, can, link } = useGarage();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const results = searchRecords(snapshot, query);
  const needle = query.trim().toLowerCase();
  const pages = NAV_ITEMS.filter(
    (item) =>
      item.label.toLowerCase().includes(needle) && (!item.permission || can(item.permission)),
  );
  const showNewJob = can('jobs:manage') && 'new job card'.includes(needle);

  const run = (action: () => void) => {
    setSearchOpen(false);
    action();
  };
  /** A vehicle or customer opens their latest job card, if they have one. */
  const openLatestJob = (vehicleIds: string[], fallback: string) =>
    run(() => {
      const job = snapshot.jobs.findLast((j) => vehicleIds.includes(j.vehicleId));
      if (job) openJob(job.id);
      else router.push(link(fallback));
    });

  return (
    <Command shouldFilter={false} label="Search GarageOS" className="flex min-h-0 flex-col">
      <div className="flex items-center gap-2.5 border-b px-4">
        <Search aria-hidden className="text-muted-foreground size-4" />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder="Search name, plate, phone or job number"
          className="h-12 w-full bg-transparent text-sm outline-none"
        />
        <kbd className="text-muted-foreground rounded-sm border px-1.5 py-0.5 text-xs">Esc</kbd>
      </div>
      <Command.List className="max-h-[60dvh] overflow-y-auto p-2">
        <Command.Empty className="text-muted-foreground px-3 py-8 text-center text-sm">
          Nothing found for “{query}”. Try part of a registration number or a first name.
        </Command.Empty>

        {results.jobs.length > 0 && (
          <Group heading="Job cards">
            {results.jobs.map((view) => (
              <Item
                key={view.job.id}
                value={view.job.id}
                onSelect={() => run(() => openJob(view.job.id))}
              >
                <ClipboardList aria-hidden />
                <span className="font-mono text-[13px]">{view.job.number}</span>
                <span className="min-w-0 flex-1 truncate">
                  {view.customer.name} · {view.vehicle.model}
                </span>
                <span className="text-muted-foreground text-xs">
                  {JOB_STATUS[view.job.status].label}
                </span>
              </Item>
            ))}
          </Group>
        )}
        {results.vehicles.length > 0 && (
          <Group heading="Vehicles">
            {results.vehicles.map(({ vehicle, customer }) => (
              <Item
                key={vehicle.id}
                value={vehicle.id}
                onSelect={() => openLatestJob([vehicle.id], '/vehicles')}
              >
                <Car aria-hidden />
                <Plate registration={vehicle.registration} />
                <span className="min-w-0 flex-1 truncate">
                  {vehicle.model} · {customer.name}
                </span>
              </Item>
            ))}
          </Group>
        )}
        {results.customers.length > 0 && (
          <Group heading="Customers">
            {results.customers.map((customer) => (
              <Item
                key={customer.id}
                value={customer.id}
                onSelect={() =>
                  openLatestJob(
                    snapshot.vehicles.filter((v) => v.customerId === customer.id).map((v) => v.id),
                    '/customers',
                  )
                }
              >
                <User aria-hidden />
                <span className="min-w-0 flex-1 truncate">{customer.name}</span>
                <span className="text-muted-foreground text-xs tabular-nums">{customer.phone}</span>
              </Item>
            ))}
          </Group>
        )}
        {showNewJob && (
          <Group heading="Actions">
            <Item value="new-job" onSelect={() => run(() => setNewJobOpen(true))}>
              <Plus aria-hidden />
              New job card
            </Item>
          </Group>
        )}
        {pages.length > 0 && (
          <Group heading="Go to">
            {pages.map(({ href, label, icon: Icon }) => (
              <Item key={href} value={href} onSelect={() => run(() => router.push(link(href)))}>
                <Icon aria-hidden />
                {label}
              </Item>
            ))}
          </Group>
        )}
      </Command.List>
    </Command>
  );
}

const Group = ({ heading, children }: { heading: string; children: ReactNode }) => (
  <Command.Group
    heading={heading}
    className="[&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium"
  >
    {children}
  </Command.Group>
);

const Item = (props: React.ComponentProps<typeof Command.Item>) => (
  <Command.Item
    {...props}
    className="data-[selected=true]:bg-accent flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2.5 text-sm [&_svg]:size-4 [&_svg]:shrink-0"
  />
);
