import Link from 'next/link';
import { cn } from '@/lib/utils';

export function StatRow({
  items,
}: {
  items: { label: string; value: number; href?: string; alert?: boolean }[];
}) {
  return (
    <ul className="bg-border flex flex-wrap gap-px overflow-hidden rounded-lg border">
      {items.map(({ label, value, href, alert }) => {
        const body = (
          <>
            <span
              className={cn(
                'block text-2xl leading-none font-semibold tabular-nums',
                alert && 'text-destructive',
                value === 0 && 'text-muted-foreground',
              )}
            >
              {value}
            </span>
            <span className="text-muted-foreground mt-1.5 block text-[13px]">{label}</span>
          </>
        );
        return (
          <li key={label} className="bg-card min-w-[6.5rem] flex-1">
            {href ? (
              <Link href={href} className="hover:bg-accent/50 block h-full p-3">
                {body}
              </Link>
            ) : (
              <span className="block p-3">{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
