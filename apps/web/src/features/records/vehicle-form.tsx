'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createdSchema,
  customerDetailSchema,
  customerSchema,
  FUEL_TYPES,
  MAX_ODOMETER_KM,
  normalizeRegistration,
  VEHICLE_TYPES,
  vehicleDetailSchema,
  vehiclePageSchema,
  vehicleSchema,
  type VehicleDetail,
  type VehicleInput,
} from '@garageos/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { plateText } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { ApiError, messageOf } from '@/lib/api-client';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';
import { useDebounced, useGarageApi, useRecord } from './api';
import { CustomerPicker, type Owner } from './customer-picker';
import {
  CancelButton,
  FormSection,
  MoreDetails,
  NotesField,
  SelectField,
  TextField,
} from './form-kit';
import { BackLink, Loaded } from './kit';

// Suggestions only. Anything else can be typed.
const MANUFACTURERS = [
  'Ather',
  'Bajaj',
  'Hero',
  'Honda',
  'Hyundai',
  'Kia',
  'Mahindra',
  'Maruti Suzuki',
  'Ola Electric',
  'Royal Enfield',
  'Suzuki',
  'Tata',
  'Toyota',
  'TVS',
  'Yamaha',
];

export function NewVehicle({ customerId, then }: { customerId?: string; then?: 'job' }) {
  const customer = useRecord(
    `/customers/${encodeURIComponent(customerId ?? '')}`,
    customerDetailSchema,
    !!customerId,
  );
  if (!customerId) return <VehicleForm then={then} />;
  return (
    <Loaded query={customer} title="This customer could not be loaded">
      {(c) => <VehicleForm then={then} owner={{ kind: 'existing', customer: c }} />}
    </Loaded>
  );
}

export function EditVehicle({ id }: { id: string }) {
  const vehicle = useRecord(`/vehicles/${id}`, vehicleDetailSchema);
  return (
    <Loaded query={vehicle} title="This vehicle could not be loaded">
      {(v) => (
        <VehicleForm
          vehicle={v}
          owner={{
            kind: 'existing',
            customer: { id: v.customerId, fullName: v.customerName, phone: v.customerPhone },
          }}
        />
      )}
    </Loaded>
  );
}

function VehicleForm({
  vehicle,
  owner: initialOwner = null,
  then,
}: {
  vehicle?: VehicleDetail;
  owner?: Owner;
  /** "job": the person came here from a new job card, so go back to it. */
  then?: 'job';
}) {
  const api = useGarageApi();
  const router = useRouter();
  const [requestId] = useState(() => crypto.randomUUID());
  const [owner, setOwner] = useState<Owner>(initialOwner);
  const [ownerErrors, setOwnerErrors] = useState<{
    owner?: string;
    fullName?: string;
    phone?: string;
  }>({});
  const [odometer, setOdometer] = useState('');
  const [error, setError] = useState<{ message: string; vehicleId?: string } | null>(null);
  const [sharedPhone, setSharedPhone] = useState(false);
  const [saved, setSaved] = useState(false);
  const form = useForm<VehicleInput>({
    resolver: zodResolver(vehicleSchema) as never,
    defaultValues: vehicle
      ? {
          ...(vehicleSchema.parse(vehicle) as VehicleInput),
          manufacturingYear: vehicle.manufacturingYear ?? '',
        }
      : {
          registrationNumber: '',
          manufacturer: '',
          model: '',
          variant: '',
          vehicleType: '' as VehicleInput['vehicleType'],
          fuelType: 'petrol',
          manufacturingYear: '',
          colour: '',
          chassisNumber: '',
          engineNumber: '',
          notes: '',
        },
  });
  const { isDirty, isSubmitting } = form.formState;
  const dirty = isDirty || !!odometer || owner?.kind === 'new';
  useUnsavedWarning(dirty && !saved);

  // Say at once if this plate is already here, before anything else is typed.
  const plate = normalizeRegistration(
    useDebounced(useWatch({ control: form.control, name: 'registrationNumber' })),
  );
  const changedPlate =
    plate.length >= 4 && plate !== normalizeRegistration(vehicle?.registrationNumber ?? '');
  const existing = useRecord(
    `/vehicles?${new URLSearchParams({ q: plate, pageSize: '5' })}`,
    vehiclePageSchema,
    changedPlate,
  );
  const match = changedPlate
    ? existing.data?.items.find((v) => normalizeRegistration(v.registrationNumber) === plate)
    : undefined;

  const checkOwner = () => {
    const errors: typeof ownerErrors = {};
    if (!owner) errors.owner = 'Choose a customer, or add a new one';
    if (owner?.kind === 'new') {
      const result = customerSchema.safeParse(owner);
      for (const issue of result.error?.issues ?? []) {
        errors[issue.path[0] as 'fullName' | 'phone'] = issue.message;
      }
    }
    setOwnerErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const save = form.handleSubmit(
    async (values) => {
      setError(null);
      const km = odometer.trim();
      if (km && !(/^\d+$/.test(km) && Number(km) <= MAX_ODOMETER_KM)) {
        return setError({ message: 'Enter the odometer reading in whole kilometres.' });
      }
      if (!checkOwner()) return;
      try {
        let id = vehicle?.id;
        const customerId = owner!.kind === 'existing' ? owner!.customer.id : undefined;
        if (id) {
          await api.send('PATCH', `/vehicles/${id}`, vehicleDetailSchema, {
            ...values,
            customerId,
          });
        } else {
          ({ id } = await api.send('POST', '/vehicles', createdSchema, {
            ...values,
            requestId,
            customerId,
            customer:
              owner!.kind === 'new'
                ? { fullName: owner!.fullName, phone: owner!.phone, allowSharedPhone: sharedPhone }
                : undefined,
            odometerKm: km,
          }));
        }
        setSaved(true);
        await api.refresh();
        toast.success(vehicle ? 'Changes saved' : 'Vehicle registered');
        router.push(then === 'job' ? `/job-cards/new?vehicleId=${id}` : `/vehicles/${id}`);
      } catch (failure) {
        const details = failure instanceof ApiError ? failure.details : undefined;
        setError({
          message: messageOf(failure),
          vehicleId: (details as { vehicleId?: string } | undefined)?.vehicleId,
        });
        if (failure instanceof ApiError && failure.code === 'DUPLICATE_PHONE') {
          setSharedPhone(false);
          setOwnerErrors({ phone: 'Already recorded for another customer' });
        }
      }
    },
    () => void checkOwner(),
  );
  const busy = isSubmitting || saved;
  const phoneTaken = ownerErrors.phone?.startsWith('Already');

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4">
      <BackLink href={vehicle ? `/vehicles/${vehicle.id}` : '/vehicles'}>
        {vehicle ? plateText(vehicle.registrationNumber) : 'Vehicles'}
      </BackLink>
      <PageHeader
        title={vehicle ? 'Edit vehicle' : 'Add vehicle'}
        description={vehicle ? undefined : 'Start with the number plate.'}
      />
      <form noValidate method="post" onSubmit={save} className="grid gap-4">
        <FormSection title="Vehicle">
          <TextField
            form={form}
            name="registrationNumber"
            label="Registration number"
            placeholder="KA 19 AB 1234"
            autoComplete="off"
            autoCapitalize="characters"
          />
          {match && match.id !== vehicle?.id && (
            <div role="status" className="bg-warning-soft rounded-md p-3 text-sm">
              <p className="text-warning font-semibold">
                Already registered{match.archivedAt ? ' (archived)' : ''}
              </p>
              <p>
                {match.manufacturer} {match.model}, {match.customerName}
              </p>
              <Link
                href={`/vehicles/${match.id}`}
                className="font-medium underline underline-offset-4"
              >
                Open this vehicle
              </Link>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              form={form}
              name="manufacturer"
              label="Manufacturer"
              list="manufacturers"
              autoComplete="off"
            />
            <TextField form={form} name="model" label="Model" autoComplete="off" />
            <SelectField form={form} name="vehicleType" label="Vehicle type">
              <option value="">Choose one</option>
              {VEHICLE_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>
            <SelectField form={form} name="fuelType" label="Fuel type">
              {FUEL_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>
          </div>
          <datalist id="manufacturers">
            {MANUFACTURERS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {!vehicle && (
            <Field id="odometerKm" label="Odometer reading in km (optional)">
              <Input
                id="odometerKm"
                inputMode="numeric"
                autoComplete="off"
                value={odometer}
                onChange={(event) => setOdometer(event.target.value)}
              />
            </Field>
          )}
        </FormSection>

        <FormSection title="Customer">
          <CustomerPicker
            owner={owner}
            onChange={(next) => {
              setOwner(next);
              setOwnerErrors({});
            }}
            errors={ownerErrors}
            allowNew={!vehicle}
          />
          {phoneTaken && owner?.kind === 'new' && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={sharedPhone}
                onChange={(event) => setSharedPhone(event.target.checked)}
                className="size-4"
              />
              This is a different person who shares the number
            </label>
          )}
        </FormSection>

        <MoreDetails
          open={!!vehicle && !!(vehicle.variant || vehicle.manufacturingYear || vehicle.colour)}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField form={form} name="variant" label="Variant" />
            <TextField
              form={form}
              name="manufacturingYear"
              label="Year of manufacture"
              inputMode="numeric"
              maxLength={4}
            />
            <TextField form={form} name="colour" label="Colour" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField form={form} name="chassisNumber" label="Chassis number (VIN)" />
            <TextField form={form} name="engineNumber" label="Engine number" />
          </div>
          <NotesField form={form} name="notes" label="Notes" />
        </MoreDetails>

        <FormError>{error?.message}</FormError>
        {error?.vehicleId && (
          <Link
            href={`/vehicles/${error.vehicleId}`}
            className="text-primary justify-self-start text-sm font-medium underline"
          >
            Open the existing vehicle
          </Link>
        )}
        <div className="flex justify-end gap-2">
          <CancelButton dirty={dirty} fallback="/vehicles" />
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : vehicle ? 'Save changes' : 'Save vehicle'}
          </Button>
        </div>
      </form>
    </div>
  );
}
