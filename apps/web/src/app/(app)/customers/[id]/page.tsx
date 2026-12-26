import type { Metadata } from 'next';
import { CustomerProfile } from '@/features/records/customer-profile';

export const metadata: Metadata = { title: 'Customer' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <CustomerProfile id={(await params).id} />;
}
