import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMe } from '@/features/account/server-account';
import { LoginForm } from '@/features/auth/auth-forms';
import { inviteTarget } from '@/features/auth/invite-target';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { next, query } = inviteTarget((await searchParams).invite);
  if (await getMe()) redirect(next);
  return <LoginForm next={next} query={query} />;
}
