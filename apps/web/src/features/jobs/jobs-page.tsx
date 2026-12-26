'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  JOB_STATUS_LABEL,
  JOB_STATUSES,
  jobBoardSchema,
  jobPageSchema,
  jobSummaryCountsSchema,
  mechanicListSchema,
  PRIORITIES,
} from '@garageos/shared';
import { ClipboardList, Columns3, List, Plus, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { useGarage } from '@/features/garage/garage-provider';
import { useDebounced, useGarageApi, useRecord } from '@/features/records/api';
import { Loaded, Pager, SearchBox } from '@/features/records/kit';
import { plural } from '@/lib/format';
import { JOB_VIEW_COOKIE, saveCookie } from '@/lib/preferences';
import { cn } from '@/lib/utils';
import { Board } from './board';
import { JobTable } from './job-table';

export type JobView = 'board' | 'table';

const NO_FILTERS = { priority: '', mechanic: '', from: '', to: '', overdue: false };
const SORTS = {
  newest: { label: 'Newest first', sort: 'received', direction: 'desc' },
  due: { label: 'Due soonest', sort: 'expected', direction: 'asc' },
  updated: { label: 'Recently updated', sort: 'updated', direction: 'desc' },
  number: { label: 'Job number', sort: 'number', direction: 'asc' },
} as const;

export function JobsPage({
  initialView,
  initialStatus = 'active',
}: {
  initialView: JobView;
  initialStatus?: string;
}) {
  const { can } = useGarage();
  const office = can('jobs:manage');
  const api = useGarageApi();
  const [view, setView] = useState(initialView);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [status, setStatus] = useState(initialStatus);
  const [sortKey, setSortKey] = useState<keyof typeof SORTS>('newest');
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const q = useDebounced(search.trim());

  const counts = useRecord('/job-cards/summary', jobSummaryCountsSchema);
  const mechanics = useRecord('/job-cards/mechanics', mechanicListSchema, office);

  const shared = new URLSearchParams({
    q,
    priority: filters.priority,
    mechanic: filters.mechanic,
    from: filters.from,
    to: filters.to,
    overdue: String(filters.overdue),
  });
  const boardPath = `/job-cards/board?${shared}`;
  const { sort, direction } = SORTS[sortKey];
  const listPath = `/job-cards?${shared}&${new URLSearchParams({ status, sort, direction, page: String(page) })}`;

  const boardKey = ['garage', api.garageId, boardPath] as const;
  const board = useQuery({
    queryKey: boardKey,
    queryFn: ({ signal }) => api.get(boardPath, jobBoardSchema, signal),
    enabled: view === 'board',
    placeholderData: keepPreviousData,
    // Other people move cards too. This asks again now and then; it is not a live connection.
    refetchInterval: 60_000,
  });
  const list = useQuery({
    queryKey: ['garage', api.garageId, listPath],
    queryFn: ({ signal }) => api.get(listPath, jobPageSchema, signal),
    enabled: view === 'table',
    placeholderData: keepPreviousData,
  });

  const change = (next: Partial<typeof NO_FILTERS>) => {
    setFilters({ ...filters, ...next });
    setPage(1);
  };
  const used = Object.values(filters).filter(Boolean).length;
  const filtered = !!q || used > 0;
  const clear = () => {
    setSearch('');
    setFilters(NO_FILTERS);
    setPage(1);
  };
  const show = (next: JobView) => {
    saveCookie(JOB_VIEW_COOKIE, next);
    setView(next);
  };

  const newJob = office && (
    <Button asChild>
      <Link href="/job-cards/new">
        <Plus aria-hidden /> New job card
      </Link>
    </Button>
  );
  const totals = counts.data;
  const empty = totals?.total === 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <PageHeader
        title={office ? 'Job cards' : 'My job cards'}
        description={
          totals
            ? `${plural(totals.active, 'open job')} · ${totals.overdue} late · ${totals.byStatus.ready} ready for delivery`
            : 'One card for each vehicle visit.'
        }
        actions={newJob}
      />

      {empty ? (
        <div className="bg-card rounded-lg border">
          <EmptyState
            icon={ClipboardList}
            title={office ? 'No job cards yet' : 'No work assigned to you yet'}
            action={newJob || undefined}
            className="py-14"
          >
            {office
              ? 'Open a job card when a vehicle arrives. It follows the vehicle until you hand it back.'
              : 'Jobs appear here when the owner or a manager assigns them to you.'}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox
              label={office ? 'Search job number, plate or customer' : 'Search job number or plate'}
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
            />
            {view === 'table' && (
              <Select
                aria-label="Sort"
                value={sortKey}
                onChange={(event) => {
                  setSortKey(event.target.value as keyof typeof SORTS);
                  setPage(1);
                }}
                className="w-auto"
              >
                {Object.entries(SORTS).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant="outline"
              className="sm:hidden"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal aria-hidden />
              Filters{used > 0 && ` (${used})`}
            </Button>
            <div
              role="group"
              aria-label="View"
              className="bg-card flex h-10 rounded-md border p-0.5"
            >
              {(
                [
                  ['board', 'Board', Columns3],
                  ['table', 'Table', List],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => show(value)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-sm px-3 text-[13px] font-medium',
                    view === value
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            className={cn(
              'grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap',
              showFilters ? 'grid' : 'hidden',
            )}
          >
            {view === 'table' && (
              <Select
                aria-label="Status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className="min-w-0 sm:w-auto"
              >
                <option value="active">All open</option>
                <option value="closed">Delivered and cancelled</option>
                <option value="all">Everything</option>
                {JOB_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {JOB_STATUS_LABEL[value]}
                  </option>
                ))}
              </Select>
            )}
            {office && (
              <Select
                aria-label="Mechanic"
                value={filters.mechanic}
                onChange={(event) => change({ mechanic: event.target.value })}
                className="min-w-0 sm:w-auto"
              >
                <option value="">All mechanics</option>
                <option value="unassigned">Unassigned</option>
                {mechanics.data?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}
            <Select
              aria-label="Priority"
              value={filters.priority}
              onChange={(event) => change({ priority: event.target.value })}
              className="min-w-0 sm:w-auto"
            >
              <option value="">Any priority</option>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
            {(['from', 'to'] as const).map((key) => (
              <label key={key} className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="text-muted-foreground w-9 shrink-0 capitalize sm:w-auto">
                  {key}
                </span>
                <Input
                  type="date"
                  aria-label={`Received ${key}`}
                  value={filters[key]}
                  onChange={(event) => change({ [key]: event.target.value })}
                  className="min-w-0 sm:w-[9.5rem]"
                />
              </label>
            ))}
            <label className="flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                className="size-4"
                checked={filters.overdue}
                onChange={(event) => change({ overdue: event.target.checked })}
              />
              Late only
            </label>
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear}>
                Clear filters
              </Button>
            )}
            {view === 'board' && (
              <Link
                href="/job-cards?view=table&status=closed"
                onClick={() => {
                  setView('table');
                  setStatus('closed');
                }}
                className="text-primary text-[13px] font-medium underline sm:ml-auto"
              >
                Delivered and cancelled
              </Link>
            )}
          </div>

          {view === 'board' ? (
            <Loaded query={board} title="The board could not be loaded">
              {(data) =>
                filtered && data.columns.every((c) => !c.total) ? (
                  <NoMatch />
                ) : (
                  <Board board={data} queryKey={boardKey} />
                )
              }
            </Loaded>
          ) : (
            <Loaded query={list} title="Job cards could not be loaded">
              {({ items, total, pageSize }) => (
                <div className="bg-card rounded-lg border">
                  {items.length ? (
                    <>
                      <JobTable jobs={items} />
                      <Pager page={page} pageSize={pageSize} total={total} onPage={setPage} />
                    </>
                  ) : (
                    <NoMatch />
                  )}
                </div>
              )}
            </Loaded>
          )}
        </>
      )}
    </div>
  );
}

function NoMatch() {
  return (
    <div className="bg-card rounded-lg">
      <EmptyState icon={ClipboardList} title="No job card matches">
        Change the search or the filters.
      </EmptyState>
    </div>
  );
}
