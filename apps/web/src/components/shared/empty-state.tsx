import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <span className="bg-muted text-muted-foreground grid size-11 place-items-center rounded-lg">
        <Icon aria-hidden className="size-5" />
      </span>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <div className="text-muted-foreground mt-1 max-w-md text-sm leading-relaxed">{children}</div>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
