'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { BUSINESS_TYPES, createGarageSchema, type GarageInput } from '@garageos/shared';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { BasicFields, EMPTY_GARAGE, LocationFields } from '@/features/garage/garage-fields';
import { apiSend, messageOf } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const STEPS = [
  { title: 'Your garage', fields: ['name', 'businessType', 'phone'] },
  { title: 'Location', fields: ['address', 'city', 'state', 'pinCode', 'email'] },
  { title: 'Review', fields: [] },
] as const;

interface Draft {
  values: GarageInput & { requestId: string };
  step: number;
}

/**
 * Three short steps. What is typed is kept in this browser until the garage is created, so
 * closing the page does not lose it. `storageKey` includes the user, so nobody else sees it.
 */
export function OnboardingWizard({ email, storageKey }: { email: string; storageKey: string }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [restored, setRestored] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const form = useForm<GarageInput & { requestId: string }>({
    resolver: zodResolver(createGarageSchema) as never,
    defaultValues: { ...EMPTY_GARAGE, email, requestId: '' },
  });
  const { reset, getValues, subscribe } = form;

  useEffect(() => {
    let draft: Draft | null = null;
    try {
      draft = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Draft | null;
    } catch {
      // A damaged draft is simply ignored.
    }
    if (draft) {
      reset(draft.values);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable here
      setStep(draft.step);
    }
    // One ID per draft: sending the same draft twice creates one garage.
    if (!getValues('requestId')) reset({ ...getValues(), requestId: crypto.randomUUID() });
    setRestored(true);
  }, [storageKey, reset, getValues]);

  useEffect(() => {
    if (!restored || leaving) return;
    const save = () =>
      localStorage.setItem(storageKey, JSON.stringify({ values: getValues(), step }));
    save();
    return subscribe({ formState: { values: true }, callback: save });
  }, [restored, leaving, step, storageKey, getValues, subscribe]);

  const go = (next: number) => {
    setStep(next);
    setError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const forward = async () => {
    const fields = STEPS[step]!.fields;
    if (await form.trigger([...fields], { shouldFocus: true })) go(step + 1);
  };

  const create = form.handleSubmit(
    async () => {
      setError(null);
      try {
        await apiSend('POST', '/garages', z.object({ garageId: z.string() }), getValues());
        setLeaving(true);
        localStorage.removeItem(storageKey);
        // A full page load on purpose: nothing cached from before may survive.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/dashboard');
      } catch (failure) {
        setError(messageOf(failure));
      }
    },
    () => setError('Something is missing. Go back and check the earlier steps.'),
  );

  const values = getValues();
  const review = [
    ['Garage name', values.name],
    ['Type', BUSINESS_TYPES.find((t) => t.value === values.businessType)?.label],
    ['Mobile', values.phone],
    ['Address', values.address],
    ['City', `${values.city} ${values.pinCode}`],
    ['State', values.state],
    ['Contact email', values.email],
  ];
  const busy = form.formState.isSubmitting || leaving;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <ol aria-label="Progress" className="grid grid-cols-3 gap-2">
        {STEPS.map(({ title }, index) => (
          <li
            key={title}
            aria-current={index === step ? 'step' : undefined}
            className={cn(
              'flex items-center gap-1.5 border-t-[3px] pt-2 text-[13px] font-medium',
              index < step && 'border-success',
              index === step ? 'border-primary' : index > step && 'text-muted-foreground',
            )}
          >
            {index < step ? (
              <Check aria-label="Done" className="text-success size-3.5" />
            ) : (
              <span aria-hidden>{index + 1}.</span>
            )}
            {title}
          </li>
        ))}
      </ol>

      <form
        noValidate
        method="post"
        onSubmit={(event) => {
          event.preventDefault();
          void (step < 2 ? forward() : create());
        }}
        className="bg-card grid gap-4 rounded-lg border p-4 sm:p-6"
      >
        <h2 ref={headingRef} tabIndex={-1} className="font-semibold outline-none">
          {['Tell us about your garage', 'Where is it?', 'Check and finish'][step]}
        </h2>
        {step === 0 && <BasicFields form={form as never} />}
        {step === 1 && <LocationFields form={form as never} />}
        {step === 2 && (
          <>
            <dl className="divide-y border-y text-sm">
              {review.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-muted-foreground text-sm">
              You will be the owner. You can invite your team and add a GSTIN afterwards.
            </p>
          </>
        )}
        <FormError>{error}</FormError>
        <div className="flex justify-between gap-2">
          {step > 0 ? (
            <Button type="button" variant="outline" onClick={() => go(step - 1)} disabled={busy}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={!restored || busy}>
            {step < 2 ? 'Continue' : busy ? 'Creating…' : 'Create garage'}
          </Button>
        </div>
      </form>
    </div>
  );
}
