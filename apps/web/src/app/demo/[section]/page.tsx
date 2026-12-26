import { notFound } from 'next/navigation';
import { DemoSection } from '@/features/placeholders/pages';

const SECTIONS = [
  'customers',
  'vehicles',
  'estimates',
  'inventory',
  'suppliers',
  'purchases',
  'invoices',
  'payments',
  'reports',
  'team',
  'settings',
];

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.includes(section)) notFound();
  return <DemoSection section={section} />;
}
