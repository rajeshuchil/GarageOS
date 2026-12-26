import {
  garageMembers,
  jobCards,
  jobCounters,
  jobEvents,
  jobTasks,
  users,
} from '@garageos/database';
import {
  addNoteSchema,
  addTaskSchema,
  approveJobSchema,
  assignJobSchema,
  createJobSchema,
  isClosed,
  JOB_MOVES,
  jobNumber,
  movesFor,
  TASK_STATUS_LABEL,
  transitionJobSchema,
  updateJobSchema,
  updateTaskSchema,
  type JobCardStatus,
} from '@garageos/shared';
import { and, count, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { AppError } from '../../lib/app-error';
import { recordActivity } from '../garages/activity';
import { lockCustomer } from '../records/customers.service';
import { insertReading } from '../records/odometer.service';
import { notFound, type Db, type Scope, type Tx } from '../records/shared';
import { lockVehicle, ownerOf } from '../records/vehicles.service';
import { permitted, type JobScope } from './access';

const conflict = (code: string, message: string, details?: unknown) =>
  new AppError(409, code, message, details);
const forbidden = () => new AppError(403, 'FORBIDDEN', 'Your role does not allow this.');

/** A promise slightly in the past is a slow form, not a mistake. */
const GRACE_MS = 5 * 60_000;

async function addEvent(
  tx: Tx,
  scope: JobScope,
  jobCardId: string,
  event: Omit<
    typeof jobEvents.$inferInsert,
    'garageId' | 'jobCardId' | 'actorId' | 'actorName' | 'id'
  >,
) {
  await tx.insert(jobEvents).values({
    ...event,
    garageId: scope.garageId,
    jobCardId,
    actorId: scope.actorId,
    actorName: scope.actorName,
  });
}

const ourJob = (garageId: string, id: string) =>
  and(eq(jobCards.garageId, garageId), eq(jobCards.id, id));

/**
 * Locks the card until the transaction ends, so changes to it happen one at a time. A mechanic
 * who is not assigned gets the same answer as for a card that does not exist.
 */
async function lockJob(tx: Tx, scope: JobScope, id: string) {
  const [job] = await tx.select().from(jobCards).where(ourJob(scope.garageId, id)).for('update');
  if (!job || (scope.role === 'mechanic' && job.mechanicId !== scope.actorId)) {
    throw notFound('Job');
  }
  return job;
}

function requireCurrent(job: { version: number }, version: number) {
  if (job.version !== version) {
    throw conflict(
      'STALE_JOB',
      'Someone else changed this job card. Reload it, check, then save again.',
      { version: job.version },
    );
  }
}

function requireOpen(job: { status: string }) {
  if (isClosed(job.status as JobCardStatus)) {
    throw conflict('JOB_CLOSED', 'This job is closed and can no longer be changed.');
  }
}

/** Saves a change to the card itself and moves its version on. */
const saveJob = (
  tx: Tx,
  scope: JobScope,
  job: { id: string; version: number },
  values: Partial<typeof jobCards.$inferInsert>,
) =>
  tx
    .update(jobCards)
    .set({ ...values, version: job.version + 1, updatedBy: scope.actorId })
    .where(ourJob(scope.garageId, job.id));

/** The mechanic's membership, held so they cannot be removed while being given the job. */
async function lockMechanic(tx: Tx, garageId: string, userId: string) {
  const [member] = await tx
    .select({ name: users.name })
    .from(garageMembers)
    .innerJoin(users, eq(users.id, garageMembers.userId))
    .where(
      and(
        eq(garageMembers.garageId, garageId),
        eq(garageMembers.userId, userId),
        eq(garageMembers.role, 'mechanic'),
      ),
    )
    .for('share', { of: garageMembers });
  if (!member) throw notFound('Mechanic');
  return member.name;
}

/**
 * The next number for this garage. The counter row stays locked until the job is committed, so
 * two jobs cannot share a number, and a failed creation gives its number back.
 */
async function nextNumber(tx: Tx, garageId: string) {
  const [row] = await tx
    .insert(jobCounters)
    .values({ garageId, lastNumber: 1 })
    .onConflictDoUpdate({
      target: jobCounters.garageId,
      set: { lastNumber: sql`${jobCounters.lastNumber} + 1` },
    })
    .returning({ number: jobCounters.lastNumber });
  return row!.number;
}

/** The card, its tasks, the intake odometer reading and history are saved together or not at all. */
export function createJob(db: Db, scope: JobScope, body: unknown) {
  const input = createJobSchema.parse(body);
  const { garageId, actorId } = scope;

  return db.transaction(async (tx) => {
    // Lock order everywhere: member, customer, vehicle, then the number counter.
    const mechanicName = input.mechanicId
      ? await lockMechanic(tx, garageId, input.mechanicId)
      : null;
    const customerId = await ownerOf(tx, garageId, input.vehicleId);
    const customer = await lockCustomer(tx, garageId, customerId);
    const vehicle = await lockVehicle(tx, garageId, input.vehicleId);

    const [repeat] = await tx
      .select({ id: jobCards.id })
      .from(jobCards)
      .where(and(eq(jobCards.garageId, garageId), eq(jobCards.creationKey, input.requestId)));
    if (repeat) return { id: repeat.id, created: false };

    if (vehicle.customerId !== customerId) {
      throw conflict('VEHICLE_MOVED', 'This vehicle just changed customer. Please try again.');
    }
    if (vehicle.archivedAt) {
      throw conflict('ARCHIVED', 'Restore this vehicle before opening a job card.');
    }
    const [open] = await tx
      .select({ id: jobCards.id, number: jobCards.number })
      .from(jobCards)
      .where(
        and(
          eq(jobCards.garageId, garageId),
          eq(jobCards.vehicleId, input.vehicleId),
          notInArray(jobCards.status, ['delivered', 'cancelled']),
        ),
      );
    if (open) {
      throw conflict(
        'ACTIVE_JOB_EXISTS',
        `This vehicle already has an open job card, ${jobNumber(open.number)}.`,
        { jobId: open.id, number: jobNumber(open.number) },
      );
    }
    const expected = input.expectedDeliveryAt ? new Date(input.expectedDeliveryAt) : null;
    if (expected && expected.getTime() < Date.now() - GRACE_MS) {
      throw new AppError(400, 'PAST_DELIVERY', 'The expected delivery time has already passed.');
    }
    if (input.odometerKm !== null) {
      await insertReading(
        tx,
        scope,
        input.vehicleId,
        { readingKm: input.odometerKm, notes: '' },
        'job_card',
      );
    }

    const [row] = await tx
      .insert(jobCards)
      .values({
        garageId,
        number: await nextNumber(tx, garageId),
        vehicleId: vehicle.id,
        customerId,
        customerName: customer.fullName,
        customerPhone: customer.phone,
        registrationNumber: vehicle.registrationNumber,
        manufacturer: vehicle.manufacturer,
        model: vehicle.model,
        odometerKm: input.odometerKm,
        serviceType: input.serviceType,
        priority: input.priority,
        complaints: input.complaints,
        mechanicId: input.mechanicId,
        mechanicName,
        approvalRequired: input.approvalRequired,
        expectedDeliveryAt: expected,
        creationKey: input.requestId,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: jobCards.id });
    const id = row!.id;
    if (input.tasks.length) {
      await tx.insert(jobTasks).values(
        input.tasks.map((title, position) => ({
          garageId,
          jobCardId: id,
          title,
          position,
          createdBy: actorId,
        })),
      );
    }
    await addEvent(tx, scope, id, { type: 'created', toValue: 'received' });
    if (mechanicName) {
      await addEvent(tx, scope, id, { type: 'assignment', toValue: mechanicName });
    }
    await recordActivity(tx, { garageId, actorId, type: 'job.created', targetId: id });
    return { id, created: true };
  });
}

const FIELD_NAMES = {
  complaints: 'complaints',
  findings: 'inspection findings',
  serviceType: 'service type',
  priority: 'priority',
  expectedDeliveryAt: 'expected delivery',
  approvalRequired: 'approval requirement',
} as const;

export function updateJob(db: Db, scope: JobScope, id: string, body: unknown) {
  const { version, expectedDeliveryAt, ...rest } = updateJobSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    requireOpen(job);
    requireCurrent(job, version);
    const input = {
      ...rest,
      ...(expectedDeliveryAt !== undefined && {
        expectedDeliveryAt: expectedDeliveryAt ? new Date(expectedDeliveryAt) : null,
      }),
    };
    const changed = (Object.keys(input) as (keyof typeof input)[]).filter(
      (key) => input[key] !== undefined && String(input[key]) !== String(job[key]),
    );
    if (!changed.length) return;

    const may = permitted(job, scope);
    // Findings belong to whoever does the work; everything else to the front desk.
    if (changed.some((key) => key !== 'findings') && !may.edit) throw forbidden();
    if (changed.includes('findings') && !may.findings) {
      throw conflict('WRONG_STAGE', 'Findings cannot be changed at this stage.');
    }
    if (input.expectedDeliveryAt && input.expectedDeliveryAt < job.receivedAt) {
      throw new AppError(400, 'PAST_DELIVERY', 'Delivery cannot be before the vehicle arrived.');
    }
    await saveJob(tx, scope, job, input);
    await addEvent(tx, scope, id, {
      type: 'update',
      note: `Changed ${changed.map((key) => FIELD_NAMES[key]).join(', ')}`,
    });
  });
}

export function assignJob(db: Db, scope: JobScope, id: string, body: unknown) {
  const { version, mechanicId, reason } = assignJobSchema.parse(body);
  return db.transaction(async (tx) => {
    const mechanicName = mechanicId ? await lockMechanic(tx, scope.garageId, mechanicId) : null;
    const job = await lockJob(tx, scope, id);
    requireOpen(job);
    if (job.mechanicId === mechanicId) return;
    requireCurrent(job, version);
    await saveJob(tx, scope, job, { mechanicId, mechanicName });
    await addEvent(tx, scope, id, {
      type: 'assignment',
      fromValue: job.mechanicName,
      toValue: mechanicName,
      note: reason,
    });
    await recordActivity(tx, { ...scope, type: 'job.assigned', targetId: id });
  });
}

export function transitionJob(db: Db, scope: JobScope, id: string, body: unknown) {
  const { version, to, reason } = transitionJobSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    const from = job.status as JobCardStatus;
    // Asked twice (a double click, a retry): the first one already did it.
    if (from === to) return;
    if (!JOB_MOVES.some((m) => m.from === from && m.to === to)) {
      requireOpen(job);
      throw conflict('INVALID_TRANSITION', 'A job cannot move there from its current stage.');
    }
    requireCurrent(job, version);
    const [open] = await tx
      .select({ n: count() })
      .from(jobTasks)
      .where(
        and(
          eq(jobTasks.garageId, scope.garageId),
          eq(jobTasks.jobCardId, id),
          inArray(jobTasks.status, ['pending', 'in_progress']),
        ),
      );
    const move = movesFor(
      {
        status: from,
        approvalRequired: job.approvalRequired,
        approved: !!job.approvedAt,
        openTasks: open!.n,
      },
      scope.role,
      job.mechanicId === scope.actorId,
    ).find((m) => m.to === to);
    if (!move) throw forbidden();
    if (move.blocked) throw conflict('BLOCKED', move.blocked);
    if (move.needsReason && reason.length < 3) {
      throw new AppError(400, 'REASON_REQUIRED', 'Say why, in at least 3 characters.');
    }

    const now = new Date();
    await saveJob(tx, scope, job, {
      status: to,
      startedAt: to === 'in_progress' ? (job.startedAt ?? now) : job.startedAt,
      readyAt: to === 'ready' ? now : to === 'delivered' ? job.readyAt : null,
      ...(to === 'delivered' && { deliveredAt: now }),
      ...(to === 'cancelled' && { cancelledAt: now, cancellationReason: reason }),
      // A new request for approval cancels any earlier one.
      ...(to === 'awaiting_approval' && {
        approvalRequired: true,
        approvedAt: null,
        approvalMethod: null,
        approvalNote: null,
        approvedByName: null,
      }),
    });
    await addEvent(tx, scope, id, { type: 'status', fromValue: from, toValue: to, note: reason });
    await recordActivity(tx, {
      ...scope,
      type: 'job.status_changed',
      targetId: id,
      metadata: { from, to },
    });
  });
}

/** Staff write down an approval the customer gave them. Nothing is ever approved by itself. */
export function approveJob(db: Db, scope: JobScope, id: string, body: unknown) {
  const { version, method, note } = approveJobSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    if (job.status !== 'awaiting_approval') {
      throw conflict('WRONG_STAGE', 'This job is not waiting for approval.');
    }
    if (job.approvedAt) return;
    requireCurrent(job, version);
    if (!permitted(job, scope).approve) throw forbidden();
    await saveJob(tx, scope, job, {
      approvedAt: new Date(),
      approvalMethod: method,
      approvalNote: note,
      approvedByName: scope.actorName,
    });
    await addEvent(tx, scope, id, { type: 'approval', toValue: method, note });
  });
}

export function addTask(db: Db, scope: JobScope, id: string, body: unknown) {
  const { title } = addTaskSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    requireOpen(job);
    if (!permitted(job, scope).addTask) {
      throw conflict('WRONG_STAGE', 'Tasks cannot be added at this stage.');
    }
    const tasks = await tx
      .select({ title: jobTasks.title, status: jobTasks.status })
      .from(jobTasks)
      .where(and(eq(jobTasks.garageId, scope.garageId), eq(jobTasks.jobCardId, id)));
    // The same unfinished task sent twice stays one task.
    if (tasks.some((t) => t.title === title && t.status === 'pending')) return;
    if (tasks.length >= 50) throw conflict('TOO_MANY_TASKS', 'A job can have at most 50 tasks.');
    await tx.insert(jobTasks).values({
      garageId: scope.garageId,
      jobCardId: id,
      title,
      position: tasks.length,
      createdBy: scope.actorId,
    });
    await addEvent(tx, scope, id, { type: 'task', toValue: 'Added', note: title });
  });
}

export function updateTask(db: Db, scope: JobScope, id: string, taskId: string, body: unknown) {
  const { status, skipReason } = updateTaskSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    requireOpen(job);
    const where = and(
      eq(jobTasks.garageId, scope.garageId),
      eq(jobTasks.jobCardId, id),
      eq(jobTasks.id, taskId),
    );
    const [task] = await tx.select().from(jobTasks).where(where);
    if (!task) throw notFound('Task');
    if (task.status === status) return;
    if (!permitted(job, scope).workTasks) {
      throw conflict('WRONG_STAGE', 'Start the repair before updating tasks.');
    }
    await tx
      .update(jobTasks)
      .set({
        status,
        skipReason: status === 'skipped' ? skipReason : '',
        completedAt: status === 'completed' ? new Date() : null,
        completedByName: status === 'completed' ? scope.actorName : null,
      })
      .where(where);
    await addEvent(tx, scope, id, {
      type: 'task',
      toValue: TASK_STATUS_LABEL[status],
      note: status === 'skipped' ? `${task.title}: ${skipReason}` : task.title,
    });
  });
}

export function addNote(db: Db, scope: JobScope, id: string, body: unknown) {
  const { text } = addNoteSchema.parse(body);
  return db.transaction(async (tx) => {
    const job = await lockJob(tx, scope, id);
    requireOpen(job);
    await addEvent(tx, scope, id, { type: 'note', note: text });
  });
}

/** When someone leaves the garage, their unfinished work returns to "unassigned". */
export async function unassignOpenJobs(tx: Tx, scope: Scope, mechanicId: string) {
  const jobs = await tx
    .update(jobCards)
    .set({ mechanicId: null, mechanicName: null, version: sql`${jobCards.version} + 1` })
    .where(
      and(
        eq(jobCards.garageId, scope.garageId),
        eq(jobCards.mechanicId, mechanicId),
        notInArray(jobCards.status, ['delivered', 'cancelled']),
      ),
    )
    .returning({ id: jobCards.id });
  if (!jobs.length) return;
  const people = await tx
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(inArray(users.id, [scope.actorId, mechanicId]));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? 'Unknown';
  await tx.insert(jobEvents).values(
    jobs.map((job) => ({
      garageId: scope.garageId,
      jobCardId: job.id,
      type: 'assignment',
      fromValue: nameOf(mechanicId),
      note: 'Removed from the garage',
      actorId: scope.actorId,
      actorName: nameOf(scope.actorId),
    })),
  );
}
