import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { InventoryPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Spare parts' };

export default function Page() {
  return (
    <Allowed permission="inventory:manage">
      <InventoryPlaceholder />
    </Allowed>
  );
}
