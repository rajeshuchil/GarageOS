import { normalizeRegistration } from '@garageos/shared';
import { formatRegistration } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Spaced like a number plate when it is a standard one; otherwise exactly as entered. */
export function plateText(registration: string) {
  const compact = normalizeRegistration(registration);
  const spaced = formatRegistration(compact);
  return spaced === compact ? registration : spaced;
}

/** A vehicle registration drawn like an Indian number plate, the fastest way to spot a vehicle. */
export function Plate({ registration, className }: { registration: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-stretch overflow-hidden rounded-[4px] border border-neutral-400 bg-white font-mono text-xs leading-none font-semibold whitespace-nowrap text-neutral-900 dark:border-neutral-500 dark:bg-neutral-200',
        className,
      )}
    >
      <span aria-hidden className="w-1 bg-[#1f4fa3]" />
      <span className="px-1.5 py-1 tracking-wide">{plateText(registration)}</span>
    </span>
  );
}
