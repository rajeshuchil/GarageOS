import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { PaymentsPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Payments' };

export default function Page() {
  return (
    <Allowed permission="finance:view">
      <PaymentsPlaceholder />
    </Allowed>
  );
}
