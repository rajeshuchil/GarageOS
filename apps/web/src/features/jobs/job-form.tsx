'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createdSchema,
  jobPageSchema,
  MAX_ODOMETER_KM,
  mechanicListSchema,
  PRIORITIES,
  SERVICE_TYPES,
  vehicleDetailSchema,
  vehiclePageSchema,
  vehicleSummarySchema,
  type VehicleSummary,
} from '@garageos/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageHeader } from '@/components/shared/page-header';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { Field, Input, inputClass } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { useDebounced, useGarageApi, useRecord } from '@/features/records/api';
import {
  CancelButton,
  FormSection,
  NotesField,
  SelectField,
  TextField,
} from '@/features/records/form-kit';
import { BackLink, Loaded } from '@/features/records/kit';
import { ApiError, messageOf } from '@/lib/api-client';
import { formatKm, fromLocalInput } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

// What the form holds, as text. The API checks everything again.
const formSchema = z.object({
  complaints: z.string().trim().min(3, 'Write what the customer asked for').max(2000),
  serviceType: z.string(),
  priority: z.string(),
  odometerKm: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) <= MAX_ODOMETER_KM), {
      message: 'Enter whole kilometres',
    }),
  expected: z.string().refine((v) => !v || Date.parse(`${v}:00+05:30`) > Date.now() - 4 * 60_000, {
    message: 'This time has already passed',
  }),
  approvalRequired: z.boolean(),
  mechanicId: z.string(),
  tasks: z
    .string()
    .refine(
      (v) => lines(v).every((line) => line.length >= 3 && line.length <= 200),
      'Each task needs 3 to 200 characters',
    ),
});
type Values = z.infer<typeof formSchema>;

const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export function NewJob({ vehicleId, customerId }: { vehicleId?: string; customerId?: string }) {
  const preset = useRecord(
    `/vehicles/${encodeURIComponent(vehicleId ?? '')}`,
    vehicleDetailSchema,
    !!vehicleId,
  );
  if (!vehicleId) return <JobForm customerId={customerId} />;
  return (
    <Loaded query={preset} title="This vehicle could not be loaded">
      {(vehicle) => <JobForm vehicle={vehicle} />}
    </Loaded>
  );
}

function VehicleChooser({
  customerId,
  onChoose,
}: {
  customerId?: string;
  onChoose: (vehicle: VehicleSummary) => void;
}) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const found = useRecord(
    `/vehicles?${new URLSearchParams({ q, pageSize: '6' })}`,
    vehiclePageSchema,
    q.length >= 2,
  );
  const theirs = useRecord(
    `/customers/${encodeURIComponent(customerId ?? '')}/vehicles`,
    z.array(vehicleSummarySchema),
    !!customerId,
  );
  const items =
    q.length >= 2 ? found.data?.items : theirs.data?.filter((v) => v.archivedAt === null);

  return (
    <div className="grid gap-2">
      <Field id="vehicleSearch" label="Find the vehicle">
        <Input
          id="vehicleSearch"
          type="search"
          autoComplete="off"
          placeholder="Number plate, customer name or phone"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        />
      </Field>
      {items && (
        <ul aria-label="Matching vehicles" className="divide-y rounded-md border">
          {items.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onChoose(v)}
                className="hover:bg-accent flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm"
              >
                <Plate registration={v.registrationNumber} />
                <span className="font-medium">
                  {v.manufacturer} {v.model}
                </span>
                <span className="text-muted-foreground">{v.customerName}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && (
            <li className="text-muted-foreground px-3 py-2 text-sm">No vehicle matches.</li>
          )}
        </ul>
      )}
      <p className="text-muted-foreground text-sm">
        Not registered yet?{' '}
        <Link href="/vehicles/new?then=job" className="text-primary font-medium underline">
          Register the vehicle
        </Link>{' '}
        and come straight back here.
      </p>
    </div>
  );
}

function JobForm({
  vehicle: preset,
  customerId,
}: {
  vehicle?: VehicleSummary;
  customerId?: string;
}) {
  const api = useGarageApi();
  const router = useRouter();
  const [requestId] = useState(() => crypto.randomUUID());
  const [vehicle, setVehicle] = useState<VehicleSummary | null>(preset ?? null);
  const [noVehicle, setNoVehicle] = useState(false);
  const [error, setError] = useState<{ message: string; jobId?: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      complaints: '',
      serviceType: 'general_service',
      priority: 'normal',
      odometerKm: '',
      expected: '',
      approvalRequired: false,
      mechanicId: '',
      tasks: '',
    },
  });
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedWarning(isDirty && !saved);
  const expected = useWatch({ control: form.control, name: 'expected' });
  const mechanics = useRecord('/job-cards/mechanics', mechanicListSchema);
  const open = useRecord(
    `/job-cards?${new URLSearchParams({ vehicleId: vehicle?.id ?? '', pageSize: '1' })}`,
    jobPageSchema,
    !!vehicle && !saved,
  );
  const openJob = vehicle ? open.data?.items[0] : undefined;

  const save = form.handleSubmit(
    async ({ expected: when, tasks, mechanicId, ...values }) => {
      setError(null);
      if (!vehicle) return setNoVehicle(true);
      try {
        const { id } = await api.send('POST', '/job-cards', createdSchema, {
          ...values,
          requestId,
          vehicleId: vehicle.id,
          mechanicId: mechanicId || null,
          expectedDeliveryAt: fromLocalInput(when),
          tasks: lines(tasks),
        });
        setSaved(true);
        await api.refresh();
        toast.success('Job card created');
        router.push(`/job-cards/${id}`);
      } catch (failure) {
        const details = failure instanceof ApiError ? failure.details : undefined;
        setError({
          message: messageOf(failure),
          jobId: (details as { jobId?: string } | undefined)?.jobId,
        });
      }
    },
    () => !vehicle && setNoVehicle(true),
  );
  const busy = isSubmitting || saved;
  const last = vehicle?.latestOdometerKm;

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <BackLink href="/job-cards">Job cards</BackLink>
      <PageHeader title="New job card" description="One card for this visit." />
      <form noValidate method="post" onSubmit={save} className="grid gap-4">
        <FormSection title="Vehicle">
          {vehicle ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
              <Plate registration={vehicle.registrationNumber} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">
                  {vehicle.manufacturer} {vehicle.model}
                </p>
                <p className="text-muted-foreground">
                  {vehicle.customerName} · {vehicle.customerPhone}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setVehicle(null)}>
                Change vehicle
              </Button>
            </div>
          ) : (
            <VehicleChooser
              customerId={customerId}
              onChoose={(v) => {
                setVehicle(v);
                setNoVehicle(false);
              }}
            />
          )}
          <FormError>{noVehicle ? 'Choose a vehicle' : null}</FormError>
          {openJob && (
            <p role="status" className="bg-warning-soft rounded-md p-3 text-sm">
              <span className="text-warning font-semibold">Already in the workshop.</span>{' '}
              <Link href={`/job-cards/${openJob.id}`} className="font-medium underline">
                Open {openJob.number}
              </Link>
            </p>
          )}
        </FormSection>

        <FormSection title="Service">
          <NotesField form={form} name="complaints" label="Customer complaints" />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField form={form} name="serviceType" label="Service">
              {SERVICE_TYPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectField>
            <SelectField form={form} name="priority" label="Priority">
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </SelectField>
            <TextField
              form={form}
              name="odometerKm"
              label="Odometer reading in km"
              inputMode="numeric"
              autoComplete="off"
              hint={
                last === null || last === undefined
                  ? 'Leave empty if it cannot be read'
                  : `Last reading: ${formatKm(last)}`
              }
            />
            <TextField
              form={form}
              name="expected"
              label="Expected delivery"
              type="datetime-local"
              hint={expected ? undefined : 'Indian time. Optional.'}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4" {...form.register('approvalRequired')} />
            Needs the customer’s approval before repair
          </label>
        </FormSection>

        <FormSection title="Work">
          <SelectField form={form} name="mechanicId" label="Mechanic">
            <option value="">Assign later</option>
            {mechanics.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectField>
          <Field
            id="tasks"
            label="Repair tasks (optional)"
            hint="One task on each line"
            error={form.formState.errors.tasks?.message}
          >
            <textarea
              id="tasks"
              rows={4}
              className={cn(inputClass, 'h-auto py-2')}
              placeholder={'Replace engine oil\nInspect front brake'}
              {...form.register('tasks')}
            />
          </Field>
        </FormSection>

        <FormError>{error?.message}</FormError>
        {error?.jobId && (
          <Link
            href={`/job-cards/${error.jobId}`}
            className="text-primary justify-self-start text-sm font-medium underline"
          >
            Open the existing job card
          </Link>
        )}
        <div className="flex justify-end gap-2">
          <CancelButton dirty={isDirty} fallback="/job-cards" />
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Create job card'}
          </Button>
        </div>
      </form>
    </div>
  );
}
