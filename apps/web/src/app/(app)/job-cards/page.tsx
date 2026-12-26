import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { JobsPage } from '@/features/jobs/jobs-page';
import { JOB_VIEW_COOKIE } from '@/lib/preferences';

export const metadata: Metadata = { title: 'Job cards' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string }>;
}) {
  const [{ view, status }, store] = await Promise.all([searchParams, cookies()]);
  const chosen = view ?? store.get(JOB_VIEW_COOKIE)?.value;
  return (
    <JobsPage
      key={`${view}-${status}`}
      initialView={chosen === 'table' ? 'table' : 'board'}
      initialStatus={status}
    />
  );
}
