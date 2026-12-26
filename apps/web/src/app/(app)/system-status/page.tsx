import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { SystemStatus } from '@/features/system-status/system-status';

export const metadata: Metadata = { title: 'System status' };

export default function SystemStatusPage() {
  return (
    <div className="grid max-w-2xl gap-4">
      <PageHeader
        title="System status"
        description="Live results from the services running on this computer. This page does not use demo data."
      />
      <SystemStatus />
    </div>
  );
}
