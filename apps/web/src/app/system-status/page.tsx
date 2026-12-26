import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/shared/page-header';
import { SystemStatus } from '@/features/system-status/system-status';

export const metadata: Metadata = { title: 'System status' };

// In production the API gives these details to signed-in people only.
export default function SystemStatusPage() {
  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-3 py-6 sm:px-5">
      <Link href="/dashboard" className="text-primary justify-self-start text-sm font-medium">
        ← Back to GarageOS
      </Link>
      <PageHeader
        title="System status"
        description="Live results from the services running on this computer."
      />
      <SystemStatus />
    </main>
  );
}
