import type { Metadata } from 'next';
import { EmailPreview } from '@/features/auth/email-preview';

export const metadata: Metadata = { title: 'Development emails' };

export default function DevEmailsPage() {
  return <EmailPreview />;
}
