// Server only: reads the visitor's cookie and asks the API who they are.
import { apiSuccessSchema, meSchema, type Me, type Membership } from '@garageos/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

const API_URL = process.env.API_INTERNAL_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 4000}`;

/** Who is signed in, or null. Asked once per page request, however many components need it. */
export const getMe = cache(async (): Promise<Me | null> => {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  const response = await fetch(`${API_URL}/api/v1/me`, {
    headers: { cookie },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('The GarageOS API did not answer.');
  return apiSuccessSchema(meSchema).parse(await response.json()).data;
});

export interface Account {
  me: Me;
  garage: Membership;
}

/** The signed-in person and their current garage; otherwise sends them where they belong. */
export async function requireAccount(): Promise<Account> {
  const me = await getMe();
  if (!me) redirect('/login');
  const garage = me.memberships.find((m) => m.garageId === me.activeGarageId);
  if (!garage) redirect('/onboarding');
  return { me, garage };
}
