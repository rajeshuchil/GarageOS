import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { CustomersPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Customers' };

export default function Page() {
  return (
    <Allowed permission="customers:manage">
      <CustomersPlaceholder />
    </Allowed>
  );
}
