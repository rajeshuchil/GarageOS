import type { Metadata } from 'next';
import { VehicleProfile } from '@/features/records/vehicle-profile';

export const metadata: Metadata = { title: 'Vehicle' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <VehicleProfile id={(await params).id} />;
}
