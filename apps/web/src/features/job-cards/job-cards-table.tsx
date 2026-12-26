'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Ellipsis, Search, SearchX } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { Plate } from '@/components/shared/plate';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { inputClass } from '@/components/ui/field';
import { useGarage } from '@/features/garage/garage-provider';
import { jobViews, type JobView } from '@/features/garage/selectors';
import { ACTIVE_STAGES, JOB_STATUS } from '@/features/garage/status';
import { formatMoney, formatShortDate, relativeDay } from '@/lib/format';
import { comingSoon } from '@/lib/preview';
import { cn } from '@/lib/utils';
import { filterAndSort, type Sort, type SortKey, type StageFilter } from './table';

const PAGE_SIZE = 8;

const COLUMNS: { key?: SortKey; label: string; className?: string }[] = [
  { key: 'number', label: 'Job' },
  { key: 'customer', label: 'Vehicle and customer' },
  { label: 'Mechanic', className: 'hidden xl:table-cell' },
  { key: 'status', label: 'Status' },
  { key: 'amount', label: 'Estimate', className: 'text-right' },
  { key: 'promised', label: 'Promised', className: 'hidden lg:table-cell' },
];

const SORT_OPTIONS: { value: string; label: string; sort: Sort }[] = [
  { value: 'promised-asc', label: 'Due soonest', sort: { key: 'promised', direction: 'asc' } },
  { value: 'amount-desc', label: 'Highest estimate', sort: { key: 'amount', direction: 'desc' } },
  { value: 'status-asc', label: 'Stage', sort: { key: 'status', direction: 'asc' } },
  { value: 'customer-asc', label: 'Customer A to Z', sort: { key: 'customer', direction: 'asc' } },
];

export function JobCardsTable({
  stage,
  onStageChange,
  withCompleted = false,
}: {
  stage: StageFilter;
  onStageChange: (stage: StageFilter) => void;
  withCompleted?: boolean;
}) {
  const { snapshot } = useGarage();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'promised', direction: 'asc' });
  const [page, setPage] = useState(0);

  const views = jobViews(snapshot);
  const rows = filterAndSort(views, stage, query, sort);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  // A filter can shrink the list, so never stay past the last page.
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const stages: StageFilter[] = [
    'active',
    ...ACTIVE_STAGES,
    ...(withCompleted ? (['completed'] as const) : []),
  ];
  const countFor = (value: StageFilter) => filterAndSort(views, value, query, sort).length;

  const toggleSort = (key: SortKey) =>
    setSort((s) => ({ key, direction: s.key === key && s.direction === 'asc' ? 'desc' : 'asc' }));

  return (
    <div>
      <div className="flex flex-col gap-3 border-b px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-56 sm:max-w-sm">
            <Search aria-hidden className="text-muted-foreground absolute top-3 left-3 size-4" />
            <input
              type="search"
              aria-label="Search job cards"
              placeholder="Search number, plate, customer or mechanic"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              className={cn(inputClass, 'pl-9')}
            />
          </div>
          <select
            aria-label="Sort job cards"
            className={cn(inputClass, 'w-auto md:hidden')}
            value={`${sort.key}-${sort.direction}`}
            onChange={(e) =>
              setSort(SORT_OPTIONS.find((o) => o.value === e.target.value)?.sort ?? sort)
            }
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div
          role="group"
          aria-label="Filter by status"
          className="-mx-1 flex gap-1 overflow-x-auto px-1 py-0.5"
        >
          {stages.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={stage === value}
              onClick={() => {
                onStageChange(value);
                setPage(0);
              }}
              className={cn(
                'h-9 shrink-0 rounded-md border border-transparent px-2.5 text-[13px] font-medium md:h-8',
                stage === value
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {value === 'active' ? 'In workshop' : JOB_STATUS[value].label}
              <span className="ml-1.5 tabular-nums opacity-75">{countFor(value)}</span>
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No job cards match"
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery('');
                onStageChange('active');
              }}
            >
              Clear search and filters
            </Button>
          }
        >
          Try a shorter search, or choose a different status.
        </EmptyState>
      ) : (
        <>
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="text-muted-foreground border-b text-left text-xs">
                {COLUMNS.map((column) => (
                  <th
                    key={column.label}
                    scope="col"
                    aria-sort={
                      sort.key === column.key
                        ? sort.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                    className={cn('px-3 py-2 font-medium first:pl-4', column.className)}
                  >
                    {column.key ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key!)}
                        className="hover:text-foreground inline-flex items-center gap-1 py-1"
                      >
                        {column.label}
                        <SortIcon active={sort.key === column.key} direction={sort.direction} />
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                ))}
                <th scope="col" className="w-12 pr-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((view) => (
                <Row key={view.job.id} view={view} />
              ))}
            </tbody>
          </table>
          <ul className="divide-y md:hidden">
            {visible.map((view) => (
              <MobileRow key={view.job.id} view={view} />
            ))}
          </ul>
        </>
      )}

      <div className="text-muted-foreground flex items-center justify-between gap-3 border-t px-4 py-2 text-[13px]">
        <p aria-live="polite" className="tabular-nums">
          {rows.length === 0
            ? 'No results'
            : `${current * PAGE_SIZE + 1}–${current * PAGE_SIZE + visible.length} of ${rows.length}`}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

function SortIcon({ active, direction }: { active: boolean; direction: Sort['direction'] }) {
  const Icon = !active ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
  return <Icon aria-hidden className={cn('size-3', !active && 'opacity-40')} />;
}

/** The promised day, in words when it matters. */
function Due({ view }: { view: JobView }) {
  const { today } = useGarage().snapshot;
  const { job } = view;
  if (job.completedOn) return <>{formatShortDate(job.completedOn)}</>;
  const late = job.promisedOn < today;
  const soon = job.promisedOn === today;
  return (
    <span className={cn(late && 'text-destructive font-medium', soon && 'font-medium')}>
      {late ? `Late, ${formatShortDate(job.promisedOn)}` : relativeDay(job.promisedOn, today)}
    </span>
  );
}

function Actions({ view }: { view: JobView }) {
  const { openJob } = useGarage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${view.job.number}`}>
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => openJob(view.job.id)}>View details</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => comingSoon('Updating a job status', 5)}>
          Update status
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => comingSoon('Messaging a customer', 9)}>
          Message customer
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Row({ view }: { view: JobView }) {
  const { openJob } = useGarage();
  const { job, vehicle, customer, mechanic, estimatePaise } = view;
  return (
    // Clicking anywhere opens the job; keyboard users use the job number button.
    <tr
      className="hover:bg-muted/60 cursor-pointer"
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest('button, [role="menu"], [role="menuitem"]')) {
          openJob(job.id);
        }
      }}
    >
      <td className="py-2.5 pr-3 pl-4">
        <button
          type="button"
          onClick={() => openJob(job.id)}
          className="text-primary font-mono text-[13px] font-semibold whitespace-nowrap hover:underline"
        >
          {job.number}
        </button>
      </td>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-3">
          <Plate registration={vehicle.registration} className="w-31 justify-start" />
          <div className="min-w-0">
            <p className="font-medium">{customer.name}</p>
            <p className="text-muted-foreground text-[13px]">{vehicle.model}</p>
          </div>
        </div>
      </td>
      <td className="text-muted-foreground hidden px-3 py-2.5 xl:table-cell">
        {mechanic?.name ?? 'Not assigned'}
      </td>
      <td className="px-3 py-2.5">
        <StatusBadge status={job.status} />
      </td>
      <td className="px-3 py-2.5 text-right font-medium tabular-nums">
        {formatMoney(estimatePaise)}
      </td>
      <td className="hidden px-3 py-2.5 whitespace-nowrap lg:table-cell">
        <Due view={view} />
      </td>
      <td className="pr-2">
        <Actions view={view} />
      </td>
    </tr>
  );
}

function MobileRow({ view }: { view: JobView }) {
  const { openJob } = useGarage();
  const { job, vehicle, customer, estimatePaise } = view;
  return (
    <li className="flex items-start gap-2 px-4 py-3">
      <button type="button" onClick={() => openJob(job.id)} className="min-w-0 flex-1 text-left">
        <span className="flex items-center justify-between gap-2">
          <span className="font-medium">{customer.name}</span>
          <span className="font-medium tabular-nums">{formatMoney(estimatePaise)}</span>
        </span>
        <span className="text-muted-foreground block text-[13px]">
          {vehicle.model} · {job.number}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-2">
          <Plate registration={vehicle.registration} />
          <StatusBadge status={job.status} />
          <span className="text-xs">
            <Due view={view} />
          </span>
        </span>
      </button>
      <Actions view={view} />
    </li>
  );
}
