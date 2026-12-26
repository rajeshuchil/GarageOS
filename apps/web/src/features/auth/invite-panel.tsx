'use client';

import { ROLE_LABEL, type InvitationView, type Me } from '@garageos/shared';
import Link from 'next/link';
import { useState } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { apiSend, messageOf } from '@/lib/api-client';
import { signOut } from '@/lib/auth-client';
import { Heading } from './auth-forms';

const CLOSED = {
  expired: 'This invitation has expired. Ask the garage owner to send a new one.',
  used: 'This invitation was already accepted.',
  cancelled: 'This invitation was cancelled.',
} as const;

export function InvitePanel({ invitation, me }: { invitation: InvitationView; me: Me | null }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { id, garageName, email, role, state } = invitation;
  const wrongAccount = me && me.user.email.toLowerCase() !== email.toLowerCase();

  const join = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiSend('POST', `/invitations/${id}/accept`, z.unknown());
      // A full page load on purpose: nothing cached from before may survive.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/dashboard');
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <>
      <Heading title={`Join ${garageName}`}>
        You are invited as {ROLE_LABEL[role].toLowerCase()}, using {email}.
      </Heading>
      <div className="grid gap-3">
        {state !== 'pending' ? (
          <>
            <FormError>{CLOSED[state]}</FormError>
            <Button asChild variant="outline">
              <Link href={me ? '/dashboard' : '/login'}>{me ? 'Go to my garage' : 'Sign in'}</Link>
            </Button>
          </>
        ) : wrongAccount ? (
          <>
            <FormError>
              {`You are signed in as ${me.user.email}. This invitation is for a different address.`}
            </FormError>
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
            <p className="text-muted-foreground text-sm">
              Then open the invitation link again and use {email}.
            </p>
          </>
        ) : me ? (
          <>
            <FormError>{error}</FormError>
            <Button size="lg" onClick={() => void join()} disabled={busy}>
              {busy ? 'Joining…' : `Join ${garageName}`}
            </Button>
          </>
        ) : (
          <>
            <Button asChild size="lg">
              <Link href={`/register?invite=${id}`}>Create an account</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href={`/login?invite=${id}`}>I already have an account</Link>
            </Button>
          </>
        )}
      </div>
    </>
  );
}
