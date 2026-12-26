import { cn } from '@/lib/utils';

/** A gauge-shaped "G" with a yellow needle. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-8 shrink-0', className)}>
      <rect width="32" height="32" rx="7" fill="#1d4f9c" />
      <path
        d="M22.6 11.2A8 8 0 1 0 24 16"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M16 16h8" stroke="#f5bd2c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.25" fill="#f5bd2c" />
    </svg>
  );
}
