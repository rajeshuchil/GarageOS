'use client';

import { ErrorState } from '@/components/shared/error-state';

/** Keeps the sidebar and header when one page fails. */
export default function ApplicationError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState onRetry={reset} />;
}
