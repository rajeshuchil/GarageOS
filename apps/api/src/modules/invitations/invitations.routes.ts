import { garageInvitations, garageMembers, garages, type Database } from '@garageos/database';
import type { InvitationView, Role } from '@garageos/shared';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Auth } from '../../auth/auth';
import { AppError } from '../../lib/app-error';
import { sendSuccess } from '../../lib/send-success';
import { requireUser, signedIn } from '../../middleware/access';
import { recordActivity } from '../garages/activity';

export function invitationRoutes(auth: Auth, db: Database['db']) {
  const router = Router();

  /** The ID is a random UUID sent only to the invited address, so holding it is enough to read. */
  async function find(id: unknown) {
    const parsed = z.uuid().safeParse(id);
    const [row] = parsed.success
      ? await db
          .select({ invitation: garageInvitations, garageName: garages.name })
          .from(garageInvitations)
          .innerJoin(garages, eq(garages.id, garageInvitations.garageId))
          .where(eq(garageInvitations.id, parsed.data))
      : [];
    if (!row) throw new AppError(404, 'INVITATION_NOT_FOUND', 'This invitation was not found.');
    const { status, expiresAt } = row.invitation;
    const state: InvitationView['state'] =
      status === 'accepted'
        ? 'used'
        : status !== 'pending'
          ? 'cancelled'
          : expiresAt.getTime() < Date.now()
            ? 'expired'
            : 'pending';
    return { ...row, state };
  }

  router.get('/:id', async (req, res) => {
    const { invitation, garageName, state } = await find(req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    sendSuccess(res, {
      id: invitation.id,
      garageName,
      email: invitation.email,
      role: invitation.role as Role,
      state,
    } satisfies InvitationView);
  });

  router.post('/:id/accept', requireUser(auth), async (req, res) => {
    const { invitation, state } = await find(req.params.id);
    const user = signedIn(res);
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new AppError(403, 'WRONG_ACCOUNT', 'This invitation is for a different email address.');
    }
    if (state !== 'pending') {
      throw new AppError(409, 'INVITATION_CLOSED', `This invitation is ${state}.`);
    }
    const [member] = await db
      .select({ id: garageMembers.id })
      .from(garageMembers)
      .where(
        and(eq(garageMembers.garageId, invitation.garageId), eq(garageMembers.userId, user.userId)),
      );
    if (member) {
      throw new AppError(409, 'ALREADY_MEMBER', 'You already belong to this garage.');
    }

    await auth.api.acceptInvitation({
      body: { invitationId: invitation.id },
      headers: fromNodeHeaders(req.headers),
    });
    await recordActivity(db, {
      garageId: invitation.garageId,
      actorId: user.userId,
      type: 'invitation.accepted',
      targetId: invitation.id,
      metadata: { role: invitation.role },
    });
    sendSuccess(res, { garageId: invitation.garageId });
  });

  return router;
}
