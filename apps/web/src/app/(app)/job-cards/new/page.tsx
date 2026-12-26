import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { NewJob } from '@/features/jobs/job-form';

export const metadata: Metadata = { title: 'New job card' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ vehicleId?: string; customerId?: string }>;
}) {
  const { vehicleId, customerId } = await searchParams;
  return (
    <Allowed permission="jobs:manage">
      <NewJob key={vehicleId ?? customerId ?? ''} vehicleId={vehicleId} customerId={customerId} />
    </Allowed>
  );
}
