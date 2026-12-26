import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { SuppliersPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Suppliers' };

export default function Page() {
  return (
    <Allowed permission="inventory:manage">
      <SuppliersPlaceholder />
    </Allowed>
  );
}
