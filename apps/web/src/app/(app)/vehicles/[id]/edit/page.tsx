import type { Metadata } from 'next';
import { EditVehicle } from '@/features/records/vehicle-form';

export const metadata: Metadata = { title: 'Edit vehicle' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EditVehicle id={(await params).id} />;
}
