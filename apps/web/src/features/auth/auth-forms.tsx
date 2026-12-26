'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { emailSchema, nameSchema, PASSWORD_MIN, passwordSchema } from '@garageos/shared';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useForm, type FieldValues, type UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PasswordInput } from '@/components/ui/password-input';
import { authClient, authMessage } from '@/lib/auth-client';

const linkClass = 'text-primary font-medium underline underline-offset-4';

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <p className="text-muted-foreground mt-1 text-sm">{children}</p>}
    </div>
  );
}

const described = (id: string, error: unknown, hint = false) => ({
  id,
  'aria-invalid': !!error,
  'aria-describedby': error || hint ? `${id}-message` : undefined,
});

/** Shows the server's refusal above the button and blocks a second submit while waiting. */
function useSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  send: (values: T) => Promise<{ error: Parameters<typeof authMessage>[0] | null }>,
  onDone: () => void,
) {
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    const result = await send(values);
    if (result.error) return setError(authMessage(result.error));
    setLeaving(true);
    onDone();
  });
  return { submit, error, busy: form.formState.isSubmitting || leaving };
}

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

export function LoginForm({ next, query }: { next: string; query: string }) {
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { submit, error, busy } = useSubmit(
    form,
    (values) => authClient.signIn.email(values),
    () => window.location.assign(next),
  );
  const errors = form.formState.errors;

  return (
    <>
      <Heading title="Sign in">Welcome back. Your garage is where you left it.</Heading>
      <form onSubmit={submit} noValidate method="post" className="grid gap-4">
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            {...described('email', errors.email)}
            {...form.register('email')}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <PasswordInput
            autoComplete="current-password"
            {...described('password', errors.password)}
            {...form.register('password')}
          />
        </Field>
        <Link href="/forgot-password" className={`${linkClass} justify-self-end text-sm`}>
          Forgot password?
        </Link>
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p className="text-muted-foreground mt-4 text-sm">
        New to GarageOS?{' '}
        <Link href={`/register${query}`} className={linkClass}>
          Create an account
        </Link>
      </p>
    </>
  );
}

const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'The two passwords do not match',
  });

export function RegisterForm({
  invite,
  next,
  query,
  email,
}: {
  invite: string | null;
  next: string;
  query: string;
  /** The invited address. The account must use it, so it cannot be changed. */
  email?: string;
}) {
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: email ?? '', password: '', confirm: '' },
  });
  const { submit, error, busy } = useSubmit(
    form,
    ({ name, email, password }) =>
      authClient.signUp.email({ name, email, password, callbackURL: '/dashboard' }),
    () => window.location.assign(invite ? next : '/onboarding'),
  );
  const errors = form.formState.errors;

  return (
    <>
      <Heading title="Create your account">
        {invite
          ? 'Then you can join the garage that invited you.'
          : 'Step one. Your garage comes next.'}
      </Heading>
      <form onSubmit={submit} noValidate method="post" className="grid gap-4">
        <Field id="name" label="Full name" error={errors.name?.message}>
          <Input
            autoComplete="name"
            {...described('name', errors.name)}
            {...form.register('name')}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="email"
            readOnly={!!email}
            {...described('email', errors.email)}
            {...form.register('email')}
          />
        </Field>
        <Field
          id="password"
          label="Password"
          hint={`At least ${PASSWORD_MIN} characters. A short sentence works well.`}
          error={errors.password?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            {...described('password', errors.password, true)}
            {...form.register('password')}
          />
        </Field>
        <Field id="confirm" label="Confirm password" error={errors.confirm?.message}>
          <PasswordInput
            autoComplete="new-password"
            {...described('confirm', errors.confirm)}
            {...form.register('confirm')}
          />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="text-muted-foreground mt-4 text-sm">
        Already have an account?{' '}
        <Link href={`/login${query}`} className={linkClass}>
          Sign in
        </Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(z.object({ email: emailSchema })),
    defaultValues: { email: '' },
  });
  const { submit, error, busy } = useSubmit(
    form,
    ({ email }) => authClient.requestPasswordReset({ email }),
    () => setSent(form.getValues('email')),
  );
  const errors = form.formState.errors;

  return (
    <>
      <Heading title="Reset your password">
        Enter your email and we will send a link to choose a new one.
      </Heading>
      {sent ? (
        <p role="status" className="bg-success-soft text-success rounded-md px-3 py-2 text-sm">
          If an account exists for {sent}, a link is on its way. It works for one hour.{' '}
          <Link href="/dev/emails" target="_blank" className="underline">
            Open the development emails
          </Link>
        </p>
      ) : (
        <form onSubmit={submit} noValidate method="post" className="grid gap-4">
          <Field id="email" label="Email" error={errors.email?.message}>
            <Input
              type="email"
              autoComplete="email"
              {...described('email', errors.email)}
              {...form.register('email')}
            />
          </Field>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
      <p className="mt-4 text-sm">
        <Link href="/login" className={linkClass}>
          Back to sign in
        </Link>
      </p>
    </>
  );
}

const resetSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'The two passwords do not match',
  });

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [done, setDone] = useState(false);
  const form = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirm: '' },
  });
  const { submit, error, busy } = useSubmit(
    form,
    ({ password }) => authClient.resetPassword({ newPassword: password, token: token! }),
    () => setDone(true),
  );
  const errors = form.formState.errors;

  return (
    <>
      <Heading title="Choose a new password" />
      {done ? (
        <p role="status" className="bg-success-soft text-success rounded-md px-3 py-2 text-sm">
          Your password was changed, and you were signed out everywhere.
        </p>
      ) : !token ? (
        <FormError>This link is not complete. Ask for a new one.</FormError>
      ) : (
        <form onSubmit={submit} noValidate method="post" className="grid gap-4">
          <Field
            id="password"
            label="New password"
            hint={`At least ${PASSWORD_MIN} characters.`}
            error={errors.password?.message}
          >
            <PasswordInput
              autoComplete="new-password"
              {...described('password', errors.password, true)}
              {...form.register('password')}
            />
          </Field>
          <Field id="confirm" label="Confirm new password" error={errors.confirm?.message}>
            <PasswordInput
              autoComplete="new-password"
              {...described('confirm', errors.confirm)}
              {...form.register('confirm')}
            />
          </Field>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </Button>
        </form>
      )}
      <p className="mt-4 flex gap-4 text-sm">
        <Link href="/login" className={linkClass}>
          Go to sign in
        </Link>
        {!done && (
          <Link href="/forgot-password" className={linkClass}>
            Ask for a new link
          </Link>
        )}
      </p>
    </>
  );
}
