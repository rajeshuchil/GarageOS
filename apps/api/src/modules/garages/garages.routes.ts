import { garageInvitations, type Database } from '@garageos/database';
import {
  can,
  createGarageSchema,
  garageSchema,
  inviteSchema,
  roleChangeSchema,
} from '@garageos/shared';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Auth } from '../../auth/auth';
import { AppError } from '../../lib/app-error';
import { sendSuccess } from '../../lib/send-success';
import {
  garageAccess,
  requireGarage,
  requirePermission,
  requireUser,
  signedIn,
} from '../../middleware/access';
import { jobRoutes } from '../jobs/jobs.routes';
import { recordRoutes } from '../records/records.routes';
import { changeMember, getTeam } from '../team/team.service';
import { recentActivity, recordActivity } from './activity';
import { createGarage, getGarage, updateGarage } from './garages.service';

export function garageRoutes(auth: Auth, db: Database['db']) {
  const router = Router();
  router.use(requireUser(auth));

  router.post('/', async (req, res) => {
    const input = createGarageSchema.parse(req.body);
    const result = await createGarage(db, signedIn(res), input);
    sendSuccess(res, { garageId: result.garageId }, result.created ? 201 : 200);
  });

  // Everything below belongs to one garage and needs membership of it.
  const garage = Router({ mergeParams: true });
  garage.use(requireGarage(db));
  router.use('/:garageId', garage);

  garage.get('/', requirePermission('garage:view'), async (_req, res) => {
    sendSuccess(res, await getGarage(db, garageAccess(res).id));
  });

  garage.patch('/', requirePermission('garage:update'), async (req, res) => {
    const input = garageSchema.parse(req.body);
    sendSuccess(res, await updateGarage(db, garageAccess(res).id, signedIn(res).userId, input));
  });

  garage.get('/team', requirePermission('team:view'), async (_req, res) => {
    const { id, role } = garageAccess(res);
    sendSuccess(res, await getTeam(db, id, can(role, 'team:manage')));
  });

  garage.get('/activity', requirePermission('activity:view'), async (_req, res) => {
    const rows = await recentActivity(db, garageAccess(res).id);
    sendSuccess(
      res,
      rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    );
  });

  garage.post('/invitations', requirePermission('team:manage'), async (req, res) => {
    const { email, role } = inviteSchema.parse(req.body);
    const garageId = garageAccess(res).id;
    const invitation = await auth.api.createInvitation({
      body: { email, role, organizationId: garageId },
      headers: fromNodeHeaders(req.headers),
    });
    await recordActivity(db, {
      garageId,
      actorId: signedIn(res).userId,
      type: 'invitation.sent',
      targetId: invitation.id,
      metadata: { role },
    });
    sendSuccess(res, { id: invitation.id }, 201);
  });

  garage.delete(
    '/invitations/:invitationId',
    requirePermission('team:manage'),
    async (req, res) => {
      const garageId = garageAccess(res).id;
      const invitationId = z.uuid().safeParse(req.params.invitationId);
      const [invitation] = invitationId.success
        ? await db
            .select({ id: garageInvitations.id })
            .from(garageInvitations)
            .where(
              and(
                eq(garageInvitations.id, invitationId.data),
                eq(garageInvitations.garageId, garageId),
                eq(garageInvitations.status, 'pending'),
              ),
            )
        : [];
      if (!invitation) {
        throw new AppError(404, 'INVITATION_NOT_FOUND', 'This invitation was not found.');
      }
      await auth.api.cancelInvitation({
        body: { invitationId: invitation.id },
        headers: fromNodeHeaders(req.headers),
      });
      await recordActivity(db, {
        garageId,
        actorId: signedIn(res).userId,
        type: 'invitation.cancelled',
        targetId: invitation.id,
      });
      sendSuccess(res, {});
    },
  );

  const member = (res: Parameters<typeof signedIn>[0], memberId: unknown) => ({
    garageId: garageAccess(res).id,
    actorId: signedIn(res).userId,
    memberId: String(memberId),
  });

  garage.patch('/members/:memberId', requirePermission('team:manage'), async (req, res) => {
    const { role } = roleChangeSchema.parse(req.body);
    await changeMember(db, member(res, req.params.memberId), role);
    sendSuccess(res, {});
  });

  garage.delete('/members/:memberId', requirePermission('team:manage'), async (req, res) => {
    await changeMember(db, member(res, req.params.memberId), null);
    sendSuccess(res, {});
  });

  garage.use(recordRoutes(db));
  garage.use(jobRoutes(db));

  return router;
}
