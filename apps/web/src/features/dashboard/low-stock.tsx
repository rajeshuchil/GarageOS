'use client';

import { PackageCheck } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { useGarage } from '@/features/garage/garage-provider';
import { lowStock } from '@/features/garage/selectors';
import { cn } from '@/lib/utils';

export function LowStock() {
  const { snapshot, link } = useGarage();
  const parts = lowStock(snapshot);

  return (
    <Panel
      title="Parts to reorder"
      description="Below the minimum you keep on the shelf"
      actions={
        <Link
          href={link('/inventory')}
          className="text-primary rounded-sm text-[13px] font-medium hover:underline"
        >
          All spare parts
        </Link>
      }
    >
      {parts.length === 0 ? (
        <EmptyState icon={PackageCheck} title="No parts are running low">
          Parts that fall below their minimum are listed here.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {parts.map((part) => (
            <li key={part.id} className="flex items-center gap-4 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{part.name}</p>
                <p className="text-muted-foreground font-mono text-xs">{part.sku}</p>
              </div>
              <div className="w-28 shrink-0">
                <p className="text-right text-[13px] tabular-nums">
                  <strong
                    className={cn(part.level === 'out' ? 'text-destructive' : 'text-warning')}
                  >
                    {part.level === 'out' ? 'Out of stock' : `${part.stock} left`}
                  </strong>
                  <span className="text-muted-foreground"> / {part.minimum}</span>
                </p>
                <div aria-hidden className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                  <div
                    className={cn('h-full rounded-full', 'bg-warning')}
                    style={{ width: `${(part.stock / part.minimum) * 100}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
