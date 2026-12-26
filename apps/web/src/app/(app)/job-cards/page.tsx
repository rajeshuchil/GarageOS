import type { Metadata } from 'next';
import { JobCardsView } from '@/features/job-cards/job-cards-view';

export const metadata: Metadata = { title: 'Job cards' };

export default function Page() {
  return <JobCardsView />;
}
