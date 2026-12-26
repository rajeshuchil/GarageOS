'use client';

import { ShoppingCart } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function PurchasesPage() {
  return (
    <FeaturePage
      title="Purchases"
      description="Parts bought from suppliers and the bills that came with them."
      icon={ShoppingCart}
      emptyTitle="Purchase entry is not built yet"
      action="Record purchase"
      phase={7}
      abilities={[
        'Enter a supplier bill and add the parts to stock',
        'Later, read bills from a photo, with your confirmation',
      ]}
    />
  );
}
