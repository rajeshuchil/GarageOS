'use client';

import { Truck } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function SuppliersPage() {
  return (
    <FeaturePage
      title="Suppliers"
      description="The dealers you buy spare parts from."
      icon={Truck}
      emptyTitle="Supplier records are not built yet"
      action="Add supplier"
      phase={7}
      abilities={['Keep contact and tax details', 'See what you bought from each supplier']}
    />
  );
}
