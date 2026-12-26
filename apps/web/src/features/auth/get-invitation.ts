// Server only.
import { apiSuccessSchema, invitationViewSchema, type InvitationView } from '@garageos/shared';

const API_URL = process.env.API_INTERNAL_URL ?? `http://127.0.0.1:${process.env.API_PORT ?? 4000}`;

export async function getInvitation(id: string): Promise<InvitationView | null> {
  const response = await fetch(`${API_URL}/api/v1/invitations/${encodeURIComponent(id)}`, {
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('The GarageOS API did not answer.');
  return apiSuccessSchema(invitationViewSchema).parse(await response.json()).data;
}
