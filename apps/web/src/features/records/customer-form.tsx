'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createdSchema,
  customerDetailSchema,
  customerSchema,
  normalizePhone,
  type CustomerDetail,
  type CustomerInput,
} from '@garageos/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { messageOf } from '@/lib/api-client';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';
import { useDebounced, useGarageApi, useRecord } from './api';
import { CancelButton, FormSection, MoreDetails, NotesField, TextField } from './form-kit';
import { BackLink, Loaded } from './kit';

export function EditCustomer({ id }: { id: string }) {
  const customer = useRecord(`/customers/${id}`, customerDetailSchema);
  return (
    <Loaded query={customer} title="This customer could not be loaded">
      {(data) => <CustomerForm customer={data} />}
    </Loaded>
  );
}

const matchSchema = z.array(
  z.object({ id: z.string(), fullName: z.string(), archivedAt: z.string().nullable() }),
);

export function CustomerForm({ customer }: { customer?: CustomerDetail }) {
  const api = useGarageApi();
  const router = useRouter();
  const [requestId] = useState(() => crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [different, setDifferent] = useState(false);
  const [saved, setSaved] = useState(false);
  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: customer
      ? customerSchema.parse(customer)
      : {
          fullName: '',
          phone: '',
          alternatePhone: '',
          email: '',
          address: '',
          city: '',
          state: '',
          postalCode: '',
          notes: '',
        },
  });
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedWarning(isDirty && !saved);

  // Offer existing customers with the same number before a duplicate is made.
  const phone = normalizePhone(useDebounced(useWatch({ control: form.control, name: 'phone' })));
  const changedPhone = phone && phone !== normalizePhone(customer?.phone ?? '');
  const matches = useRecord(
    `/customers/duplicates?phone=${encodeURIComponent(phone ?? '')}${customer ? `&excludeId=${customer.id}` : ''}`,
    matchSchema,
    !!changedPhone,
  );
  const found = changedPhone ? (matches.data ?? []) : [];

  const save = (then: 'profile' | 'vehicle') =>
    form.handleSubmit(async (values) => {
      setError(null);
      try {
        const body = { ...values, allowSharedPhone: different };
        let id = customer?.id;
        if (id) await api.send('PATCH', `/customers/${id}`, customerDetailSchema, body);
        else {
          ({ id } = await api.send('POST', '/customers', createdSchema, { ...body, requestId }));
        }
        setSaved(true);
        await api.refresh();
        toast.success(customer ? 'Changes saved' : 'Customer added');
        router.push(then === 'vehicle' ? `/vehicles/new?customerId=${id}` : `/customers/${id}`);
      } catch (failure) {
        setError(messageOf(failure));
      }
    });
  const busy = isSubmitting || saved;

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <BackLink href={customer ? `/customers/${customer.id}` : '/customers'}>
        {customer ? customer.fullName : 'Customers'}
      </BackLink>
      <PageHeader title={customer ? 'Edit customer' : 'Add customer'} />
      <form noValidate method="post" onSubmit={save('profile')} className="grid gap-4">
        <FormSection title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField form={form} name="fullName" label="Customer name" autoComplete="off" />
            <TextField
              form={form}
              name="phone"
              label="Phone number"
              type="tel"
              inputMode="tel"
              autoComplete="off"
            />
          </div>
          {found.length > 0 && (
            <div role="status" className="bg-warning-soft grid gap-2 rounded-md p-3 text-sm">
              <p className="text-warning font-semibold">This phone number is already recorded</p>
              <ul className="grid gap-1">
                {found.map((match) => (
                  <li key={match.id}>
                    <Link
                      href={`/customers/${match.id}`}
                      className="font-medium underline underline-offset-4"
                    >
                      Open {match.fullName}
                      {match.archivedAt ? ' (archived)' : ''}
                    </Link>
                  </li>
                ))}
              </ul>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={different}
                  onChange={(event) => setDifferent(event.target.checked)}
                  className="size-4"
                />
                This is a different person who shares the number
              </label>
            </div>
          )}
        </FormSection>
        <MoreDetails
          open={
            !!customer &&
            !!(customer.alternatePhone || customer.email || customer.address || customer.notes)
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              form={form}
              name="alternatePhone"
              label="Alternate phone"
              type="tel"
              inputMode="tel"
            />
            <TextField form={form} name="email" label="Email" type="email" />
          </div>
          <TextField form={form} name="address" label="Address" />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField form={form} name="city" label="City" />
            <TextField form={form} name="state" label="State" />
            <TextField form={form} name="postalCode" label="PIN code" inputMode="numeric" />
          </div>
          <NotesField form={form} name="notes" label="Internal notes" />
        </MoreDetails>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap justify-end gap-2">
          <CancelButton dirty={isDirty} fallback="/customers" />
          {!customer && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void save('vehicle')()}
            >
              Save and add vehicle
            </Button>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : customer ? 'Save changes' : 'Save customer'}
          </Button>
        </div>
      </form>
    </div>
  );
}
