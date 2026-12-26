import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { EstimatesPlaceholder } from '@/features/placeholders/pages';

export const metadata: Metadata = { title: 'Estimates' };

export default function Page() {
  return (
    <Allowed permission="estimates:manage">
      <EstimatesPlaceholder />
    </Allowed>
  );
}
