'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { customerPageSchema, type CustomerSummary } from '@garageos/shared';
import { Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Select } from '@/components/ui/field';
import { plural } from '@/lib/format';
import { useDebounced, useGarageApi } from './api';
import { useArchive } from './archive';
import {
  ConfirmDialog,
  dayOf,
  Initials,
  Loaded,
  Pager,
  RowMenu,
  SearchBox,
  StatusToggle,
  tableClass,
  tdClass,
  thClass,
} from './kit';

const SORTS = {
  newest: { label: 'Newest first', sort: 'createdAt', direction: 'desc' },
  oldest: { label: 'Oldest first', sort: 'createdAt', direction: 'asc' },
  az: { label: 'Name A to Z', sort: 'name', direction: 'asc' },
  za: { label: 'Name Z to A', sort: 'name', direction: 'desc' },
} as const;

export function CustomersPage() {
  const api = useGarageApi();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [sortKey, setSortKey] = useState<keyof typeof SORTS>('newest');
  const [page, setPage] = useState(1);
  const [archiving, setArchiving] = useState<CustomerSummary | null>(null);
  const archive = useArchive('customers');
  const q = useDebounced(search.trim());
  const { sort, direction } = SORTS[sortKey];
  const params = new URLSearchParams({ q, status, sort, direction, page: String(page) });
  const path = `/customers?${params}`;
  const list = useQuery({
    queryKey: ['garage', api.garageId, path],
    queryFn: ({ signal }) => api.get(path, customerPageSchema, signal),
    placeholderData: keepPreviousData,
  });

  /** A new search or filter starts again at the first page. */
  const from = <T,>(set: (value: T) => void) => {
    return (value: T) => {
      set(value);
      setPage(1);
    };
  };

  const addButton = (
    <Button asChild>
      <Link href="/customers/new">
        <Plus aria-hidden /> Add customer
      </Link>
    </Button>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Customers"
        description={
          list.data
            ? `${plural(list.data.total, status === 'active' ? 'customer' : 'archived customer')}${q ? ' found' : ''}`
            : 'Everyone who brings a vehicle to you.'
        }
        actions={addButton}
      />
      <div className="flex flex-wrap gap-2">
        <SearchBox label="Search name, phone or email" value={search} onChange={from(setSearch)} />
        <Select
          aria-label="Sort"
          value={sortKey}
          onChange={(event) => from(setSortKey)(event.target.value as keyof typeof SORTS)}
          className="w-40"
        >
          {Object.entries(SORTS).map(([key, { label }]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
        <StatusToggle value={status} onChange={from(setStatus)} />
      </div>

      <Loaded query={list} title="Customers could not be loaded">
        {({ items, total, pageSize }) => (
          <div className="bg-card rounded-lg border">
            {items.length === 0 ? (
              q ? (
                <EmptyState icon={Users} title={`Nothing matches “${q}”`}>
                  Try part of the name or a few digits of the phone number.
                </EmptyState>
              ) : status === 'archived' ? (
                <EmptyState icon={Users} title="No archived customers">
                  Customers you archive appear here, and can be restored.
                </EmptyState>
              ) : (
                <EmptyState icon={Users} title="Add your first customer" action={addButton}>
                  A name and phone number are enough to start.
                </EmptyState>
              )
            ) : (
              <>
                <table className={tableClass}>
                  <thead className="border-b">
                    <tr>
                      <th className={thClass}>Customer</th>
                      <th className={`${thClass} hidden sm:table-cell`}>Phone</th>
                      <th className={`${thClass} hidden lg:table-cell`}>City</th>
                      <th className={`${thClass} hidden md:table-cell`}>Vehicles</th>
                      <th className={`${thClass} hidden lg:table-cell`}>Added</th>
                      <th className={thClass}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {items.map((customer) => (
                      <tr key={customer.id} className="hover:bg-accent/50">
                        <td className={`${tdClass} max-w-0 w-full`}>
                          <Link
                            href={`/customers/${customer.id}`}
                            className="flex min-w-0 items-center gap-3"
                          >
                            <Initials name={customer.fullName} />
                            <span className="min-w-0">
                              <span className="block truncate font-medium">
                                {customer.fullName}
                              </span>
                              <span className="text-muted-foreground block truncate text-[13px] tabular-nums sm:hidden">
                                {customer.phone} · {plural(customer.vehicleCount, 'vehicle')}
                              </span>
                              <span className="text-muted-foreground hidden truncate text-[13px] sm:block">
                                {customer.email}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td
                          className={`${tdClass} hidden whitespace-nowrap tabular-nums sm:table-cell`}
                        >
                          {customer.phone}
                        </td>
                        <td className={`${tdClass} hidden lg:table-cell`}>{customer.city}</td>
                        <td className={`${tdClass} hidden tabular-nums md:table-cell`}>
                          {customer.vehicleCount}
                        </td>
                        <td className={`${tdClass} hidden whitespace-nowrap lg:table-cell`}>
                          {dayOf(customer.createdAt)}
                        </td>
                        <td className={tdClass}>
                          <RowMenu label={`Actions for ${customer.fullName}`}>
                            <DropdownMenuItem
                              onSelect={() => router.push(`/customers/${customer.id}`)}
                            >
                              Open profile
                            </DropdownMenuItem>
                            {customer.archivedAt ? (
                              <DropdownMenuItem
                                onSelect={() =>
                                  archive.mutate({ id: customer.id, archived: false })
                                }
                              >
                                Restore
                              </DropdownMenuItem>
                            ) : (
                              <>
                                <DropdownMenuItem
                                  onSelect={() => router.push(`/customers/${customer.id}/edit`)}
                                >
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    router.push(`/vehicles/new?customerId=${customer.id}`)
                                  }
                                >
                                  Add vehicle
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setArchiving(customer)}>
                                  Archive
                                </DropdownMenuItem>
                              </>
                            )}
                          </RowMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager page={page} pageSize={pageSize} total={total} onPage={setPage} />
              </>
            )}
          </div>
        )}
      </Loaded>

      <ConfirmDialog
        open={!!archiving}
        title={`Archive ${archiving?.fullName}?`}
        confirm="Archive"
        onClose={() => setArchiving(null)}
        onConfirm={() => archive.mutate({ id: archiving!.id, archived: true })}
      >
        They leave your lists and search. Nothing is deleted, and you can restore them.
      </ConfirmDialog>
    </div>
  );
}
