import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { ReportsPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Reports' };

export default function Page() {
  return (
    <Allowed permission="reports:view">
      <ReportsPlaceholder />
    </Allowed>
  );
}
