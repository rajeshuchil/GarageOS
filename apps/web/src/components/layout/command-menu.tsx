'use client';

import { Command } from 'cmdk';
import { JOB_STATUS_LABEL, searchResultSchema } from '@garageos/shared';
import { ClipboardList, Plus, Search, User, Car } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Plate } from '@/components/shared/plate';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useGarage } from '@/features/garage/garage-provider';
import { useDebounced, useRecord } from '@/features/records/api';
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
  const { snapshot, setSearchOpen, openJob, setNewJobOpen, can, link, isDemo } = useGarage();
  const router = useRouter();
  const [query, setQuery] = useState('');
  // The demo searches its invented records here; a real garage asks the server.
  const results = searchRecords(snapshot, isDemo ? query : '');
  const searchesServer = !isDemo;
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
          placeholder={
            can('customers:manage')
              ? 'Search name, plate, phone or job number'
              : 'Search your jobs by number or plate'
          }
          className="h-12 w-full bg-transparent text-sm outline-none"
        />
        <kbd className="text-muted-foreground rounded-sm border px-1.5 py-0.5 text-xs">Esc</kbd>
      </div>
      <Command.List className="max-h-[60dvh] overflow-y-auto p-2">
        {searchesServer ? (
          <LiveResults query={query} onPick={(path) => run(() => router.push(path))} />
        ) : (
          <Command.Empty className="text-muted-foreground px-3 py-8 text-center text-sm">
            Nothing found for “{query}”. Try part of a registration number or a first name.
          </Command.Empty>
        )}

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
            <Item
              value="new-job"
              onSelect={() =>
                run(() => (isDemo ? setNewJobOpen(true) : router.push('/job-cards/new')))
              }
            >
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

/** Customers and vehicles of the signed-in garage. An older answer is cancelled by a newer one. */
function LiveResults({ query, onPick }: { query: string; onPick: (path: string) => void }) {
  const q = useDebounced(query.trim());
  const ready = q.length >= 2;
  const found = useRecord(`/search?${new URLSearchParams({ q })}`, searchResultSchema, ready);
  const note = (text: string) => (
    <p role="status" className="text-muted-foreground px-3 py-3 text-sm">
      {text}
    </p>
  );

  if (query.trim().length < 2) return note('Type at least 2 characters to find a record.');
  if (!ready || found.isFetching) return note('Searching…');
  if (found.isError) return note('Search is not working right now. Try again.');
  const { jobs = [], customers = [], vehicles = [] } = found.data ?? {};
  if (!jobs.length && !customers.length && !vehicles.length) return note(`Nothing matches “${q}”.`);

  return (
    <>
      {jobs.length > 0 && (
        <Group heading="Job cards">
          {jobs.map((job) => (
            <Item key={job.id} value={job.id} onSelect={() => onPick(`/job-cards/${job.id}`)}>
              <ClipboardList aria-hidden />
              <span className="font-medium tabular-nums">{job.number}</span>
              <Plate registration={job.registrationNumber} />
              <span className="min-w-0 flex-1 truncate">
                {job.model}
                {job.customerName && ` · ${job.customerName}`}
              </span>
              <span className="text-muted-foreground text-xs">{JOB_STATUS_LABEL[job.status]}</span>
            </Item>
          ))}
        </Group>
      )}
      {vehicles.length > 0 && (
        <Group heading="Vehicles">
          {vehicles.map((v) => (
            <Item key={v.id} value={v.id} onSelect={() => onPick(`/vehicles/${v.id}`)}>
              <Car aria-hidden />
              <Plate registration={v.registrationNumber} />
              <span className="min-w-0 flex-1 truncate">
                {v.manufacturer} {v.model} · {v.customerName}
              </span>
            </Item>
          ))}
        </Group>
      )}
      {customers.length > 0 && (
        <Group heading="Customers">
          {customers.map((c) => (
            <Item key={c.id} value={c.id} onSelect={() => onPick(`/customers/${c.id}`)}>
              <User aria-hidden />
              <span className="min-w-0 flex-1 truncate">{c.fullName}</span>
              <span className="text-muted-foreground text-xs tabular-nums">{c.phone}</span>
            </Item>
          ))}
        </Group>
      )}
    </>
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
