'use client';

import { Boxes } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function InventoryPage() {
  return (
    <FeaturePage
      title="Spare parts"
      description="The parts on your shelves, how many are left and when to reorder."
      icon={Boxes}
      emptyTitle="Stock keeping is not built yet"
      action="Add spare part"
      phase={7}
      abilities={[
        'Track stock for each part',
        'Reduce stock automatically when a part is used',
        'Get warned before a part runs out',
      ]}
    />
  );
}
