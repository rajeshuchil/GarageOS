'use client';

import { Settings } from 'lucide-react';
import Link from 'next/link';
import { FeaturePage } from '@/components/shared/feature-page';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';

export default function SettingsPage() {
  return (
    <FeaturePage
      title="Settings"
      description="Your garage profile and how GarageOS behaves."
      icon={Settings}
      emptyTitle="The garage profile is not built yet"
      phase={3}
      abilities={[
        'Set your garage name, address and GST number',
        'Choose opening hours and invoice numbering',
      ]}
    >
      <Panel
        title="Working now"
        description="Use the sun or moon button at the top to choose light or dark."
      >
        <div className="p-4">
          <Button asChild variant="outline">
            <Link href="/system-status">Open system status</Link>
          </Button>
        </div>
      </Panel>
    </FeaturePage>
  );
}
