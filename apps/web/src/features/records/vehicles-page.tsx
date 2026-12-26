'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  FUEL_TYPES,
  VEHICLE_TYPES,
  vehiclePageSchema,
  type VehicleSummary,
} from '@garageos/shared';
import { Car, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Plate, plateText } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Select } from '@/components/ui/field';
import { formatKm, plural } from '@/lib/format';
import { useDebounced, useGarageApi } from './api';
import { useArchive } from './archive';
import {
  ConfirmDialog,
  dayOf,
  Loaded,
  Pager,
  RowMenu,
  SearchBox,
  StatusToggle,
  tableClass,
  tdClass,
  thClass,
} from './kit';

export const typeLabel = (value: string) =>
  VEHICLE_TYPES.find((t) => t.value === value)?.label ?? value;

const SORTS = {
  newest: { label: 'Newest first', sort: 'createdAt', direction: 'desc' },
  oldest: { label: 'Oldest first', sort: 'createdAt', direction: 'asc' },
  plate: { label: 'By registration', sort: 'registration', direction: 'asc' },
  model: { label: 'By make and model', sort: 'model', direction: 'asc' },
} as const;

const NO_FILTERS = { manufacturer: '', vehicleType: '', fuelType: '' };

export function VehiclesPage() {
  const api = useGarageApi();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [sortKey, setSortKey] = useState<keyof typeof SORTS>('newest');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [archiving, setArchiving] = useState<VehicleSummary | null>(null);
  const archive = useArchive('vehicles');
  const q = useDebounced(search.trim());
  const { sort, direction } = SORTS[sortKey];
  const params = new URLSearchParams({
    q,
    status,
    sort,
    direction,
    page: String(page),
    ...filters,
  });
  const path = `/vehicles?${params}`;
  const list = useQuery({
    queryKey: ['garage', api.garageId, path],
    queryFn: ({ signal }) => api.get(path, vehiclePageSchema, signal),
    placeholderData: keepPreviousData,
  });
  const filtered = !!q || Object.values(filters).some(Boolean);

  /** A new search or filter starts again at the first page. */
  const from = <T,>(set: (value: T) => void) => {
    return (value: T) => {
      set(value);
      setPage(1);
    };
  };
  const filter = (key: keyof typeof NO_FILTERS, label: string, options: [string, string][]) => (
    <Select
      aria-label={label}
      value={filters[key]}
      onChange={(event) => from(setFilters)({ ...filters, [key]: event.target.value })}
      className="min-w-0 sm:w-auto"
    >
      <option value="">{label}</option>
      {options.map(([value, name]) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </Select>
  );

  const addButton = (
    <Button asChild>
      <Link href="/vehicles/new">
        <Plus aria-hidden /> Add vehicle
      </Link>
    </Button>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Vehicles"
        description={
          list.data
            ? `${plural(list.data.total, status === 'active' ? 'vehicle' : 'archived vehicle')}${filtered ? ' found' : ''}`
            : 'Every vehicle you work on, found by its number plate.'
        }
        actions={addButton}
      />
      <div className="flex flex-wrap gap-2">
        <SearchBox
          label="Search number plate, model or customer"
          value={search}
          onChange={from(setSearch)}
        />
        <StatusToggle value={status} onChange={from(setStatus)} />
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {filter(
            'manufacturer',
            'All makes',
            (list.data?.manufacturers ?? []).map((m) => [m, m]),
          )}
          {filter(
            'vehicleType',
            'All types',
            VEHICLE_TYPES.map((t) => [t.value, t.label]),
          )}
          {filter(
            'fuelType',
            'All fuels',
            FUEL_TYPES.map((t) => [t.value, t.label]),
          )}
          <Select
            aria-label="Sort"
            value={sortKey}
            onChange={(event) => from(setSortKey)(event.target.value as keyof typeof SORTS)}
            className="min-w-0 sm:ml-auto sm:w-auto"
          >
            {Object.entries(SORTS).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Loaded query={list} title="Vehicles could not be loaded">
        {({ items, total, pageSize }) => (
          <div className="bg-card rounded-lg border">
            {items.length === 0 ? (
              filtered ? (
                <EmptyState icon={Car} title="No vehicle matches">
                  Try part of the number plate, or clear the filters.
                </EmptyState>
              ) : status === 'archived' ? (
                <EmptyState icon={Car} title="No archived vehicles">
                  Vehicles you archive appear here, and can be restored.
                </EmptyState>
              ) : (
                <EmptyState icon={Car} title="Register your first vehicle" action={addButton}>
                  Its number plate keeps every visit in one place.
                </EmptyState>
              )
            ) : (
              <>
                <table className={tableClass}>
                  <thead className="border-b">
                    <tr>
                      <th className={thClass}>Registration</th>
                      <th className={`${thClass} hidden sm:table-cell`}>Vehicle</th>
                      <th className={`${thClass} hidden md:table-cell`}>Customer</th>
                      <th className={`${thClass} hidden text-right lg:table-cell`}>Odometer</th>
                      <th className={`${thClass} hidden xl:table-cell`}>Added</th>
                      <th className={thClass}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {items.map((v) => (
                      <tr key={v.id} className="hover:bg-accent/50">
                        <td className={`${tdClass} w-full max-w-0 sm:w-auto sm:max-w-none`}>
                          <Link href={`/vehicles/${v.id}`} className="grid min-w-0 gap-1">
                            <Plate
                              registration={v.registrationNumber}
                              className="justify-self-start"
                            />
                            <span className="text-muted-foreground truncate text-[13px] sm:hidden">
                              {v.manufacturer} {v.model} · {v.customerName}
                            </span>
                          </Link>
                        </td>
                        <td className={`${tdClass} hidden sm:table-cell`}>
                          <span className="block font-medium">
                            {v.manufacturer} {v.model}
                          </span>
                          <span className="text-muted-foreground block text-[13px]">
                            {[v.variant, typeLabel(v.vehicleType)].filter(Boolean).join(' · ')}
                          </span>
                        </td>
                        <td className={`${tdClass} hidden md:table-cell`}>
                          <Link href={`/customers/${v.customerId}`} className="hover:underline">
                            {v.customerName}
                          </Link>
                        </td>
                        <td
                          className={`${tdClass} hidden text-right whitespace-nowrap tabular-nums lg:table-cell`}
                        >
                          {v.latestOdometerKm === null ? '—' : formatKm(v.latestOdometerKm)}
                        </td>
                        <td className={`${tdClass} hidden whitespace-nowrap xl:table-cell`}>
                          {dayOf(v.createdAt)}
                        </td>
                        <td className={tdClass}>
                          <RowMenu label={`Actions for ${plateText(v.registrationNumber)}`}>
                            <DropdownMenuItem onSelect={() => router.push(`/vehicles/${v.id}`)}>
                              Open vehicle
                            </DropdownMenuItem>
                            {v.archivedAt ? (
                              <DropdownMenuItem
                                onSelect={() => archive.mutate({ id: v.id, archived: false })}
                              >
                                Restore
                              </DropdownMenuItem>
                            ) : (
                              <>
                                <DropdownMenuItem
                                  onSelect={() => router.push(`/vehicles/${v.id}/edit`)}
                                >
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setArchiving(v)}>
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
        title={`Archive ${archiving ? plateText(archiving.registrationNumber) : ''}?`}
        confirm="Archive"
        onClose={() => setArchiving(null)}
        onConfirm={() => archive.mutate({ id: archiving!.id, archived: true })}
      >
        It leaves your lists and search. Its history is kept and you can restore it.
      </ConfirmDialog>
    </div>
  );
}
