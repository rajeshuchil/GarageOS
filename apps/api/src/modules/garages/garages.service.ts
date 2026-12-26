import {
  garageMembers,
  garageProfiles,
  garages,
  sessions,
  type Database,
} from '@garageos/database';
import type { createGarageSchema, GarageDetail, garageSchema } from '@garageos/shared';
import { randomBytes } from 'node:crypto';
import { and, count, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { AppError } from '../../lib/app-error';
import type { SignedIn } from '../../middleware/access';
import { recordActivity } from './activity';

const MAX_OWNED_GARAGES = 5;

const slugFor = (name: string) => {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${base || 'garage'}-${randomBytes(4).toString('hex')}`.replace(/-+/g, '-');
};

/** The garage made by an earlier copy of this same request, if it belongs to this person. */
async function alreadyCreated(db: Database['db'], requestId: string, userId: string) {
  const [row] = await db
    .select({ garageId: garageProfiles.garageId, memberId: garageMembers.id })
    .from(garageProfiles)
    .leftJoin(
      garageMembers,
      and(eq(garageMembers.garageId, garageProfiles.garageId), eq(garageMembers.userId, userId)),
    )
    .where(eq(garageProfiles.creationKey, requestId));
  if (!row) return null;
  if (!row.memberId) throw new AppError(409, 'CONFLICT', 'Please reload the page and try again.');
  return row.garageId;
}

/**
 * Creates the garage, its owner and its profile in one transaction: either all exist afterwards
 * or none do.
 */
export async function createGarage(
  db: Database['db'],
  user: SignedIn,
  input: z.output<typeof createGarageSchema>,
) {
  const { requestId, name, ...profile } = input;
  const existing = await alreadyCreated(db, requestId, user.userId);
  if (existing) return { garageId: existing, created: false };

  const [owned] = await db
    .select({ n: count() })
    .from(garageMembers)
    .where(and(eq(garageMembers.userId, user.userId), eq(garageMembers.role, 'owner')));
  if (owned!.n >= MAX_OWNED_GARAGES) {
    throw new AppError(409, 'GARAGE_LIMIT', `You can own up to ${MAX_OWNED_GARAGES} garages.`);
  }

  try {
    const garageId = await db.transaction(async (tx) => {
      const [garage] = await tx
        .insert(garages)
        .values({ name, slug: slugFor(name) })
        .returning({ id: garages.id });
      const id = garage!.id;
      await tx.insert(garageProfiles).values({ ...profile, garageId: id, creationKey: requestId });
      await tx.insert(garageMembers).values({ garageId: id, userId: user.userId, role: 'owner' });
      await tx.update(sessions).set({ activeGarageId: id }).where(eq(sessions.id, user.sessionId));
      await recordActivity(tx, {
        garageId: id,
        actorId: user.userId,
        type: 'garage.created',
        targetId: id,
      });
      return id;
    });
    return { garageId, created: true };
  } catch (error) {
    // Two copies of the request arrived together and the other one won.
    const winner = await alreadyCreated(db, requestId, user.userId);
    if (winner) return { garageId: winner, created: false };
    throw error;
  }
}

export async function getGarage(db: Database['db'], garageId: string): Promise<GarageDetail> {
  const [row] = await db
    .select({
      id: garages.id,
      name: garages.name,
      currency: garages.currency,
      timezone: garages.timezone,
      businessType: garageProfiles.businessType,
      phone: garageProfiles.phone,
      email: garageProfiles.email,
      address: garageProfiles.address,
      city: garageProfiles.city,
      state: garageProfiles.state,
      pinCode: garageProfiles.pinCode,
      description: garageProfiles.description,
      gstin: garageProfiles.gstin,
    })
    .from(garages)
    .innerJoin(garageProfiles, eq(garageProfiles.garageId, garages.id))
    .where(eq(garages.id, garageId));
  if (!row) throw new AppError(404, 'GARAGE_NOT_FOUND', 'This garage was not found.');
  return row as GarageDetail;
}

export async function updateGarage(
  db: Database['db'],
  garageId: string,
  actorId: string,
  input: z.output<typeof garageSchema>,
) {
  const before = await getGarage(db, garageId);
  const changed = (Object.keys(input) as (keyof typeof input)[]).filter(
    (key) => input[key] !== before[key],
  );
  if (changed.length) {
    const { name, ...profile } = input;
    await db.transaction(async (tx) => {
      await tx.update(garages).set({ name }).where(eq(garages.id, garageId));
      await tx.update(garageProfiles).set(profile).where(eq(garageProfiles.garageId, garageId));
      await recordActivity(tx, {
        garageId,
        actorId,
        type: 'garage.updated',
        targetId: garageId,
        // Which fields changed, not their values.
        metadata: { fields: changed.join(', ') },
      });
    });
  }
  return getGarage(db, garageId);
}
