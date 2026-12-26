'use client';

import { customerPageSchema, type CustomerSummary } from '@garageos/shared';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useDebounced, useRecord } from './api';
import { Initials } from './kit';

export type Owner =
  | { kind: 'existing'; customer: Pick<CustomerSummary, 'id' | 'fullName' | 'phone'> }
  | { kind: 'new'; fullName: string; phone: string; allowSharedPhone: boolean }
  | null;

/**
 * Finds the person who brought the vehicle, or takes a new name and phone number on the same
 * screen, so nothing already typed about the vehicle is lost.
 */
export function CustomerPicker({
  owner,
  onChange,
  errors,
  allowNew,
}: {
  owner: Owner;
  onChange: (owner: Owner) => void;
  errors: { owner?: string; fullName?: string; phone?: string };
  allowNew: boolean;
}) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const results = useRecord(
    `/customers?${new URLSearchParams({ q, pageSize: '5' })}`,
    customerPageSchema,
    owner === null && q.length >= 2,
  );

  if (owner?.kind === 'existing') {
    const { customer } = owner;
    return (
      <div className="flex items-center gap-3 rounded-md border p-3">
        <Initials name={customer.fullName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{customer.fullName}</p>
          <p className="text-muted-foreground text-[13px] tabular-nums">{customer.phone}</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(null)}>
          Change customer
        </Button>
      </div>
    );
  }

  if (owner?.kind === 'new') {
    const field = (name: 'fullName' | 'phone', label: string) => (
      <Field id={`new-${name}`} label={label} error={errors[name]}>
        <Input
          id={`new-${name}`}
          type={name === 'phone' ? 'tel' : 'text'}
          autoComplete="off"
          aria-invalid={!!errors[name]}
          value={owner[name]}
          onChange={(event) => onChange({ ...owner, [name]: event.target.value })}
        />
      </Field>
    );
    return (
      <div className="grid gap-3">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('fullName', 'Customer name')}
          {field('phone', 'Phone number')}
        </div>
        <Button
          type="button"
          variant="link"
          className="h-auto justify-self-start p-0"
          onClick={() => onChange(null)}
        >
          Search existing customers instead
        </Button>
      </div>
    );
  }

  const typedNumber = /^[+\d\s-]+$/.test(search.trim());
  return (
    <div className="grid gap-2">
      <Field id="customer-search" label="Find the customer" error={errors.owner}>
        <Input
          id="customer-search"
          type="search"
          autoComplete="off"
          placeholder="Phone number or name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          // Enter here must not save the whole form.
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        />
      </Field>
      {q.length >= 2 && results.data && (
        <ul aria-label="Matching customers" className="divide-y rounded-md border">
          {results.data.items.map((customer) => (
            <li key={customer.id}>
              <button
                type="button"
                className="hover:bg-accent flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm"
                onClick={() => onChange({ kind: 'existing', customer })}
              >
                <span className="min-w-0 truncate font-medium">{customer.fullName}</span>
                <span className="text-muted-foreground tabular-nums">{customer.phone}</span>
              </button>
            </li>
          ))}
          {results.data.items.length === 0 && (
            <li className="text-muted-foreground px-3 py-2 text-sm">No customer matches.</li>
          )}
        </ul>
      )}
      {allowNew && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() =>
            onChange({
              kind: 'new',
              fullName: typedNumber ? '' : search.trim(),
              phone: typedNumber ? search.trim() : '',
              allowSharedPhone: false,
            })
          }
        >
          <UserPlus aria-hidden /> New customer
        </Button>
      )}
    </div>
  );
}
