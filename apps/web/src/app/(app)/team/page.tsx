'use client';

import { UserCog } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function TeamPage() {
  return (
    <FeaturePage
      title="Team"
      description="The people who work in your garage and what each may do."
      icon={UserCog}
      emptyTitle="Team accounts are not built yet"
      action="Invite mechanic"
      phase={3}
      abilities={[
        'Give each mechanic their own sign-in',
        'Keep money and settings visible to the owner only',
      ]}
    />
  );
}
