'use client';

import { useRouter } from 'next/navigation';
import { useState, type ComponentProps, type ReactNode } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Field, Input, inputClass, Select } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from './kit';

interface Bound<T extends FieldValues> {
  form: UseFormReturn<T, unknown, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  name: Path<T>;
  label: string;
  hint?: string;
}

function bind<T extends FieldValues>({ form, name, hint }: Omit<Bound<T>, 'label'>) {
  const error = form.formState.errors[name]?.message as string | undefined;
  return {
    error,
    control: {
      id: name,
      'aria-invalid': !!error,
      'aria-describedby': error || hint ? `${name}-message` : undefined,
      ...form.register(name),
    },
  };
}

export function TextField<T extends FieldValues>({
  form,
  name,
  label,
  hint,
  ...input
}: Bound<T> & Omit<ComponentProps<'input'>, 'name' | 'form'>) {
  const { error, control } = bind({ form, name, hint });
  return (
    <Field id={name} label={label} hint={hint} error={error}>
      <Input {...input} {...control} />
    </Field>
  );
}

export function SelectField<T extends FieldValues>({
  form,
  name,
  label,
  children,
}: Bound<T> & { children: ReactNode }) {
  const { error, control } = bind({ form, name });
  return (
    <Field id={name} label={label} error={error}>
      <Select {...control}>{children}</Select>
    </Field>
  );
}

export function NotesField<T extends FieldValues>({ form, name, label }: Bound<T>) {
  const { error, control } = bind({ form, name });
  return (
    <Field id={name} label={label} error={error}>
      <textarea rows={3} className={cn(inputClass, 'h-auto py-2')} {...control} />
    </Field>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="bg-card grid gap-4 rounded-lg border p-4">
      <legend className="sr-only">{title}</legend>
      <h2 aria-hidden className="-mb-1 text-[15px] font-semibold">
        {title}
      </h2>
      {children}
    </fieldset>
  );
}

/** Optional fields, folded away until wanted so the common case stays short. */
export function MoreDetails({ open, children }: { open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="bg-card group rounded-lg border">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
        Additional details <span className="text-muted-foreground font-normal">(optional)</span>
      </summary>
      <div className="grid gap-4 border-t p-4">{children}</div>
    </details>
  );
}

/** Leaves the form, asking first if something typed would be lost. */
export function CancelButton({ dirty, fallback }: { dirty: boolean; fallback: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const leave = () => (window.history.length > 1 ? router.back() : router.push(fallback));
  return (
    <>
      <Button type="button" variant="ghost" onClick={() => (dirty ? setAsking(true) : leave())}>
        Cancel
      </Button>
      <ConfirmDialog
        open={asking}
        title="Discard what you typed?"
        confirm="Discard"
        onClose={() => setAsking(false)}
        onConfirm={leave}
      >
        It has not been saved.
      </ConfirmDialog>
    </>
  );
}
