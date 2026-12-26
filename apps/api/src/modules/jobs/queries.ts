import { garages, garageMembers, jobCards, jobEvents, jobTasks, users } from '@garageos/database';
import {
  BOARD_STATUSES,
  JOB_STATUSES,
  jobNumber,
  movesFor,
  normalizeRegistration,
  type boardQuerySchema,
  type JobCardStatus,
  type JobDetail,
  type JobSummary,
  type jobListQuerySchema,
} from '@garageos/shared';
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { z } from 'zod';
import { containing, notFound, type Db } from '../records/shared';
import { permitted, type JobScope } from './access';

// Table names are written out in these fragments on purpose: Drizzle would leave them out of a
// one-table query, and the sub-queries would then compare a column with itself.
const tasksWhere = sql`from job_card_tasks t
  where t.garage_id = job_cards.garage_id and t.job_card_id = job_cards.id`;
const tasksTotal = sql<number>`(select count(*)::int ${tasksWhere})`;
const tasksDone = sql<number>`(select count(*)::int ${tasksWhere}
  and t.status in ('completed', 'skipped'))`;
const completedWork = sql<string[]>`array(select t.title ${tasksWhere}
  and t.status = 'completed' order by t.position)`;
/** Late means not yet ready when the customer was promised it. */
const isOverdue = sql<boolean>`coalesce(job_cards.expected_delivery_at < now()
  and job_cards.status not in ('ready', 'delivered', 'cancelled'), false)`;
const isOpen = sql`job_cards.status not in ('delivered', 'cancelled')`;

const columns = {
  id: jobCards.id,
  number: jobCards.number,
  status: jobCards.status,
  priority: jobCards.priority,
  registrationNumber: jobCards.registrationNumber,
  manufacturer: jobCards.manufacturer,
  model: jobCards.model,
  customerName: jobCards.customerName,
  mechanicId: jobCards.mechanicId,
  mechanicName: jobCards.mechanicName,
  receivedAt: jobCards.receivedAt,
  expectedDeliveryAt: jobCards.expectedDeliveryAt,
  deliveredAt: jobCards.deliveredAt,
  overdue: isOverdue,
  tasksDone,
  tasksTotal,
  completedWork,
  complaints: jobCards.complaints,
  findings: jobCards.findings,
  odometerKm: jobCards.odometerKm,
  version: jobCards.version,
  approvalRequired: jobCards.approvalRequired,
  approvedAt: jobCards.approvedAt,
};

/** Mechanics only ever see the cards assigned to them. Every job query starts here. */
const visible = (scope: JobScope) =>
  and(
    eq(jobCards.garageId, scope.garageId),
    scope.role === 'mechanic' ? eq(jobCards.mechanicId, scope.actorId) : undefined,
  );

const select = (db: Db) => db.select(columns).from(jobCards);
type Row = Awaited<ReturnType<typeof select>>[number];

function toSummary(row: Row, scope: JobScope): JobSummary {
  const { approvalRequired, approvedAt, ...rest } = row;
  const status = row.status as JobCardStatus;
  return {
    ...rest,
    status,
    priority: row.priority as JobSummary['priority'],
    number: jobNumber(row.number),
    customerName: scope.role === 'mechanic' ? null : row.customerName,
    receivedAt: row.receivedAt.toISOString(),
    expectedDeliveryAt: row.expectedDeliveryAt?.toISOString() ?? null,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    moves: movesFor(
      {
        status,
        approvalRequired,
        approved: !!approvedAt,
        openTasks: row.tasksTotal - row.tasksDone,
      },
      scope.role,
      row.mechanicId === scope.actorId,
    ),
  };
}

const summaries = async (query: Promise<Row[]>, scope: JobScope) =>
  (await query).map((row) => toSummary(row, scope));

async function timezoneOf(db: Db, garageId: string) {
  const [row] = await db
    .select({ timezone: garages.timezone })
    .from(garages)
    .where(eq(garages.id, garageId));
  return row!.timezone;
}

/** Job number, plate (however spaced), model and, for owners and managers, customer. */
function matches(q: string, scope: JobScope) {
  const number = /^(?:job-?)?0*(\d{1,6})$/i.exec(q)?.[1];
  const plate = normalizeRegistration(q);
  return or(
    number ? eq(jobCards.number, Number(number)) : undefined,
    plate.length >= 2
      ? sql`regexp_replace(upper(job_cards.registration_number), '[^A-Z0-9]', '', 'g') like ${containing(plate)}`
      : undefined,
    ilike(sql`job_cards.manufacturer || ' ' || job_cards.model`, containing(q)),
    scope.role === 'mechanic' ? undefined : ilike(jobCards.customerName, containing(q)),
  );
}

function filtered(
  scope: JobScope,
  query: z.output<typeof boardQuerySchema>,
  timezone: string,
): SQL | undefined {
  const day = sql`(job_cards.received_at at time zone ${timezone})::date`;
  return and(
    visible(scope),
    query.q ? matches(query.q, scope) : undefined,
    query.priority ? eq(jobCards.priority, query.priority) : undefined,
    query.mechanic === 'unassigned'
      ? sql`job_cards.mechanic_id is null`
      : query.mechanic
        ? eq(jobCards.mechanicId, query.mechanic)
        : undefined,
    query.from ? sql`${day} >= ${query.from}` : undefined,
    query.to ? sql`${day} <= ${query.to}` : undefined,
    query.overdue ? isOverdue : undefined,
  );
}

export async function listJobs(
  db: Db,
  scope: JobScope,
  query: z.output<typeof jobListQuerySchema>,
) {
  const where = and(
    filtered(scope, query, await timezoneOf(db, scope.garageId)),
    query.status === 'active'
      ? isOpen
      : query.status === 'closed'
        ? inArray(jobCards.status, ['delivered', 'cancelled'])
        : query.status === 'all'
          ? undefined
          : eq(jobCards.status, query.status),
    query.vehicleId ? eq(jobCards.vehicleId, query.vehicleId) : undefined,
    query.customerId ? eq(jobCards.customerId, query.customerId) : undefined,
  );
  const order = query.direction === 'asc' ? asc : desc;
  const by = {
    received: jobCards.receivedAt,
    number: jobCards.number,
    expected: jobCards.expectedDeliveryAt,
    updated: jobCards.updatedAt,
  }[query.sort];
  const [items, [total]] = await Promise.all([
    summaries(
      select(db)
        .where(where)
        .orderBy(sql`${order(by)} nulls last`, order(jobCards.number))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      scope,
    ),
    db.select({ n: count() }).from(jobCards).where(where),
  ]);
  return { items, total: total!.n, page: query.page, pageSize: query.pageSize };
}

export const BOARD_LIMIT = 20;

/** The oldest 20 of each stage, urgent first, with the full count of each. */
export async function jobBoard(db: Db, scope: JobScope, query: z.output<typeof boardQuerySchema>) {
  const where = filtered(scope, query, await timezoneOf(db, scope.garageId));
  const totals = await db
    .select({ status: jobCards.status, n: count() })
    .from(jobCards)
    .where(and(where, isOpen))
    .groupBy(jobCards.status);
  const columnsOfBoard = await Promise.all(
    BOARD_STATUSES.map(async (status) => ({
      status,
      total: totals.find((t) => t.status === status)?.n ?? 0,
      items: await summaries(
        select(db)
          .where(and(where, eq(jobCards.status, status)))
          .orderBy(
            sql`array_position(array['urgent', 'high', 'normal'], job_cards.priority)`,
            asc(jobCards.receivedAt),
          )
          .limit(BOARD_LIMIT),
        scope,
      ),
    })),
  );
  return { columns: columnsOfBoard };
}

export async function jobCounts(db: Db, scope: JobScope) {
  const timezone = await timezoneOf(db, scope.garageId);
  const today = sql`(now() at time zone ${timezone})::date`;
  const onToday = (column: SQL) => sql`(${column} at time zone ${timezone})::date = ${today}`;
  const [statuses, [totals], attention, recent] = await Promise.all([
    db
      .select({ status: jobCards.status, n: count() })
      .from(jobCards)
      .where(visible(scope))
      .groupBy(jobCards.status),
    db
      .select({
        total: count(),
        receivedToday: sql<number>`count(*) filter (where ${onToday(sql`job_cards.received_at`)})::int`,
        deliveredToday: sql<number>`count(*) filter (where ${onToday(sql`job_cards.delivered_at`)})::int`,
        overdue: sql<number>`count(*) filter (where ${isOverdue})::int`,
        unassigned: sql<number>`count(*) filter (where job_cards.mechanic_id is null and ${isOpen})::int`,
        openTasks: sql<number>`coalesce(sum(${tasksTotal} - ${tasksDone}) filter (where ${isOpen}), 0)::int`,
      })
      .from(jobCards)
      .where(visible(scope)),
    // What needs someone now: late first, then the nearest promises.
    summaries(
      select(db)
        .where(and(visible(scope), isOpen))
        .orderBy(sql`job_cards.expected_delivery_at asc nulls last`, asc(jobCards.receivedAt))
        .limit(6),
      scope,
    ),
    summaries(select(db).where(visible(scope)).orderBy(desc(jobCards.updatedAt)).limit(5), scope),
  ]);
  const byStatus = Object.fromEntries(
    JOB_STATUSES.map((status) => [status, statuses.find((s) => s.status === status)?.n ?? 0]),
  ) as Record<JobCardStatus, number>;
  const active = BOARD_STATUSES.reduce((sum, status) => sum + byStatus[status], 0);
  return { byStatus, active, ...totals!, attention, recent };
}

export async function findJobs(db: Db, scope: JobScope, q: string, limit: number) {
  return summaries(
    select(db)
      .where(and(visible(scope), matches(q, scope)))
      // Cards still in the workshop first, then the newest.
      .orderBy(sql`job_cards.status in ('delivered', 'cancelled')`, desc(jobCards.receivedAt))
      .limit(limit),
    scope,
  );
}

export async function getJob(db: Db, scope: JobScope, id: string): Promise<JobDetail> {
  const [row] = await db
    .select({
      ...columns,
      vehicleId: jobCards.vehicleId,
      customerId: jobCards.customerId,
      customerPhone: jobCards.customerPhone,
      serviceType: jobCards.serviceType,
      approvalMethod: jobCards.approvalMethod,
      approvalNote: jobCards.approvalNote,
      approvedByName: jobCards.approvedByName,
      cancellationReason: jobCards.cancellationReason,
    })
    .from(jobCards)
    .where(and(visible(scope), eq(jobCards.id, id)));
  if (!row) throw notFound('Job');

  const {
    vehicleId,
    customerId,
    customerPhone,
    serviceType,
    approvalMethod,
    approvalNote,
    approvedByName,
    cancellationReason,
    ...summary
  } = row;
  const mechanic = scope.role === 'mechanic';
  const [tasks, events] = await Promise.all([
    db
      .select({
        id: jobTasks.id,
        title: jobTasks.title,
        status: jobTasks.status,
        skipReason: jobTasks.skipReason,
        completedByName: jobTasks.completedByName,
      })
      .from(jobTasks)
      .where(and(eq(jobTasks.garageId, scope.garageId), eq(jobTasks.jobCardId, id)))
      .orderBy(asc(jobTasks.position)),
    db
      .select({
        id: jobEvents.id,
        type: jobEvents.type,
        from: jobEvents.fromValue,
        to: jobEvents.toValue,
        note: jobEvents.note,
        actorName: jobEvents.actorName,
        createdAt: jobEvents.createdAt,
      })
      .from(jobEvents)
      .where(and(eq(jobEvents.garageId, scope.garageId), eq(jobEvents.jobCardId, id)))
      .orderBy(desc(jobEvents.createdAt))
      .limit(200),
  ]);

  return {
    ...toSummary(summary, scope),
    // Mechanics get the vehicle's facts from the card itself, not a way into the directory.
    vehicleId: mechanic ? null : vehicleId,
    customerId: mechanic ? null : customerId,
    customerPhone: mechanic ? null : customerPhone,
    serviceType: serviceType as JobDetail['serviceType'],
    approvalRequired: row.approvalRequired,
    approval: row.approvedAt
      ? {
          at: row.approvedAt.toISOString(),
          method: approvalMethod!,
          // The note may quote the customer.
          note: mechanic ? null : approvalNote,
          byName: approvedByName!,
        }
      : null,
    cancellationReason,
    tasks: tasks as JobDetail['tasks'],
    events: events.map((event) => ({
      ...event,
      type: event.type as JobDetail['events'][number]['type'],
      note: mechanic && event.type === 'approval' ? '' : event.note,
      createdAt: event.createdAt.toISOString(),
    })),
    may: permitted(row, scope),
  };
}

export const listMechanics = (db: Db, garageId: string) =>
  db
    .select({ id: users.id, name: users.name })
    .from(garageMembers)
    .innerJoin(users, eq(users.id, garageMembers.userId))
    .where(and(eq(garageMembers.garageId, garageId), eq(garageMembers.role, 'mechanic')))
    .orderBy(asc(users.name));
