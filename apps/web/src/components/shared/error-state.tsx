import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from './empty-state';

export function ErrorState({
  onRetry,
  title = 'This page could not be shown',
  children = 'Try again. If it keeps happening, restart the app and look for errors in the terminal.',
}: {
  onRetry: () => void;
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <EmptyState
      icon={TriangleAlert}
      title={title}
      action={<Button onClick={onRetry}>Try again</Button>}
    >
      {children}
    </EmptyState>
  );
}
