import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getMe } from '@/features/account/server-account';
import { Heading } from '@/features/auth/auth-forms';
import { getInvitation } from '@/features/auth/get-invitation';
import { InvitePanel } from '@/features/auth/invite-panel';

export const metadata: Metadata = { title: 'Invitation', referrer: 'no-referrer' };

export default async function InvitePage({ params }: { params: Promise<{ id: string }> }) {
  const invitation = await getInvitation((await params).id);
  if (!invitation) {
    return (
      <>
        <Heading title="Invitation not found">
          Check that the whole link was copied, or ask for a new invitation.
        </Heading>
        <Button asChild variant="outline">
          <Link href="/login">Sign in</Link>
        </Button>
      </>
    );
  }
  return <InvitePanel invitation={invitation} me={await getMe()} />;
}
