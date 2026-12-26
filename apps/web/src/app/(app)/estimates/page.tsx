'use client';

import { FileText } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function EstimatesPage() {
  return (
    <FeaturePage
      title="Estimates"
      description="Prices you send to customers for approval before starting a repair."
      icon={FileText}
      emptyTitle="Estimates are not built yet"
      action="Create estimate"
      phase={6}
      abilities={[
        'List parts and labour with prices',
        'Send the customer a link to approve or decline',
        'See which approvals are still waiting',
      ]}
    />
  );
}
