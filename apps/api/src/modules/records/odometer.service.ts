import { odometerReadings, users } from '@garageos/database';
import { odometerSchema, voidReadingSchema, type OdometerReading } from '@garageos/shared';
import { and, desc, eq, gt, isNull, lte, max, min, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { AppError } from '../../lib/app-error';
import { recordActivity } from '../garages/activity';
import { notFound, type Db, type Scope, type Tx } from './shared';
import { getVehicle, lockVehicle } from './vehicles.service';

/** Days are counted in Indian time, like the rest of the product. */
const indianDay = (date: Date) =>
  new Date(date.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

const km = (value: number) => `${value.toLocaleString('en-IN')} km`;

export async function listReadings(
  db: Db,
  garageId: string,
  vehicleId: string,
): Promise<OdometerReading[]> {
  await getVehicle(db, garageId, vehicleId);
  const rows = await db
    .select({
      id: odometerReadings.id,
      readingKm: odometerReadings.readingKm,
      recordedAt: odometerReadings.recordedAt,
      recordedByName: users.name,
      source: odometerReadings.source,
      notes: odometerReadings.notes,
      voidedAt: odometerReadings.voidedAt,
      voidReason: odometerReadings.voidReason,
    })
    .from(odometerReadings)
    .leftJoin(users, eq(users.id, odometerReadings.recordedBy))
    .where(and(eq(odometerReadings.garageId, garageId), eq(odometerReadings.vehicleId, vehicleId)))
    .orderBy(desc(odometerReadings.recordedAt), desc(odometerReadings.createdAt))
    .limit(500);
  return rows.map((row) => ({
    ...row,
    source: row.source as OdometerReading['source'],
    recordedAt: row.recordedAt.toISOString(),
    voidedAt: row.voidedAt?.toISOString() ?? null,
  }));
}

/**
 * Stores a reading that fits between the earlier and later ones. The caller must already hold
 * the vehicle's row lock, so two people saving at once are checked one after the other.
 */
export async function insertReading(
  tx: Tx,
  { garageId, actorId }: Scope,
  vehicleId: string,
  input: z.output<typeof odometerSchema>,
  source: OdometerReading['source'],
) {
  const now = new Date();
  const today = indianDay(now);
  const day = input.readOn ?? today;
  if (day > today) {
    throw new AppError(400, 'FUTURE_DATE', 'The reading date cannot be in the future.');
  }
  // A past day has no time of its own, so noon stands for it.
  const recordedAt = day === today ? now : new Date(`${day}T12:00:00+05:30`);
  const valid = and(
    eq(odometerReadings.garageId, garageId),
    eq(odometerReadings.vehicleId, vehicleId),
    isNull(odometerReadings.voidedAt),
  );

  // Sending the same reading twice (a double click, a retry) keeps one.
  const [same] = await tx
    .select({ id: odometerReadings.id })
    .from(odometerReadings)
    .where(
      and(
        valid,
        eq(odometerReadings.readingKm, input.readingKm),
        eq(odometerReadings.notes, input.notes),
        sql`(${odometerReadings.recordedAt} at time zone 'Asia/Kolkata')::date = ${day}`,
      ),
    );
  if (same) return { id: same.id, created: false };

  const [earlier] = await tx
    .select({ km: max(odometerReadings.readingKm) })
    .from(odometerReadings)
    .where(and(valid, lte(odometerReadings.recordedAt, recordedAt)));
  if (earlier?.km != null && input.readingKm < earlier.km) {
    throw new AppError(
      409,
      'ODOMETER_DECREASING',
      `This is lower than an earlier reading of ${km(earlier.km)}. If that one is wrong, void it first.`,
    );
  }
  const [later] = await tx
    .select({ km: min(odometerReadings.readingKm) })
    .from(odometerReadings)
    .where(and(valid, gt(odometerReadings.recordedAt, recordedAt)));
  if (later?.km != null && input.readingKm > later.km) {
    throw new AppError(
      409,
      'ODOMETER_OUT_OF_ORDER',
      `A later reading shows ${km(later.km)}, so an earlier day cannot be higher.`,
    );
  }

  const [row] = await tx
    .insert(odometerReadings)
    .values({
      garageId,
      vehicleId,
      readingKm: input.readingKm,
      recordedAt,
      recordedBy: actorId,
      source,
      notes: input.notes,
    })
    .returning({ id: odometerReadings.id });
  return { id: row!.id, created: true };
}

/** Adds a reading entered on the vehicle's page. */
export function addReading(db: Db, scope: Scope, vehicleId: string, body: unknown) {
  const input = odometerSchema.parse(body);
  return db.transaction(async (tx) => {
    const vehicle = await lockVehicle(tx, scope.garageId, vehicleId);
    if (vehicle.archivedAt) {
      throw new AppError(409, 'ARCHIVED', 'Restore this vehicle before adding a reading.');
    }
    const reading = await insertReading(tx, scope, vehicleId, input, 'manual');
    if (reading.created) {
      await recordActivity(tx, { ...scope, type: 'odometer.recorded', targetId: vehicleId });
    }
    return reading;
  });
}

/** The correction for a wrong reading: it stays visible, struck out, with the reason. */
export function voidReading(db: Db, scope: Scope, vehicleId: string, id: string, body: unknown) {
  const { reason } = voidReadingSchema.parse(body);
  return db.transaction(async (tx) => {
    await lockVehicle(tx, scope.garageId, vehicleId);
    const [row] = await tx
      .update(odometerReadings)
      .set({ voidedAt: new Date(), voidedBy: scope.actorId, voidReason: reason })
      .where(
        and(
          eq(odometerReadings.garageId, scope.garageId),
          eq(odometerReadings.vehicleId, vehicleId),
          eq(odometerReadings.id, id),
          isNull(odometerReadings.voidedAt),
        ),
      )
      .returning({ id: odometerReadings.id });
    if (!row) throw notFound('Reading');
    await recordActivity(tx, { ...scope, type: 'odometer.voided', targetId: vehicleId });
    return row;
  });
}
