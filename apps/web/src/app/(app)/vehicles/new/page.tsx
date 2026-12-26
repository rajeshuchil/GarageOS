import type { Metadata } from 'next';
import { NewVehicle } from '@/features/records/vehicle-form';

export const metadata: Metadata = { title: 'Add vehicle' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; then?: string }>;
}) {
  const { customerId, then } = await searchParams;
  return (
    <NewVehicle
      key={customerId ?? ''}
      customerId={customerId}
      then={then === 'job' ? then : undefined}
    />
  );
}
