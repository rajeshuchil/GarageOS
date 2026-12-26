import {
  garageMembers,
  garageProfiles,
  garages,
  sessions,
  type Database,
} from '@garageos/database';
import { activeGarageSchema, type Me, type Role } from '@garageos/shared';
import { asc, eq } from 'drizzle-orm';
import { Router } from 'express';
import type { Auth } from '../../auth/auth';
import { AppError } from '../../lib/app-error';
import { sendSuccess } from '../../lib/send-success';
import { requireUser, signedIn } from '../../middleware/access';

export function meRoutes(auth: Auth, db: Database['db']) {
  const router = Router();
  router.use(requireUser(auth));

  const memberships = async (userId: string) => {
    const rows = await db
      .select({
        garageId: garages.id,
        name: garages.name,
        city: garageProfiles.city,
        state: garageProfiles.state,
        role: garageMembers.role,
      })
      .from(garageMembers)
      .innerJoin(garages, eq(garages.id, garageMembers.garageId))
      .innerJoin(garageProfiles, eq(garageProfiles.garageId, garages.id))
      .where(eq(garageMembers.userId, userId))
      .orderBy(asc(garageMembers.createdAt));
    return rows.map((row) => ({ ...row, role: row.role as Role }));
  };

  router.get('/', async (_req, res) => {
    const user = signedIn(res);
    const list = await memberships(user.userId);
    // A remembered garage counts only while the person still belongs to it.
    const active = list.find((m) => m.garageId === user.activeGarageId) ?? list[0];
    sendSuccess(res, {
      user: {
        id: user.userId,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
      },
      memberships: list,
      activeGarageId: active?.garageId ?? null,
    } satisfies Me);
  });

  router.put('/active-garage', async (req, res) => {
    const { garageId } = activeGarageSchema.parse(req.body);
    const user = signedIn(res);
    if (!(await memberships(user.userId)).some((m) => m.garageId === garageId)) {
      throw new AppError(404, 'GARAGE_NOT_FOUND', 'This garage was not found.');
    }
    await db
      .update(sessions)
      .set({ activeGarageId: garageId })
      .where(eq(sessions.id, user.sessionId));
    sendSuccess(res, { garageId });
  });

  return router;
}
