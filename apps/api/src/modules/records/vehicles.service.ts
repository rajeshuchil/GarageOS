import { customers, jobCards, odometerReadings, vehicles } from '@garageos/database';
import {
  createVehicleSchema,
  normalizeRegistration,
  updateVehicleSchema,
  type VehicleDetail,
  type VehicleSummary,
  type vehicleListQuerySchema,
} from '@garageos/shared';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import type { z } from 'zod';
import { AppError } from '../../lib/app-error';
import { recordActivity } from '../garages/activity';
import { customerMatches, insertCustomer, lockCustomer } from './customers.service';
import { containing, notFound, takeTurns, type Db, type Scope, type Tx } from './shared';

const latestOdometer = sql<number | null>`(select o.reading_km from vehicle_odometer_readings o
  where o.garage_id = vehicles.garage_id and o.vehicle_id = vehicles.id and o.voided_at is null
  order by o.recorded_at desc, o.created_at desc limit 1)`;

const summaryColumns = {
  id: vehicles.id,
  registrationNumber: vehicles.registrationNumber,
  manufacturer: vehicles.manufacturer,
  model: vehicles.model,
  variant: vehicles.variant,
  vehicleType: vehicles.vehicleType,
  customerId: vehicles.customerId,
  customerName: customers.fullName,
  customerPhone: customers.phone,
  latestOdometerKm: latestOdometer,
  createdAt: vehicles.createdAt,
  archivedAt: vehicles.archivedAt,
};

const owner = and(eq(customers.garageId, vehicles.garageId), eq(customers.id, vehicles.customerId));

const toSummary = <T extends { createdAt: Date; archivedAt: Date | null; vehicleType: string }>(
  row: T,
) => ({
  ...row,
  vehicleType: row.vehicleType as VehicleSummary['vehicleType'],
  createdAt: row.createdAt.toISOString(),
  archivedAt: row.archivedAt?.toISOString() ?? null,
});

const ours = (garageId: string, id: string) =>
  and(eq(vehicles.garageId, garageId), eq(vehicles.id, id));

/** Matches by plate (however spaced), make and model, or the customer. */
function vehicleMatches(q: string) {
  const plate = normalizeRegistration(q);
  return or(
    plate.length >= 2 ? ilike(vehicles.normalizedRegistration, containing(plate)) : undefined,
    ilike(sql`${vehicles.manufacturer} || ' ' || ${vehicles.model}`, containing(q)),
    customerMatches(q),
  );
}

export async function listVehicles(
  db: Db,
  garageId: string,
  query: z.output<typeof vehicleListQuerySchema>,
) {
  const where = and(
    eq(vehicles.garageId, garageId),
    query.status === 'active' ? isNull(vehicles.archivedAt) : isNotNull(vehicles.archivedAt),
    query.q ? vehicleMatches(query.q) : undefined,
    query.manufacturer
      ? eq(sql`lower(${vehicles.manufacturer})`, query.manufacturer.toLowerCase())
      : undefined,
    query.vehicleType ? eq(vehicles.vehicleType, query.vehicleType) : undefined,
    query.fuelType ? eq(vehicles.fuelType, query.fuelType) : undefined,
  );
  const order = query.direction === 'asc' ? asc : desc;
  const by = {
    createdAt: vehicles.createdAt,
    registration: vehicles.normalizedRegistration,
    model: sql`lower(${vehicles.manufacturer} || ' ' || ${vehicles.model})`,
  }[query.sort];
  const [items, [total], makers] = await Promise.all([
    db
      .select(summaryColumns)
      .from(vehicles)
      .innerJoin(customers, owner)
      .where(where)
      .orderBy(order(by), order(vehicles.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ n: count() }).from(vehicles).innerJoin(customers, owner).where(where),
    db
      .selectDistinct({ name: vehicles.manufacturer })
      .from(vehicles)
      .where(eq(vehicles.garageId, garageId))
      .orderBy(vehicles.manufacturer),
  ]);
  return {
    items: items.map(toSummary),
    total: total!.n,
    page: query.page,
    pageSize: query.pageSize,
    manufacturers: makers.map((m) => m.name),
  };
}

export async function findVehicles(db: Db, garageId: string, q: string, limit: number) {
  const rows = await db
    .select(summaryColumns)
    .from(vehicles)
    .innerJoin(customers, owner)
    .where(and(eq(vehicles.garageId, garageId), isNull(vehicles.archivedAt), vehicleMatches(q)))
    .orderBy(vehicles.normalizedRegistration)
    .limit(limit);
  return rows.map(toSummary);
}

export async function recentVehicles(db: Db, garageId: string) {
  const rows = await db
    .select(summaryColumns)
    .from(vehicles)
    .innerJoin(customers, owner)
    .where(and(eq(vehicles.garageId, garageId), isNull(vehicles.archivedAt)))
    .orderBy(desc(vehicles.createdAt))
    .limit(5);
  return rows.map(toSummary);
}

export async function customerVehicles(db: Db, garageId: string, customerId: string) {
  const rows = await db
    .select(summaryColumns)
    .from(vehicles)
    .innerJoin(customers, owner)
    .where(and(eq(vehicles.garageId, garageId), eq(vehicles.customerId, customerId)))
    .orderBy(sql`${vehicles.archivedAt} is not null`, desc(vehicles.createdAt));
  return rows.map(toSummary);
}

export async function getVehicle(db: Db, garageId: string, id: string): Promise<VehicleDetail> {
  const [row] = await db
    .select({
      ...summaryColumns,
      fuelType: vehicles.fuelType,
      manufacturingYear: vehicles.manufacturingYear,
      colour: vehicles.colour,
      chassisNumber: vehicles.chassisNumber,
      engineNumber: vehicles.engineNumber,
      notes: vehicles.notes,
    })
    .from(vehicles)
    .innerJoin(customers, owner)
    .where(ours(garageId, id));
  if (!row) throw notFound('Vehicle');
  return { ...toSummary(row), fuelType: row.fuelType as VehicleDetail['fuelType'] };
}

async function refuseDuplicateRegistration(
  tx: Tx,
  garageId: string,
  registration: string,
  excludeId?: string,
) {
  const [match] = await tx
    .select({ id: vehicles.id, archivedAt: vehicles.archivedAt })
    .from(vehicles)
    .where(
      and(
        eq(vehicles.garageId, garageId),
        eq(vehicles.normalizedRegistration, registration),
        excludeId ? ne(vehicles.id, excludeId) : undefined,
      ),
    );
  if (match) {
    throw new AppError(
      409,
      'DUPLICATE_REGISTRATION',
      match.archivedAt
        ? 'This registration belongs to an archived vehicle. Restore that vehicle instead.'
        : 'A vehicle with this registration is already in your garage.',
      { vehicleId: match.id, archived: !!match.archivedAt },
    );
  }
}

async function requireActiveCustomer(tx: Tx, garageId: string, customerId: string) {
  const customer = await lockCustomer(tx, garageId, customerId);
  if (customer.archivedAt) {
    throw new AppError(409, 'CUSTOMER_ARCHIVED', 'Restore the customer first.');
  }
}

/**
 * One transaction for the whole walk-in: a new customer (if needed), the vehicle and its first
 * reading. If any part is refused, none of it is saved.
 */
export function createVehicle(db: Db, scope: Scope, body: unknown) {
  const { requestId, customerId, customer, odometerKm, ...input } = createVehicleSchema.parse(body);
  const { garageId, actorId } = scope;
  const registration = normalizeRegistration(input.registrationNumber);

  return db.transaction(async (tx) => {
    await takeTurns(tx, `${garageId}:plate:${registration}`);
    const [existing] = await tx
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(and(eq(vehicles.garageId, garageId), eq(vehicles.creationKey, requestId)));
    if (existing) return { id: existing.id, created: false };
    await refuseDuplicateRegistration(tx, garageId, registration);

    let ownerId = customerId;
    if (customer) {
      ownerId = (await insertCustomer(tx, scope, { ...customer, requestId })).id;
    } else {
      await requireActiveCustomer(tx, garageId, ownerId!);
    }

    const [row] = await tx
      .insert(vehicles)
      .values({
        ...input,
        garageId,
        customerId: ownerId!,
        normalizedRegistration: registration,
        creationKey: requestId,
        createdBy: actorId,
      })
      .returning({ id: vehicles.id });
    const id = row!.id;
    await recordActivity(tx, { garageId, actorId, type: 'vehicle.created', targetId: id });
    if (odometerKm !== null) {
      await tx.insert(odometerReadings).values({
        garageId,
        vehicleId: id,
        readingKm: odometerKm,
        recordedAt: new Date(),
        recordedBy: actorId,
        source: 'initial',
      });
    }
    return { id, created: true };
  });
}

export async function lockVehicle(tx: Tx, garageId: string, id: string) {
  const [row] = await tx.select().from(vehicles).where(ours(garageId, id)).for('update');
  if (!row) throw notFound('Vehicle');
  return row;
}

/** The current owner, read before locking: customers are always locked before vehicles. */
export async function ownerOf(tx: Tx, garageId: string, id: string) {
  const [row] = await tx
    .select({ customerId: vehicles.customerId })
    .from(vehicles)
    .where(ours(garageId, id));
  if (!row) throw notFound('Vehicle');
  return row.customerId;
}

/** Only the fields that were sent change; the result is validated as a whole. */
export async function updateVehicle(db: Db, scope: Scope, id: string, body: object) {
  const { garageId } = scope;
  await db.transaction(async (tx) => {
    // Same lock order as registration (plate, then customer, then vehicle), to avoid deadlock.
    if ('registrationNumber' in body && typeof body.registrationNumber === 'string') {
      const plate = normalizeRegistration(body.registrationNumber);
      await takeTurns(tx, `${garageId}:plate:${plate}`);
    }
    const currentOwner = await ownerOf(tx, garageId, id);
    const nextOwner = 'customerId' in body ? body.customerId : currentOwner;
    const moving = nextOwner !== currentOwner;
    if (moving) {
      const parsed = updateVehicleSchema.shape.customerId.parse(nextOwner);
      await requireActiveCustomer(tx, garageId, parsed);
    }
    const current = await lockVehicle(tx, garageId, id);
    if (current.archivedAt) {
      throw new AppError(409, 'ARCHIVED', 'Restore this vehicle before editing.');
    }
    const input = updateVehicleSchema.parse({ ...current, ...body });
    const next = {
      ...input,
      normalizedRegistration: normalizeRegistration(input.registrationNumber),
    };
    const changed = (Object.keys(next) as (keyof typeof next)[]).filter(
      (key) => next[key] !== current[key],
    );
    if (!changed.length) return;
    if (next.normalizedRegistration !== current.normalizedRegistration) {
      await refuseDuplicateRegistration(tx, garageId, next.normalizedRegistration, id);
    }
    await tx.update(vehicles).set(next).where(ours(garageId, id));
    await recordActivity(tx, {
      ...scope,
      type: 'vehicle.updated',
      targetId: id,
      metadata: { fields: changed.filter((key) => key !== 'normalizedRegistration').join(', ') },
    });
  });
  return getVehicle(db, garageId, id);
}

export async function setVehicleArchived(db: Db, scope: Scope, id: string, archived: boolean) {
  const { garageId } = scope;
  await db.transaction(async (tx) => {
    // A restored vehicle must not belong to an archived, and so hidden, customer.
    if (!archived) await requireActiveCustomer(tx, garageId, await ownerOf(tx, garageId, id));
    const current = await lockVehicle(tx, garageId, id);
    if (!!current.archivedAt === archived) return;
    if (archived) {
      const [open] = await tx
        .select({ id: jobCards.id })
        .from(jobCards)
        .where(
          and(
            eq(jobCards.garageId, garageId),
            eq(jobCards.vehicleId, id),
            notInArray(jobCards.status, ['delivered', 'cancelled']),
          ),
        );
      if (open) {
        throw new AppError(
          409,
          'HAS_ACTIVE_JOB',
          'This vehicle has a job card in progress. Deliver or cancel it first.',
          { jobId: open.id },
        );
      }
    }
    await tx
      .update(vehicles)
      .set({ archivedAt: archived ? new Date() : null })
      .where(ours(garageId, id));
    await recordActivity(tx, {
      ...scope,
      type: archived ? 'vehicle.archived' : 'vehicle.restored',
      targetId: id,
    });
  });
  return getVehicle(db, garageId, id);
}
