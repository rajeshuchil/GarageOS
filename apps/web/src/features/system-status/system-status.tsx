'use client';

import type { ServicesHealth } from '@garageos/shared';
import { CircleCheck, CircleHelp, CircleX, LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useSystemStatus } from './use-system-status';

type DisplayStatus = 'up' | 'down' | 'unknown' | 'checking';
type ServiceName = keyof ServicesHealth['services'];

const SERVICES: { name: ServiceName; label: string; purpose: string; fix: string }[] = [
  {
    name: 'api',
    label: 'Backend API',
    purpose: 'Handles all garage business rules',
    fix: 'pnpm dev:api',
  },
  {
    name: 'database',
    label: 'Database',
    purpose: 'Stores all garage records',
    fix: 'pnpm db:up',
  },
  {
    name: 'ai',
    label: 'AI service (optional)',
    purpose: 'Will read supplier invoices in a later phase',
    fix: 'pnpm dev:ai',
  },
];

const STATUS_DISPLAY = {
  up: { text: 'Connected', icon: CircleCheck, className: 'text-success' },
  down: { text: 'Not connected', icon: CircleX, className: 'text-destructive' },
  unknown: { text: 'Unknown', icon: CircleHelp, className: 'text-muted-foreground' },
  checking: {
    text: 'Checking',
    icon: LoaderCircle,
    className: 'text-muted-foreground [&_svg]:motion-safe:animate-spin',
  },
};

function getSummary(services: ServicesHealth['services'] | undefined, failed: boolean) {
  if (failed) return 'The backend API is not answering, so the other services cannot be checked.';
  if (!services) return 'Checking the services…';
  if (services.database === 'down')
    return 'The database is not connected, so nothing can be saved.';
  if (services.ai === 'down') return 'Ready to use. Only the optional AI service is off.';
  return 'Everything is connected.';
}

export function SystemStatus() {
  const { data, isError, isFetching, dataUpdatedAt, errorUpdatedAt, refetch } = useSystemStatus();
  const checkedAt = Math.max(dataUpdatedAt, errorUpdatedAt);

  // After a failed check, older data must not be shown as if it were still true.
  const services = isError ? undefined : data?.services;

  const statusOf = (name: ServiceName): DisplayStatus => {
    if (isError) return name === 'api' ? 'down' : 'unknown';
    return services?.[name] ?? 'checking';
  };

  return (
    <section aria-labelledby="status-heading" className="bg-card mt-10 rounded-lg border">
      <div className="flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="min-w-0 flex-1 basis-60">
          <h2 id="status-heading" className="font-semibold">
            System status
          </h2>
          <p role="status" className="text-muted-foreground mt-1 text-sm">
            {getSummary(services, isError)}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw aria-hidden className={cn(isFetching && 'motion-safe:animate-spin')} />
          Check again
        </Button>
      </div>

      <ul className="divide-y border-y">
        {SERVICES.map(({ name, label, purpose, fix }) => {
          const status = statusOf(name);
          const { text, icon: Icon, className } = STATUS_DISPLAY[status];
          return (
            <li key={name} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground mt-0.5 text-sm">{purpose}</p>
                {status === 'down' && (
                  <p className="mt-2 text-sm">
                    To start it, run{' '}
                    <code className="bg-muted rounded-sm px-1.5 py-0.5 font-mono whitespace-nowrap">
                      {fix}
                    </code>
                  </p>
                )}
              </div>
              <p
                className={cn(
                  'flex shrink-0 items-center gap-1.5 text-sm font-medium [&_svg]:size-4',
                  className,
                )}
              >
                <Icon aria-hidden />
                {text}
              </p>
            </li>
          );
        })}
      </ul>

      <dl className="text-muted-foreground flex flex-wrap gap-x-8 gap-y-1 px-5 py-4 text-sm">
        <div className="flex gap-1.5">
          <dt>Environment:</dt>
          <dd className="text-foreground">{(!isError && data?.environment) || 'unknown'}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt>Last checked:</dt>
          <dd className="text-foreground tabular-nums">
            {checkedAt
              ? new Date(checkedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })
              : 'not yet'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
