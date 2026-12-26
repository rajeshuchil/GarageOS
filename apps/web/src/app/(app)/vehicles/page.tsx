import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { VehiclesPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Vehicles' };

export default function Page() {
  return (
    <Allowed permission="work:view-assigned">
      <VehiclesPlaceholder />
    </Allowed>
  );
}
