import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { PurchasesPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Purchases' };

export default function Page() {
  return (
    <Allowed permission="inventory:manage">
      <PurchasesPlaceholder />
    </Allowed>
  );
}
