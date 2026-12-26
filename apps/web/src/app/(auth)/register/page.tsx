import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMe } from '@/features/account/server-account';
import { RegisterForm } from '@/features/auth/auth-forms';
import { getInvitation } from '@/features/auth/get-invitation';
import { inviteTarget } from '@/features/auth/invite-target';

export const metadata: Metadata = { title: 'Create account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const target = inviteTarget((await searchParams).invite);
  if (await getMe()) redirect(target.next);
  const invitation = target.invite ? await getInvitation(target.invite) : null;
  return <RegisterForm {...target} email={invitation?.email} />;
}
