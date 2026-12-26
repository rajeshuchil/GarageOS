'use client';

import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { useGarage } from '@/features/garage/garage-provider';
import { cn } from '@/lib/utils';

/** The order matters: each step needs the one before it. */
export const ONBOARDING_STEPS: {
  title: string;
  why: string;
  action: string;
  href?: string;
}[] = [
  {
    title: 'Complete your garage profile',
    why: 'Your name, address and GST number are printed on every bill you give a customer.',
    action: 'Open settings',
    href: '/settings',
  },
  {
    title: 'Add your first customer',
    why: 'A name and phone number, so you can call when the vehicle is ready.',
    action: 'Go to customers',
    href: '/customers',
  },
  {
    title: 'Register their vehicle',
    why: 'The registration number keeps the whole repair history in one place.',
    action: 'Go to vehicles',
    href: '/vehicles',
  },
  {
    title: 'Create a job card',
    why: 'Write down the problem, assign a mechanic and promise a delivery date.',
    action: 'Preview job card',
  },
  {
    title: 'Add your spare parts',
    why: 'GarageOS can then warn you before oil or brake shoes run out.',
    action: 'Go to spare parts',
    href: '/inventory',
  },
  {
    title: 'Make your first invoice',
    why: 'Turn the finished job card into a bill and record how it was paid.',
    action: 'Go to invoices',
    href: '/invoices',
  },
];

export function Onboarding() {
  const { setNewJobOpen, setMode } = useGarage();

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <PageHeader
        title="Set up your garage"
        description="Six steps, in order. Start with the first one; the rest can wait."
      />
      <ol className="bg-card divide-y rounded-lg border">
        {ONBOARDING_STEPS.map((step, index) => {
          const first = index === 0;
          const variant = first ? 'default' : 'outline';
          return (
            <li
              key={step.title}
              className={cn('flex gap-4 p-4 sm:items-center', first && 'bg-info-soft/50')}
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold',
                  first && 'bg-primary text-primary-foreground border-primary',
                )}
              >
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold">
                    {step.title}
                    {first && (
                      <span className="text-info ml-2 text-xs font-medium">Start here</span>
                    )}
                  </h2>
                  <p className="text-muted-foreground max-w-md text-sm">{step.why}</p>
                </div>
                {step.href ? (
                  <Button asChild variant={variant} size="sm" className="self-start sm:self-auto">
                    <Link href={step.href}>{step.action}</Link>
                  </Button>
                ) : (
                  <Button
                    variant={variant}
                    size="sm"
                    className="self-start sm:self-auto"
                    onClick={() => setNewJobOpen(true)}
                  >
                    {step.action}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="text-muted-foreground text-sm">
        This is what a newly registered garage will see. Progress is not saved yet.{' '}
        <button
          type="button"
          onClick={() => setMode('populated')}
          className="text-primary font-medium underline underline-offset-4"
        >
          See a busy garage instead
        </button>
      </p>
    </div>
  );
}
