'use client';

import { Users } from 'lucide-react';
import { FeaturePage } from '@/components/shared/feature-page';

export default function CustomersPage() {
  return (
    <FeaturePage
      title="Customers"
      description="Everyone who brings a vehicle to you, with their phone number and history."
      icon={Users}
      emptyTitle="Customer records are not built yet"
      action="Add customer"
      phase={4}
      abilities={[
        'Add a customer with name and phone number',
        'See every vehicle and visit for one person',
        'Find a customer while they are on the phone',
      ]}
    />
  );
}
