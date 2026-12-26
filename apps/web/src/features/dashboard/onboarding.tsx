'use client';

import { Check, ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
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

/** `records` says what a real garage already has, so those steps show as done. */
export function Onboarding({
  records,
  embedded = false,
}: {
  records?: { customers: number; vehicles: number };
  embedded?: boolean;
}) {
  const { setNewJobOpen, setMode, isDemo, can, link } = useGarage();

  if (!isDemo && !can('jobs:manage')) {
    return (
      <div className="bg-card rounded-lg border">
        <EmptyState icon={ClipboardList} title="No work assigned to you yet" className="py-14">
          Vehicles assigned to you will appear here when job cards arrive in a later update.
        </EmptyState>
      </div>
    );
  }

  // A real garage has already saved its profile; next comes the team, if this person can invite.
  const steps = isDemo
    ? ONBOARDING_STEPS
    : [
        {
          ...ONBOARDING_STEPS[0]!,
          title: 'Garage profile saved',
          action: 'Review profile',
          done: true,
        },
        ...(can('team:manage')
          ? [
              {
                title: 'Invite your team',
                why: 'Each person signs in with their own account and sees what their role allows.',
                action: 'Open team',
                href: '/team',
              },
            ]
          : []),
        ...ONBOARDING_STEPS.slice(1).map((step) => {
          if (step.href === '/customers') {
            return records?.customers
              ? { ...step, action: 'View customers', done: true }
              : { ...step, action: 'Add customer', href: '/customers/new' };
          }
          if (step.href === '/vehicles') {
            return records?.vehicles
              ? { ...step, action: 'View vehicles', done: true }
              : { ...step, action: 'Add vehicle', href: '/vehicles/new' };
          }
          return step;
        }),
      ];
  const next = steps.findIndex((step) => !('done' in step));
  const Title = embedded ? 'h3' : 'h2';

  return (
    <div className={cn('grid w-full gap-4', !embedded && 'mx-auto max-w-3xl')}>
      {embedded ? (
        <h2 className="text-[15px] font-semibold">Setup progress</h2>
      ) : (
        <PageHeader
          title="Set up your garage"
          description={
            isDemo
              ? 'Six steps, in order. Start with the first one; the rest can wait.'
              : 'Your garage is ready. These steps come next, in order.'
          }
        />
      )}
      <ol className="bg-card divide-y rounded-lg border">
        {steps.map((step, index) => {
          const done = 'done' in step;
          const current = index === next;
          const variant = current ? 'default' : 'outline';
          return (
            <li
              key={step.title}
              className={cn(
                'flex gap-4 sm:items-center',
                embedded ? 'items-center px-4 py-2' : 'p-4',
                current && 'bg-info-soft/50',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'grid shrink-0 place-items-center rounded-full border text-sm font-semibold',
                  embedded ? 'size-6 text-xs' : 'size-8',
                  current && 'bg-primary text-primary-foreground border-primary',
                  done && 'bg-success-soft text-success border-transparent',
                )}
              >
                {done ? <Check className="size-4" /> : index + 1}
              </span>
              <div
                className={cn(
                  'flex min-w-0 flex-1 gap-3 sm:flex-row sm:items-center sm:justify-between',
                  embedded ? 'items-center justify-between' : 'flex-col',
                )}
              >
                <div>
                  <Title className={cn(embedded ? 'text-sm font-medium' : 'font-semibold')}>
                    {step.title}
                    {current && (
                      <span className="text-info ml-2 text-xs font-medium">
                        {isDemo ? 'Start here' : 'Next'}
                      </span>
                    )}
                    {done && <span className="sr-only">, done</span>}
                  </Title>
                  {!embedded && (
                    <p className="text-muted-foreground max-w-md text-sm">{step.why}</p>
                  )}
                </div>
                {step.href ? (
                  <Button
                    asChild
                    variant={variant}
                    size="sm"
                    className="shrink-0 self-start sm:self-auto"
                  >
                    <Link href={link(step.href)}>{step.action}</Link>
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
      {isDemo ? (
        <p className="text-muted-foreground text-sm">
          This is what a newly registered garage sees. Nothing is saved in the demo.{' '}
          <button
            type="button"
            onClick={() => setMode('populated')}
            className="text-primary font-medium underline underline-offset-4"
          >
            See a busy garage instead
          </button>
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">
          Job cards, spare parts and invoices are not built yet.{' '}
          <Link href="/demo" className="text-primary font-medium underline underline-offset-4">
            See how a busy garage will look
          </Link>
        </p>
      )}
    </div>
  );
}
