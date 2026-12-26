import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('bg-muted rounded-md motion-safe:animate-pulse', className)} />
  );
}
