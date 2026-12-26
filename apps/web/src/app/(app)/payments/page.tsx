'use client';

import { IndianRupee } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function PaymentsPage() {
  return (
    <FeaturePage
      title="Payments"
      description="Money received by UPI, cash or card."
      icon={IndianRupee}
      emptyTitle="Payment recording is not built yet"
      action="Record payment"
      phase={8}
      abilities={['Record full and part payments', 'See what is still owed and by whom']}
    />
  );
}
