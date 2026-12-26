'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Panel } from '@/components/shared/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { useGarage } from '@/features/garage/garage-provider';
import {
  collections,
  completedServices,
  outstanding,
  RANGES,
  type RangeKey,
} from '@/features/garage/selectors';
import type { PaymentMethod } from '@/features/garage/types';
import { formatHour, formatMoney, formatMoneyShort, formatShortDate, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Trend } from './trend';

// The chart library is large, so it is loaded after the rest of the page.
const MoneyChart = dynamic(() => import('./money-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-full" />,
});

const METHODS: { key: PaymentMethod; label: string; color: string }[] = [
  { key: 'upi', label: 'UPI', color: 'bg-(--chart-1)' },
  { key: 'cash', label: 'Cash', color: 'bg-(--chart-2)' },
  { key: 'card', label: 'Card', color: 'bg-(--chart-3)' },
];

export function MoneyPanel({ range, className }: { range: RangeKey; className?: string }) {
  const { snapshot } = useGarage();
  const [view, setView] = useState<'money' | 'services'>('money');
  const [asTable, setAsTable] = useState(false);

  const money = collections(snapshot, range);
  const services = completedServices(snapshot, range);
  const due = outstanding(snapshot);
  const { comparedWith, label: rangeLabel } = RANGES.find((r) => r.key === range)!;
  const isMoney = view === 'money';

  const label = (key: string) =>
    range === 'today' ? formatHour(Number(key)) : formatShortDate(key);
  const points = isMoney
    ? money.buckets.map((b) => ({ label: label(b.key), value: b.paise, previous: b.previousPaise }))
    : range === 'today'
      ? [{ label: 'Today', value: services.total, previous: services.previousTotal }]
      : services.buckets.map((b) => ({
          label: label(b.key),
          value: b.count,
          previous: b.previousCount,
        }));
  const format = isMoney ? formatMoney : (n: number) => String(n);
  const name = isMoney ? 'Collected' : 'Completed';

  const figure = (selected: boolean) =>
    cn(
      'hover:bg-muted/70 flex flex-col items-start gap-1 px-4 py-3 text-left border-b-2 border-b-transparent focus-visible:-outline-offset-2',
      selected && 'border-b-primary',
    );

  return (
    <Panel
      title="Money and work"
      description={rangeLabel === 'Today' ? 'Today so far' : `${rangeLabel}, up to today`}
      className={className}
      actions={
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => setAsTable(!asTable)}
          className="text-primary rounded-sm text-[13px] font-medium hover:underline"
        >
          {asTable ? 'Show chart' : 'Show as table'}
        </button>
      }
    >
      <div className="grid grid-cols-2 border-b sm:grid-cols-3">
        <button
          type="button"
          aria-pressed={isMoney}
          onClick={() => setView('money')}
          className={figure(isMoney)}
        >
          <span className="text-muted-foreground text-[13px]">Collected</span>
          <span data-testid="collected" className="text-2xl font-semibold tabular-nums">
            {formatMoney(money.total)}
          </span>
          <Trend now={money.total} before={money.previousTotal} comparedWith={comparedWith} />
        </button>
        <button
          type="button"
          aria-pressed={!isMoney}
          onClick={() => setView('services')}
          className={figure(!isMoney)}
        >
          <span className="text-muted-foreground text-[13px]">Services completed</span>
          <span className="text-2xl font-semibold tabular-nums">{services.total}</span>
          <Trend now={services.total} before={services.previousTotal} comparedWith={comparedWith} />
        </button>
        <div className="col-span-2 flex flex-col items-start gap-1 border-t px-4 py-3 sm:col-span-1 sm:border-t-0 sm:border-l">
          <span className="text-muted-foreground text-[13px]">Still to collect</span>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(due.paise)}</span>
          <p className="text-muted-foreground text-xs">
            {plural(due.count, 'bill')}
            {due.overdueCount > 0 && (
              <span className="text-destructive font-semibold">
                , {formatMoney(due.overduePaise)} over 7 days old
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-3 pt-2 pb-3">
        <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-xs">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-[2px] bg-(--chart-1)" />
            {name}, this period
          </span>
          <span className="flex items-center gap-1.5">
            <svg aria-hidden width="18" height="2" className="shrink-0">
              <line
                x1="0"
                y1="1"
                x2="18"
                y2="1"
                stroke="var(--chart-previous)"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
            </svg>
            {comparedWith[0]!.toUpperCase() + comparedWith.slice(1)}
          </span>
        </p>
        <div className="h-56">
          {asTable ? (
            <div tabIndex={0} className="h-full overflow-y-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-muted-foreground border-b text-right text-xs">
                    <th scope="col" className="py-1.5 text-left font-medium">
                      {range === 'today' ? 'Hour' : 'Date'}
                    </th>
                    <th scope="col" className="font-medium">
                      {name}
                    </th>
                    <th scope="col" className="font-medium">
                      Previous
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y tabular-nums">
                  {points.map((p) => (
                    <tr key={p.label} className="text-right">
                      <th scope="row" className="py-1.5 text-left font-normal">
                        {p.label}
                      </th>
                      <td>{format(p.value)}</td>
                      <td className="text-muted-foreground">{format(p.previous)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <MoneyChart
              data={points}
              name={name}
              format={format}
              formatTick={isMoney ? formatMoneyShort : format}
            />
          )}
        </div>
      </div>

      <div className="border-t px-4 py-3">
        <p className="text-muted-foreground mb-2 text-xs">How customers paid in this period</p>
        <div aria-hidden className="bg-muted flex h-2 gap-0.5 overflow-hidden rounded-full">
          {METHODS.map(({ key, color }) => (
            <span key={key} className={color} style={{ flexGrow: money.methods[key] }} />
          ))}
        </div>
        <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
          {METHODS.map(({ key, label: method, color }) => (
            <div key={key} className="flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2.5 rounded-[2px]', color)} />
              <dt className="text-muted-foreground">{method}</dt>
              <dd className="font-medium tabular-nums">{formatMoney(money.methods[key])}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  );
}
