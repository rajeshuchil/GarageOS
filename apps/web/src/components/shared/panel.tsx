import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A titled section of a page. The heading names the region for screen readers. */
export function Panel({
  title,
  description,
  actions,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn('bg-card flex min-w-0 flex-col rounded-lg border', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2.5">
        <div className="min-w-0">
          <h2 id={headingId} className="text-[15px] font-semibold">
            {title}
          </h2>
          {description && <p className="text-muted-foreground text-[13px]">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
