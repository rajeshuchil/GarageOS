import { customers, vehicles } from '@garageos/database';
import {
  createCustomerSchema,
  customerSchema,
  normalizePhone,
  updateCustomerSchema,
  type CustomerDetail,
  type CustomerSummary,
  type customerListQuerySchema,
} from '@garageos/shared';
import { and, asc, count, desc, eq, ilike, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { AppError } from '../../lib/app-error';
import { recordActivity } from '../garages/activity';
import {
  containing,
  notFound,
  phoneDigits,
  takeTurns,
  type Db,
  type Scope,
  type Tx,
} from './shared';

// Written with table names on purpose: Drizzle would leave them out of a one-table query,
// and "garage_id = garage_id" would then count every garage's vehicles.
const activeVehicles = sql<number>`(select count(*)::int from vehicles v
  where v.garage_id = customers.garage_id and v.customer_id = customers.id
  and v.archived_at is null)`;

const summaryColumns = {
  id: customers.id,
  fullName: customers.fullName,
  phone: customers.phone,
  email: customers.email,
  city: customers.city,
  vehicleCount: activeVehicles,
  createdAt: customers.createdAt,
  archivedAt: customers.archivedAt,
};

type SummaryRow = Omit<CustomerSummary, 'createdAt' | 'archivedAt'> & {
  createdAt: Date;
  archivedAt: Date | null;
};

const toSummary = <T extends SummaryRow>(row: T) => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
  archivedAt: row.archivedAt?.toISOString() ?? null,
});

const ours = (garageId: string, id: string) =>
  and(eq(customers.garageId, garageId), eq(customers.id, id));

/** Matches by name, email or part of a phone number. */
export function customerMatches(q: string) {
  const digits = phoneDigits(q);
  return or(
    ilike(customers.fullName, containing(q)),
    ilike(customers.email, containing(q)),
    digits ? ilike(customers.normalizedPhone, containing(digits)) : undefined,
    digits ? ilike(customers.normalizedAlternatePhone, containing(digits)) : undefined,
  );
}

export async function listCustomers(
  db: Db,
  garageId: string,
  query: z.output<typeof customerListQuerySchema>,
) {
  const where = and(
    eq(customers.garageId, garageId),
    query.status === 'active' ? isNull(customers.archivedAt) : isNotNull(customers.archivedAt),
    query.q ? customerMatches(query.q) : undefined,
  );
  const order = query.direction === 'asc' ? asc : desc;
  const [items, [total]] = await Promise.all([
    db
      .select(summaryColumns)
      .from(customers)
      .where(where)
      .orderBy(
        order(query.sort === 'name' ? sql`lower(${customers.fullName})` : customers.createdAt),
        order(customers.id),
      )
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ n: count() }).from(customers).where(where),
  ]);
  return {
    items: items.map(toSummary),
    total: total!.n,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function findCustomers(db: Db, garageId: string, q: string, limit: number) {
  const rows = await db
    .select(summaryColumns)
    .from(customers)
    .where(and(eq(customers.garageId, garageId), isNull(customers.archivedAt), customerMatches(q)))
    .orderBy(sql`lower(${customers.fullName})`)
    .limit(limit);
  return rows.map(toSummary);
}

export async function recentCustomers(db: Db, garageId: string) {
  const rows = await db
    .select(summaryColumns)
    .from(customers)
    .where(and(eq(customers.garageId, garageId), isNull(customers.archivedAt)))
    .orderBy(desc(customers.createdAt))
    .limit(5);
  return rows.map(toSummary);
}

export async function getCustomer(db: Db, garageId: string, id: string): Promise<CustomerDetail> {
  const [row] = await db
    .select({
      ...summaryColumns,
      alternatePhone: customers.alternatePhone,
      address: customers.address,
      state: customers.state,
      postalCode: customers.postalCode,
      notes: customers.notes,
    })
    .from(customers)
    .where(ours(garageId, id));
  if (!row) throw notFound('Customer');
  return toSummary(row);
}

/** Customers in this garage with this number, including archived ones, so none is re-entered. */
export async function phoneMatches(
  db: Db | Tx,
  garageId: string,
  phone: string,
  excludeId?: string,
) {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];
  return db
    .select({ id: customers.id, fullName: customers.fullName, archivedAt: customers.archivedAt })
    .from(customers)
    .where(
      and(
        eq(customers.garageId, garageId),
        or(
          eq(customers.normalizedPhone, normalized),
          eq(customers.normalizedAlternatePhone, normalized),
        ),
        excludeId ? ne(customers.id, excludeId) : undefined,
      ),
    )
    .limit(5);
}

async function refuseSharedPhone(tx: Tx, garageId: string, phone: string, excludeId?: string) {
  const matches = await phoneMatches(tx, garageId, phone, excludeId);
  if (matches.length) {
    throw new AppError(
      409,
      'DUPLICATE_PHONE',
      'A customer with this phone number already exists. Check before adding another.',
      { customers: matches.map(({ id, fullName }) => ({ id, fullName })) },
    );
  }
}

const columnsFrom = (input: z.output<typeof updateCustomerSchema>) => {
  // The customer's own details; this also drops the "shared phone" confirmation.
  const fields = customerSchema.parse(input);
  return {
    ...fields,
    normalizedPhone: normalizePhone(fields.phone)!,
    normalizedAlternatePhone: normalizePhone(fields.alternatePhone) ?? '',
  };
};

/** Used on its own and inside "new customer with a vehicle". */
export async function insertCustomer(
  tx: Tx,
  { garageId, actorId }: Scope,
  { requestId, ...input }: z.output<typeof createCustomerSchema>,
) {
  await takeTurns(tx, `${garageId}:phone:${normalizePhone(input.phone)}`);
  const [existing] = await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.garageId, garageId), eq(customers.creationKey, requestId)));
  if (existing) return { id: existing.id, created: false };

  if (!input.allowSharedPhone) await refuseSharedPhone(tx, garageId, input.phone);
  const [row] = await tx
    .insert(customers)
    .values({ ...columnsFrom(input), garageId, creationKey: requestId, createdBy: actorId })
    .returning({ id: customers.id });
  await recordActivity(tx, { garageId, actorId, type: 'customer.created', targetId: row!.id });
  return { id: row!.id, created: true };
}

export const createCustomer = (db: Db, scope: Scope, body: unknown) => {
  const input = createCustomerSchema.parse(body);
  return db.transaction((tx) => insertCustomer(tx, scope, input));
};

/** Locks the row, so archiving and adding a vehicle cannot slip past each other. */
export async function lockCustomer(tx: Tx, garageId: string, id: string) {
  const [row] = await tx.select().from(customers).where(ours(garageId, id)).for('update');
  if (!row) throw notFound('Customer');
  return row;
}

/** Only the fields that were sent change; the result is validated as a whole. */
export async function updateCustomer(db: Db, scope: Scope, id: string, body: object) {
  await db.transaction(async (tx) => {
    const current = await lockCustomer(tx, scope.garageId, id);
    if (current.archivedAt) {
      throw new AppError(409, 'ARCHIVED', 'Restore this customer before editing.');
    }
    const input = updateCustomerSchema.parse({ ...current, ...body });
    const next = columnsFrom(input);
    const changed = (Object.keys(next) as (keyof typeof next)[]).filter(
      (key) => next[key] !== current[key],
    );
    if (!changed.length) return;
    if (next.normalizedPhone !== current.normalizedPhone && !input.allowSharedPhone) {
      await takeTurns(tx, `${scope.garageId}:phone:${next.normalizedPhone}`);
      await refuseSharedPhone(tx, scope.garageId, input.phone, id);
    }
    await tx.update(customers).set(next).where(ours(scope.garageId, id));
    await recordActivity(tx, {
      ...scope,
      type: 'customer.updated',
      targetId: id,
      // Which fields changed, never their values.
      metadata: { fields: changed.filter((key) => !key.startsWith('normalized')).join(', ') },
    });
  });
  return getCustomer(db, scope.garageId, id);
}

export async function setCustomerArchived(db: Db, scope: Scope, id: string, archived: boolean) {
  await db.transaction(async (tx) => {
    const current = await lockCustomer(tx, scope.garageId, id);
    if (!!current.archivedAt === archived) return;
    if (archived) {
      const [active] = await tx
        .select({ n: count() })
        .from(vehicles)
        .where(
          and(
            eq(vehicles.garageId, scope.garageId),
            eq(vehicles.customerId, id),
            isNull(vehicles.archivedAt),
          ),
        );
      if (active!.n > 0) {
        throw new AppError(
          409,
          'HAS_ACTIVE_VEHICLES',
          'Archive this customer’s vehicles, or move them to another customer, first.',
        );
      }
    }
    await tx
      .update(customers)
      .set({ archivedAt: archived ? new Date() : null })
      .where(ours(scope.garageId, id));
    await recordActivity(tx, {
      ...scope,
      type: archived ? 'customer.archived' : 'customer.restored',
      targetId: id,
    });
  });
  return getCustomer(db, scope.garageId, id);
}
