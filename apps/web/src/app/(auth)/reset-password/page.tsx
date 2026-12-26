import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/features/auth/auth-forms';

// The address holds a reset token, so it is never passed on to another site.
export const metadata: Metadata = { title: 'New password', referrer: 'no-referrer' };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return <ResetPasswordForm token={(await searchParams).token ?? null} />;
}
