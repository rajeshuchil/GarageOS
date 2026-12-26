import {
  garageInvitations,
  garageMembers,
  sessions,
  users,
  type Database,
} from '@garageos/database';
import type { Role, Team } from '@garageos/shared';
import { and, asc, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { AppError } from '../../lib/app-error';
import { recordActivity } from '../garages/activity';
import { unassignOpenJobs } from '../jobs/jobs.service';

export async function getTeam(
  db: Database['db'],
  garageId: string,
  withInvitationIds: boolean,
): Promise<Team> {
  const members = await db
    .select({
      id: garageMembers.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      role: garageMembers.role,
      joinedAt: garageMembers.createdAt,
    })
    .from(garageMembers)
    .innerJoin(users, eq(users.id, garageMembers.userId))
    .where(eq(garageMembers.garageId, garageId))
    .orderBy(asc(garageMembers.createdAt));
  const invitations = await db
    .select()
    .from(garageInvitations)
    .where(and(eq(garageInvitations.garageId, garageId), eq(garageInvitations.status, 'pending')))
    .orderBy(asc(garageInvitations.createdAt));

  return {
    members: members.map((m) => ({
      ...m,
      role: m.role as Role,
      joinedAt: m.joinedAt.toISOString(),
    })),
    invitations: invitations.map((i) => ({
      ...(withInvitationIds && { id: i.id }),
      email: i.email,
      role: i.role as Role,
      expiresAt: i.expiresAt.toISOString(),
      expired: i.expiresAt.getTime() < Date.now(),
    })),
  };
}

/**
 * Changes a role, or removes the person when `role` is null. The owner rows are locked first,
 * so two owners acting at the same moment cannot leave the garage without an owner.
 */
export async function changeMember(
  db: Database['db'],
  { garageId, actorId, memberId }: { garageId: string; actorId: string; memberId: string },
  role: Role | null,
) {
  const notFound = new AppError(404, 'MEMBER_NOT_FOUND', 'This team member was not found.');
  if (!z.uuid().safeParse(memberId).success) throw notFound;

  await db.transaction(async (tx) => {
    const owners = await tx
      .select({ id: garageMembers.id, userId: garageMembers.userId })
      .from(garageMembers)
      .where(and(eq(garageMembers.garageId, garageId), eq(garageMembers.role, 'owner')))
      .for('update');
    // Checked again inside the lock: the actor may have just been demoted.
    if (!owners.some((o) => o.userId === actorId)) {
      throw new AppError(403, 'FORBIDDEN', 'Your role does not allow this.');
    }

    const [member] = await tx
      .select({ userId: garageMembers.userId, role: garageMembers.role, email: users.email })
      .from(garageMembers)
      .innerJoin(users, eq(users.id, garageMembers.userId))
      // Filtering by garage as well as ID stops one garage from editing another's team.
      .where(and(eq(garageMembers.id, memberId), eq(garageMembers.garageId, garageId)));
    if (!member) throw notFound;
    if (member.role === role) return;
    if (member.role === 'owner' && owners.length === 1) {
      throw new AppError(409, 'LAST_OWNER', 'A garage must keep at least one owner.');
    }

    if (role) {
      await tx.update(garageMembers).set({ role }).where(eq(garageMembers.id, memberId));
    } else {
      await tx.delete(garageMembers).where(eq(garageMembers.id, memberId));
      await unassignOpenJobs(tx, { garageId, actorId }, member.userId);
      await tx
        .update(sessions)
        .set({ activeGarageId: null })
        .where(and(eq(sessions.userId, member.userId), eq(sessions.activeGarageId, garageId)));
    }
    // Someone who lost access must not be able to come back through an old invitation.
    if (role !== 'owner') {
      await tx
        .update(garageInvitations)
        .set({ status: 'canceled' })
        .where(
          and(
            eq(garageInvitations.garageId, garageId),
            eq(garageInvitations.status, 'pending'),
            or(
              eq(garageInvitations.inviterId, member.userId),
              eq(garageInvitations.email, member.email),
            ),
          ),
        );
    }
    await recordActivity(tx, {
      garageId,
      actorId,
      type: role ? 'member.role_changed' : 'member.removed',
      targetId: member.userId,
      metadata: role ? { from: member.role, to: role } : { role: member.role },
    });
  });
}
