import type { Metadata } from 'next';
import { CustomerForm } from '@/features/records/customer-form';

export const metadata: Metadata = { title: 'Add customer' };

export default function Page() {
  return <CustomerForm />;
}
