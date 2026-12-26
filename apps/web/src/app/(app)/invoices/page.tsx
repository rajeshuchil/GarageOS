import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { InvoicesPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Invoices' };

export default function Page() {
  return (
    <Allowed permission="finance:view">
      <InvoicesPlaceholder />
    </Allowed>
  );
}
