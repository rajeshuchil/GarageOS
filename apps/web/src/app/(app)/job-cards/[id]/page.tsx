import type { Metadata } from 'next';
import { JobDetailPage } from '@/features/jobs/job-detail';

export const metadata: Metadata = { title: 'Job card' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <JobDetailPage id={(await params).id} />;
}
