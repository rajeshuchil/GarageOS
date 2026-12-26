'use client';

import type { LucideIcon } from 'lucide-react';
import { Check } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { comingSoon } from '@/lib/preview';

/** The foundation of a page whose feature is planned: what it is for and when it arrives. */
export function FeaturePage({
  title,
  description,
  icon,
  emptyTitle,
  abilities,
  action,
  phase,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  emptyTitle: string;
  abilities: string[];
  action?: string;
  phase: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader title={title} description={description} />
      <div className="bg-card rounded-lg border">
        <EmptyState
          icon={icon}
          title={emptyTitle}
          className="py-14"
          action={action && <Button onClick={() => comingSoon(title, phase)}>{action}</Button>}
        >
          <p>This page is planned for Phase {phase}. There you will be able to:</p>
          <ul className="mt-3 grid gap-1.5 text-left">
            {abilities.map((ability) => (
              <li key={ability} className="flex gap-2">
                <Check aria-hidden className="mt-1 size-3.5 shrink-0" />
                {ability}
              </li>
            ))}
          </ul>
        </EmptyState>
      </div>
      {children}
    </div>
  );
}
