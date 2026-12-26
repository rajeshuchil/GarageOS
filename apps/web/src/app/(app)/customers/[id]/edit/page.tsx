import type { Metadata } from 'next';
import { EditCustomer } from '@/features/records/customer-form';

export const metadata: Metadata = { title: 'Edit customer' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EditCustomer id={(await params).id} />;
}
