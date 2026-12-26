'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Car, CircleCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, inputClass } from '@/components/ui/field';
import { useGarage } from '@/features/garage/garage-provider';
import { formatDate, formatRegistration } from '@/lib/format';
import { cn } from '@/lib/utils';
import { newJobSchema, type NewJob } from './new-job-schema';

/** A preview of the Phase 5 form: it checks the input but saves nothing. */
export function NewJobDialog() {
  const { newJobOpen, setNewJobOpen } = useGarage();
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const close = () => {
    setNewJobOpen(false);
    setDirty(false);
    setConfirmDiscard(false);
  };
  // Escape, the close button and clicking outside all ask before losing typed text.
  const requestClose = () => (dirty ? setConfirmDiscard(true) : close());

  return (
    <Dialog open={newJobOpen} onOpenChange={(open) => (open ? undefined : requestClose())}>
      <DialogContent>
        <div className="border-b px-5 py-4 pr-14">
          <DialogTitle className="text-base font-semibold">New job card</DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            Preview. You can try the form, but saving arrives in Phase 5.
          </DialogDescription>
        </div>
        <NewJobForm onDirtyChange={setDirty} onClose={requestClose} onDone={close} />

        <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
          <DialogContent hideClose className="top-[30dvh] max-w-sm p-5">
            <DialogTitle className="font-semibold">Discard this draft?</DialogTitle>
            <DialogDescription className="text-muted-foreground mt-1 text-sm">
              What you typed in the new job card will be cleared.
            </DialogDescription>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </Button>
              <Button variant="destructive" onClick={close}>
                Discard
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

function NewJobForm({
  onDirtyChange,
  onClose,
  onDone,
}: {
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const { snapshot, isDemo } = useGarage();
  const schema = useMemo(() => newJobSchema(snapshot.today), [snapshot.today]);
  const [checked, setChecked] = useState<NewJob | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewJob>({
    resolver: zodResolver(schema),
    defaultValues: {
      vehicleId: '',
      odometerKm: '',
      complaint: '',
      promisedOn: snapshot.today,
      mechanicId: '',
    },
  });

  if (!isDemo || snapshot.vehicles.length === 0) {
    return (
      <EmptyState
        icon={Car}
        title={isDemo ? 'Add a vehicle first' : 'Job cards arrive next'}
        action={
          <Button variant="outline" onClick={onDone}>
            Got it
          </Button>
        }
      >
        {isDemo
          ? 'A job card records work on one vehicle, so the customer and vehicle are added first.'
          : 'They are built in Phase 5. The customers and vehicles you add now will be ready to choose.'}
      </EmptyState>
    );
  }

  const vehicleLabel = (id: string) => {
    const vehicle = snapshot.vehicles.find((v) => v.id === id)!;
    const owner = snapshot.customers.find((c) => c.id === vehicle.customerId)!;
    return `${formatRegistration(vehicle.registration)} · ${vehicle.model} · ${owner.name}`;
  };

  if (checked) {
    return (
      <div role="status" className="overflow-y-auto p-5">
        <p className="flex items-center gap-2 font-semibold">
          <CircleCheck aria-hidden className="text-success size-5" />
          The details are valid. Nothing was saved.
        </p>
        <dl className="mt-3 grid gap-2 text-sm">
          <dd>{vehicleLabel(checked.vehicleId)}</dd>
          <dd className="text-muted-foreground">{checked.complaint}</dd>
          <dd>Promised for {formatDate(checked.promisedOn)}</dd>
        </dl>
        <Button className="mt-5" onClick={onDone}>
          Close preview
        </Button>
      </div>
    );
  }

  const invalid = (name: keyof NewJob) => ({
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `${name}-message` : undefined,
  });

  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) => {
        onDirtyChange(false);
        setChecked(values);
      })}
      onChange={() => onDirtyChange(true)}
      className="flex min-h-0 flex-col"
    >
      <div className="grid gap-4 overflow-y-auto p-5">
        <Field id="vehicleId" label="Vehicle" error={errors.vehicleId?.message}>
          <select
            id="vehicleId"
            className={inputClass}
            {...register('vehicleId')}
            {...invalid('vehicleId')}
          >
            <option value="">Choose a vehicle</option>
            {snapshot.vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {vehicleLabel(v.id)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="complaint" label="Customer’s complaint" error={errors.complaint?.message}>
          <textarea
            id="complaint"
            rows={3}
            placeholder="For example: front brake makes noise"
            className={cn(inputClass, 'h-auto py-2')}
            {...register('complaint')}
            {...invalid('complaint')}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="odometerKm" label="Odometer (km)" error={errors.odometerKm?.message}>
            <Input
              id="odometerKm"
              inputMode="numeric"
              {...register('odometerKm')}
              {...invalid('odometerKm')}
            />
          </Field>
          <Field id="promisedOn" label="Promised delivery" error={errors.promisedOn?.message}>
            <Input
              id="promisedOn"
              type="date"
              min={snapshot.today}
              {...register('promisedOn')}
              {...invalid('promisedOn')}
            />
          </Field>
        </div>
        <Field id="mechanicId" label="Mechanic" hint="Optional. You can assign someone later.">
          <select id="mechanicId" className={inputClass} {...register('mechanicId')}>
            <option value="">Not assigned yet</option>
            {snapshot.mechanics.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="flex justify-end gap-2 border-t px-5 py-3">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">Check details</Button>
      </div>
    </form>
  );
}
