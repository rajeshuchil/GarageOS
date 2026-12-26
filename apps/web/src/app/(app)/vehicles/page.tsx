import type { Metadata } from 'next';
import { VehiclesPage } from '@/features/records/vehicles-page';

export const metadata: Metadata = { title: 'Vehicles' };

export default function Page() {
  return <VehiclesPage />;
}
