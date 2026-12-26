import { activityLogs, users, type Database } from '@garageos/database';
import { desc, eq } from 'drizzle-orm';

export type ActivityType =
  | 'garage.created'
  | 'garage.updated'
  | 'invitation.sent'
  | 'invitation.cancelled'
  | 'invitation.accepted'
  | 'member.role_changed'
  | 'member.removed'
  | `customer.${'created' | 'updated' | 'archived' | 'restored'}`
  | `vehicle.${'created' | 'updated' | 'archived' | 'restored'}`
  | `odometer.${'recorded' | 'voided'}`
  | `job.${'created' | 'assigned' | 'status_changed'}`;

export interface ActivityEntry {
  garageId: string;
  actorId: string;
  type: ActivityType;
  targetId: string;
  /** Never put passwords, tokens or invitation links here. */
  metadata?: Record<string, string>;
}

/** Accepts the database or a transaction, so a change and its record can succeed together. */
export async function recordActivity(db: Pick<Database['db'], 'insert'>, entry: ActivityEntry) {
  await db.insert(activityLogs).values(entry);
}

export const recentActivity = (db: Database['db'], garageId: string) =>
  db
    .select({
      id: activityLogs.id,
      type: activityLogs.type,
      actorName: users.name,
      createdAt: activityLogs.createdAt,
    })
    .from(activityLogs)
    .leftJoin(users, eq(users.id, activityLogs.actorId))
    .where(eq(activityLogs.garageId, garageId))
    .orderBy(desc(activityLogs.createdAt))
    .limit(20);
