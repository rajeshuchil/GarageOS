import type { Metadata } from 'next';
import { Allowed } from '@/features/account/allowed';
import { TeamPage } from '@/features/team/team-page';

export const metadata: Metadata = { title: 'Team' };

export default function Page() {
  return (
    <Allowed permission="team:view">
      <TeamPage />
    </Allowed>
  );
}
