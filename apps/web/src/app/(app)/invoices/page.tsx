'use client';

import { ReceiptText } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function InvoicesPage() {
  return (
    <FeaturePage
      title="Invoices"
      description="Bills for completed work."
      icon={ReceiptText}
      emptyTitle="Invoicing is not built yet"
      action="Create invoice"
      phase={8}
      abilities={[
        'Turn a finished job card into a bill',
        'Download the bill as a PDF',
        'See which bills are unpaid',
      ]}
    />
  );
}
