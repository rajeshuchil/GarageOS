'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  garageDetailSchema,
  garageSchema,
  nameSchema,
  PASSWORD_MIN,
  passwordSchema,
  ROLE_LABEL,
  type GarageDetail,
  type GarageInput,
} from '@garageos/shared';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PasswordInput } from '@/components/ui/password-input';
import { Skeleton } from '@/components/ui/skeleton';
import { BasicFields, ExtraFields, LocationFields } from '@/features/garage/garage-fields';
import { useGarage } from '@/features/garage/garage-provider';
import { apiGet, apiSend, messageOf } from '@/lib/api-client';
import { authClient, authMessage, signOut } from '@/lib/auth-client';
import { useUnsavedWarning } from '@/lib/use-unsaved-warning';

export function SettingsPage() {
  return (
    <div className="grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader title="Settings" description="Your account and your garage’s details." />
      <Profile />
      <Password />
      <Garage />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function Profile() {
  const { me, role } = useGarage();
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(z.object({ name: nameSchema })),
    defaultValues: { name: me!.user.name },
  });
  useUnsavedWarning(isDirty);
  const { email, emailVerified } = me!.user;

  const save = handleSubmit(async ({ name }) => {
    const { error } = await authClient.updateUser({ name });
    if (error) return void toast.error(authMessage(error));
    reset({ name });
    toast.success('Your name was saved');
    router.refresh();
  });

  const verify = async () => {
    setSending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: '/settings' });
    setSending(false);
    if (error) return toast.error(authMessage(error));
    toast.success('Confirmation link created. See the development emails.');
  };

  return (
    <Panel title="Your profile" description={`${ROLE_LABEL[role]} in this garage`}>
      <form onSubmit={save} noValidate method="post" className="grid gap-4 p-4">
        <Field id="name" label="Full name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <Field
          id="account-email"
          label="Email"
          hint={emailVerified ? 'Confirmed.' : 'Not confirmed yet.'}
        >
          <Input id="account-email" value={email} readOnly />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save name'}
          </Button>
          {!emailVerified && (
            <Button
              type="button"
              variant="outline"
              disabled={sending}
              onClick={() => void verify()}
            >
              Send confirmation link
            </Button>
          )}
        </div>
      </form>
    </Panel>
  );
}

const passwordForm = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, {
    path: ['confirm'],
    message: 'The two passwords do not match',
  });

function Password() {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordForm),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });

  const save = handleSubmit(async ({ currentPassword, newPassword }) => {
    setError(null);
    const result = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    if (result.error) return setError(authMessage(result.error));
    reset();
    toast.success('Password changed. Other devices were signed out.');
  });

  const fields = [
    ['currentPassword', 'Current password', 'current-password'],
    ['newPassword', 'New password', 'new-password'],
    ['confirm', 'Confirm new password', 'new-password'],
  ] as const;

  return (
    <Panel title="Password" description={`At least ${PASSWORD_MIN} characters`}>
      <form onSubmit={save} noValidate method="post" className="grid gap-4 p-4">
        {fields.map(([name, label, autoComplete]) => (
          <Field key={name} id={name} label={label} error={errors[name]?.message}>
            <PasswordInput
              id={name}
              autoComplete={autoComplete}
              aria-invalid={!!errors[name]}
              {...register(name)}
            />
          </Field>
        ))}
        <FormError>{error}</FormError>
        <Button type="submit" className="justify-self-start" disabled={isSubmitting}>
          {isSubmitting ? 'Changing…' : 'Change password'}
        </Button>
      </form>
    </Panel>
  );
}

function Garage() {
  const { me } = useGarage();
  const garageId = me!.activeGarageId!;
  const garage = useQuery({
    queryKey: ['garage', garageId, 'detail'],
    queryFn: ({ signal }) => apiGet(`/garages/${garageId}`, garageDetailSchema, signal),
  });

  return (
    <Panel title="Garage details" description="Printed on bills when invoicing arrives">
      {garage.isPending ? (
        <Skeleton className="m-4 h-40" />
      ) : garage.isError ? (
        <ErrorState title="Details could not be loaded" onRetry={() => void garage.refetch()}>
          {messageOf(garage.error)}
        </ErrorState>
      ) : (
        <GarageForm key={garage.data.id} garage={garage.data} />
      )}
    </Panel>
  );
}

// The schema keeps only the fields a person can edit.
const toInput = (garage: GarageDetail): GarageInput => garageSchema.parse(garage);

function GarageForm({ garage }: { garage: GarageDetail }) {
  const { can } = useGarage();
  const editable = can('garage:update');
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<GarageInput>({
    resolver: zodResolver(garageSchema),
    defaultValues: toInput(garage),
  });
  const { isDirty, isSubmitting } = form.formState;
  useUnsavedWarning(isDirty);

  const save = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const saved = await apiSend('PATCH', `/garages/${garage.id}`, garageDetailSchema, values);
      form.reset(toInput(saved));
      queryClient.setQueryData(['garage', garage.id, 'detail'], saved);
      toast.success('Garage details saved');
      router.refresh();
    } catch (failure) {
      setError(messageOf(failure));
    }
  });

  return (
    <form onSubmit={save} noValidate method="post" className="grid gap-4 p-4">
      {!editable && (
        <p className="text-muted-foreground text-sm">Only the owner can change these.</p>
      )}
      <fieldset disabled={!editable} className="grid gap-4">
        <BasicFields form={form} />
        <LocationFields form={form} />
        <ExtraFields form={form} />
      </fieldset>
      <p className="text-muted-foreground text-sm">
        Currency {garage.currency} · Time zone {garage.timezone}
      </p>
      <FormError>{error}</FormError>
      {editable && (
        <div className="flex gap-2">
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save garage details'}
          </Button>
          {isDirty && (
            <Button type="button" variant="outline" onClick={() => form.reset()}>
              Undo changes
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
