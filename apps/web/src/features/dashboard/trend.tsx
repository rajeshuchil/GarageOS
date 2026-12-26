import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { percentChange } from '@/features/garage/selectors';
import { cn } from '@/lib/utils';

/** "Up 12% on the 7 days before". The words carry the meaning; colour only supports it. */
export function Trend({
  now,
  before,
  comparedWith,
}: {
  now: number;
  before: number;
  comparedWith: string;
}) {
  const change = percentChange(now, before);
  if (change === null) {
    return <p className="text-muted-foreground text-xs">Nothing to compare with yet</p>;
  }
  const Icon = change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
  return (
    <p className="text-muted-foreground text-xs">
      <span
        className={cn(
          'mr-1 inline-flex items-center gap-0.5 font-semibold',
          change > 0 && 'text-success',
          change < 0 && 'text-destructive',
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {change > 0 ? 'Up' : change < 0 ? 'Down' : 'Same'} {Math.abs(change)}%
      </span>
      on {comparedWith}
    </p>
  );
}
