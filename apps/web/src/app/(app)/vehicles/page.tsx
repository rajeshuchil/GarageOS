'use client';

import { Car } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function VehiclesPage() {
  return (
    <FeaturePage
      title="Vehicles"
      description="Every vehicle you have worked on, found by its registration number."
      icon={Car}
      emptyTitle="Vehicle records are not built yet"
      action="Add vehicle"
      phase={4}
      abilities={[
        'Register a vehicle against its owner',
        'Look up past repairs before starting work',
        'Record the odometer reading at each visit',
      ]}
    />
  );
}
