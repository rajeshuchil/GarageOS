'use client';

import { ChartColumn } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function ReportsPage() {
  return (
    <FeaturePage
      title="Reports"
      description="How the garage is doing over weeks and months."
      icon={ChartColumn}
      emptyTitle="Reports are not built yet"
      phase={8}
      abilities={[
        'Compare income and expenses',
        'See your most common services',
        'Export figures for your accountant',
      ]}
    />
  );
}
