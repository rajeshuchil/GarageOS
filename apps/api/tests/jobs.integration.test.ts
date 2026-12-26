// REAL integration tests: the actual API, sign-in and PostgreSQL, on a temporary database.
import { jobCards, jobCounters, odometerReadings, vehicles } from '@garageos/database';
import type { JobDetail, JobSummary } from '@garageos/shared';
import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  createOwner,
  createTestAccounts,
  type Browser,
  type TestAccounts,
} from './accounts.helpers';

let t: TestAccounts;
type Garage = { browser: Browser; garageId: string };
type Member = Garage & { memberId: string; userId: string };
let a: Garage;
let b: Garage;
let manager: Member;
let imran: Member;
let other: Member;

const url = (g: Garage, path: string) => `/api/v1/garages/${g.garageId}${path}`;
const userId = async (browser: Browser) =>
  (await browser.get('/api/v1/me').expect(200)).body.data.user.id as string;

async function member(garage: Garage, email: string, role: 'manager' | 'mechanic') {
  const added = await addMember(t, garage, email, role);
  return { ...added, garageId: garage.garageId, userId: await userId(added.browser) };
}

beforeAll(async () => {
  t = await createTestAccounts();
  a = await createOwner(t, 'a@jobs.example', 'Garage A');
  b = await createOwner(t, 'b@jobs.example', 'Garage B');
  manager = await member(a, 'manager@jobs.example', 'manager');
  imran = await member(a, 'imran@jobs.example', 'mechanic');
  other = await member(a, 'other@jobs.example', 'mechanic');
});
afterAll(() => t.destroy());

let n = 1000;
async function vehicle(garage: Garage = a, fullName = 'Arjun Shetty') {
  n += 1;
  const res = await garage.browser
    .post(url(garage, '/vehicles'))
    .send({
      requestId: randomUUID(),
      registrationNumber: `KA19JJ${n}`,
      manufacturer: 'Honda',
      model: 'Activa 6G',
      vehicleType: 'scooter',
      customer: { fullName, phone: String(9_100_000_000 + n) },
    })
    .expect(201);
  return res.body.data.id as string;
}

const jobBody = (vehicleId: string, fields: object = {}) => ({
  requestId: randomUUID(),
  vehicleId,
  complaints: 'Difficulty starting in the morning',
  ...fields,
});
const open = async (garage: Garage, vehicleId: string, fields: object = {}) =>
  (
    await garage.browser
      .post(url(garage, '/job-cards'))
      .send(jobBody(vehicleId, fields))
      .expect(201)
  ).body.data.id as string;
const newJob = async (fields: object = {}, garage: Garage = a) =>
  open(garage, await vehicle(garage), fields);
const data = async <T>(g: Garage, path: string) =>
  (await g.browser.get(url(g, path)).expect(200)).body.data as T;
const job = (g: Garage, id: string) => data<JobDetail>(g, `/job-cards/${id}`);

/** Sends a change with the card's current version. */
async function send(
  g: Garage,
  id: string,
  path: string,
  body: object,
  method: 'post' | 'patch' = 'post',
) {
  // Read as the owner where the caller may no longer be able to read it.
  const reader = g.garageId === a.garageId ? a : g;
  const { version } = await job(reader, id);
  return g.browser[method](url(g, `/job-cards/${id}${path}`)).send({ version, ...body });
}
async function ok(...args: Parameters<typeof send>) {
  const res = await send(...args);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as JobDetail;
}
const move = (g: Garage, id: string, to: string, reason = '') =>
  send(g, id, '/transition', { to, reason });
async function walk(g: Garage, id: string, ...stages: string[]) {
  for (const to of stages) await ok(g, id, '/transition', { to });
}
const finishTasks = async (g: Garage, id: string) => {
  for (const task of (await job(g, id)).tasks) {
    await g.browser
      .patch(url(g, `/job-cards/${id}/tasks/${task.id}`))
      .send({ status: 'completed' })
      .expect(200);
  }
};

describe('creating job cards', () => {
  it('saves the card, its tasks, the intake reading and history together', async () => {
    const vehicleId = await vehicle();
    const id = await open(a, vehicleId, {
      odometerKm: 25100,
      mechanicId: imran.userId,
      tasks: ['Replace engine oil', 'Check battery condition'],
    });
    const card = await job(a, id);
    expect(card).toMatchObject({
      number: expect.stringMatching(/^JOB-\d{6}$/),
      status: 'received',
      odometerKm: 25100,
      customerName: 'Arjun Shetty',
      mechanicName: 'A mechanic',
      tasksTotal: 2,
      tasksDone: 0,
    });
    expect(card.events.map((e) => e.type).sort()).toEqual(['assignment', 'created']);
    const readings = await data<{ readingKm: number; source: string }[]>(
      a,
      `/vehicles/${vehicleId}/odometer`,
    );
    expect(readings).toMatchObject([{ readingKm: 25100, source: 'job_card' }]);
  });

  it('refuses a lower odometer, a past delivery time and an archived vehicle', async () => {
    const vehicleId = await vehicle();
    await a.browser
      .post(url(a, `/vehicles/${vehicleId}/odometer`))
      .send({ readingKm: 500 })
      .expect(201);
    const post = (fields: object) =>
      a.browser.post(url(a, '/job-cards')).send(jobBody(vehicleId, fields));
    expect((await post({ odometerKm: 400 })).body.error.code).toBe('ODOMETER_DECREASING');
    expect((await post({ expectedDeliveryAt: '2020-01-01T10:00:00+05:30' })).status).toBe(400);
    expect((await post({ complaints: ' ' })).status).toBe(400);
    await a.browser.post(url(a, `/vehicles/${vehicleId}/archive`)).expect(200);
    expect((await post({})).body.error.code).toBe('ARCHIVED');
  });

  it('returns the same card for a repeated request and links to the open one', async () => {
    const vehicleId = await vehicle();
    const body = jobBody(vehicleId);
    const results = await Promise.all(
      [1, 2, 3].map(() => a.browser.post(url(a, '/job-cards')).send(body)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(new Set(results.map((r) => r.body.data.id)).size).toBe(1);

    const second = await a.browser.post(url(a, '/job-cards')).send(jobBody(vehicleId)).expect(409);
    expect(second.body.error).toMatchObject({
      code: 'ACTIVE_JOB_EXISTS',
      details: { jobId: results[0]!.body.data.id },
    });
    await a.browser.post(url(a, `/vehicles/${vehicleId}/archive`)).expect(409);
  });

  it('gives simultaneous jobs different numbers with no gaps', async () => {
    const garage = await createOwner(t, 'numbers@jobs.example', 'Numbers Garage');
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) ids.push(await vehicle(garage));
    await Promise.all(ids.map((id) => open(garage, id)));
    const { items } = await data<{ items: JobSummary[] }>(garage, '/job-cards?sort=number');
    expect(items.map((j) => j.number).sort()).toEqual(ids.map((_, i) => `JOB-00000${i + 1}`));
    // Every garage counts on its own.
    const elsewhere = await createOwner(t, 'numbers2@jobs.example', 'Other Numbers');
    const id = await newJob({}, elsewhere);
    expect((await job(elsewhere, id)).number).toBe('JOB-000001');
  });

  it('allows one open job when two people book the same vehicle at once', async () => {
    const vehicleId = await vehicle();
    const results = await Promise.all(
      [a, manager, a, manager].map((g) =>
        g.browser.post(url(g, '/job-cards')).send(jobBody(vehicleId)),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  });

  it('rolls everything back, including the number, when one part fails', async () => {
    await t.db.execute(sql`create function fail_task() returns trigger language plpgsql as $$
      begin if new.title = 'Force a failure' then raise 'forced'; end if; return new; end $$`);
    await t.db.execute(sql`create trigger fail_task before insert on job_card_tasks
      for each row execute function fail_task()`);
    const vehicleId = await vehicle();
    const counter = async () =>
      (await t.db.select().from(jobCounters).where(eq(jobCounters.garageId, a.garageId)))[0]!
        .lastNumber;
    const before = await counter();
    await a.browser
      .post(url(a, '/job-cards'))
      .send(jobBody(vehicleId, { odometerKm: 10, tasks: ['Force a failure'] }))
      .expect(500);
    expect(await counter()).toBe(before);
    expect(
      await t.db.select().from(jobCards).where(eq(jobCards.vehicleId, vehicleId)),
    ).toHaveLength(0);
    expect(
      await t.db.select().from(odometerReadings).where(eq(odometerReadings.vehicleId, vehicleId)),
    ).toHaveLength(0);
  });
});

describe('the status rules', () => {
  it('runs a full visit and then refuses any change', async () => {
    const vehicleId = await vehicle();
    const id = await open(a, vehicleId, { mechanicId: imran.userId, tasks: ['Replace oil'] });
    await walk(imran, id, 'inspection', 'in_progress');
    expect((await move(imran, id, 'quality_check')).body.error.code).toBe('BLOCKED');
    await finishTasks(imran, id);
    await walk(imran, id, 'quality_check');
    expect((await move(imran, id, 'ready')).status).toBe(403);
    await walk(manager, id, 'ready', 'delivered');

    const done = await job(a, id);
    expect(done).toMatchObject({ status: 'delivered', completedWork: ['Replace oil'], moves: [] });
    expect(done.deliveredAt).not.toBeNull();
    for (const [path, body, method] of [
      ['', { findings: 'late edit' }, 'patch'],
      ['/assign', { mechanicId: other.userId }, 'post'],
      ['/transition', { to: 'in_progress', reason: 'again' }, 'post'],
      ['/tasks', { title: 'Another task' }, 'post'],
      ['/notes', { text: 'Late note' }, 'post'],
    ] as const) {
      expect((await send(a, id, path, body, method)).status, path).toBe(409);
    }
    // The vehicle is free for its next visit.
    await open(a, vehicleId);
  });

  it('refuses skipped stages and requires recorded approval', async () => {
    const id = await newJob({ approvalRequired: true });
    expect((await move(a, id, 'delivered')).body.error.code).toBe('INVALID_TRANSITION');
    await walk(a, id, 'inspection');
    expect((await move(a, id, 'in_progress')).body.error.code).toBe('BLOCKED');
    await walk(a, id, 'awaiting_approval');
    expect((await move(a, id, 'in_progress')).body.error.code).toBe('BLOCKED');
    const approved = await ok(a, id, '/approval', { method: 'phone', note: 'Arjun agreed' });
    expect(approved.approval).toMatchObject({ method: 'phone', note: 'Arjun agreed' });
    await walk(a, id, 'in_progress');
    // Extra work found: the old approval no longer counts.
    await ok(a, id, '/transition', { to: 'awaiting_approval', reason: 'Brake drum worn' });
    expect((await job(a, id)).approval).toBeNull();
  });

  it('returns work from quality check, with a reason', async () => {
    const id = await newJob();
    await walk(a, id, 'inspection', 'in_progress', 'quality_check');
    expect((await move(a, id, 'in_progress')).body.error.code).toBe('REASON_REQUIRED');
    await ok(a, id, '/transition', { to: 'in_progress', reason: 'Brake still noisy' });
  });

  it('needs a reason to cancel, and stays cancelled', async () => {
    const id = await newJob();
    expect((await move(a, id, 'cancelled')).body.error.code).toBe('REASON_REQUIRED');
    await ok(manager, id, '/transition', { to: 'cancelled', reason: 'Customer left' });
    expect((await job(a, id)).cancellationReason).toBe('Customer left');
    expect((await move(a, id, 'inspection')).status).toBe(409);
  });

  it('needs a reason to skip a task, and only during the repair', async () => {
    const id = await newJob({ tasks: ['Check battery'] });
    const [task] = (await job(a, id)).tasks;
    const patch = (body: object) =>
      a.browser.patch(url(a, `/job-cards/${id}/tasks/${task!.id}`)).send(body);
    expect((await patch({ status: 'completed' })).body.error.code).toBe('WRONG_STAGE');
    await walk(a, id, 'inspection', 'in_progress');
    await patch({ status: 'skipped' }).expect(400);
    await patch({ status: 'skipped', skipReason: 'Battery is new' }).expect(200);
    await walk(a, id, 'quality_check');
  });
});

describe('concurrent changes', () => {
  it('refuses a save made from an out-of-date copy', async () => {
    const id = await newJob({ mechanicId: imran.userId });
    const seen = await job(a, id);
    await ok(imran, id, '', { findings: 'Brake shoe worn' }, 'patch');
    const stale = await manager.browser
      .patch(url(a, `/job-cards/${id}`))
      .send({ version: seen.version, priority: 'urgent' })
      .expect(409);
    expect(stale.body.error.code).toBe('STALE_JOB');
    expect(await job(a, id)).toMatchObject({ findings: 'Brake shoe worn', priority: 'normal' });
  });

  it('lets only one of two different moves win', async () => {
    const id = await newJob();
    await walk(a, id, 'inspection');
    const { version } = await job(a, id);
    const results = await Promise.all(
      ['in_progress', 'awaiting_approval'].map((to) =>
        a.browser.post(url(a, `/job-cards/${id}/transition`)).send({ version, to }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const card = await job(a, id);
    expect(card.events.filter((e) => e.type === 'status')).toHaveLength(2);
  });

  it('keeps odometer readings in order when booking and entering at once', async () => {
    const vehicleId = await vehicle();
    const [booked, entered] = await Promise.all([
      a.browser.post(url(a, '/job-cards')).send(jobBody(vehicleId, { odometerKm: 100 })),
      a.browser.post(url(a, `/vehicles/${vehicleId}/odometer`)).send({ readingKm: 200 }),
    ]);
    expect(entered.status).toBe(201);
    expect([201, 409]).toContain(booked.status);
  });

  it('does not deadlock editing a plate and owner while that plate is registered', async () => {
    for (let round = 0; round < 6; round++) {
      const moving = await vehicle();
      const target = await vehicle();
      const owner = (await data<{ customerId: string }>(a, `/vehicles/${target}`)).customerId;
      const plate = `KA05DL${1000 + round}`;
      const results = await Promise.all([
        a.browser
          .patch(url(a, `/vehicles/${moving}`))
          .send({ customerId: owner, registrationNumber: plate }),
        a.browser.post(url(a, '/vehicles')).send({
          requestId: randomUUID(),
          registrationNumber: plate,
          manufacturer: 'TVS',
          model: 'Jupiter',
          vehicleType: 'scooter',
          customerId: owner,
        }),
      ]);
      // One wins and the other is told the plate is taken; neither fails inside the database.
      expect(results.filter((r) => r.status === 409)).toHaveLength(1);
      expect(results.filter((r) => r.status >= 500)).toHaveLength(0);
    }
  });
});

describe('mechanics', () => {
  it('see only their own work, without customer details, until reassigned', async () => {
    const id = await newJob({ mechanicId: imran.userId, approvalRequired: true });
    const mine = await job(imran, id);
    expect(mine).toMatchObject({
      customerName: null,
      customerPhone: null,
      customerId: null,
      vehicleId: null,
    });
    expect(JSON.stringify(mine)).not.toContain('Arjun');
    await other.browser.get(url(a, `/job-cards/${id}`)).expect(404);
    const listed = await data<{ items: JobSummary[] }>(other, '/job-cards?status=all');
    expect(listed.items).toEqual([]);
    const search = await data<{ jobs: unknown[] }>(imran, '/search?q=Arjun');
    expect(search.jobs).toEqual([]);

    for (const [path, body] of [
      ['/assign', { mechanicId: imran.userId }],
      ['/approval', { method: 'phone', note: 'yes please' }],
    ] as const) {
      expect((await send(imran, id, path, body)).status, path).toBe(403);
    }
    expect((await send(imran, id, '', { priority: 'urgent' }, 'patch')).status).toBe(403);
    expect((await move(imran, id, 'cancelled', 'no')).status).toBe(403);
    await imran.browser.get(url(a, '/job-cards/mechanics')).expect(403);
    await imran.browser.post(url(a, '/job-cards')).send(jobBody(randomUUID())).expect(403);
    await walk(imran, id, 'inspection');
    await ok(imran, id, '/notes', { text: 'Battery weak' });
    await ok(imran, id, '/tasks', { title: 'Check battery' });

    await ok(a, id, '/assign', { mechanicId: other.userId, reason: 'Shift change' });
    await imran.browser.get(url(a, `/job-cards/${id}`)).expect(404);
    await imran.browser
      .post(url(a, `/job-cards/${id}/notes`))
      .send({ text: 'Still here?' })
      .expect(404);
    const history = (await job(a, id)).events.find((e) => e.note === 'Shift change');
    expect(history).toMatchObject({ from: 'A mechanic', to: 'A mechanic' });
  });

  it('lose all access when removed, and their open jobs become unassigned', async () => {
    const leaver = await member(a, 'leaver@jobs.example', 'mechanic');
    const id = await newJob({ mechanicId: leaver.userId });
    await a.browser.delete(url(a, `/members/${leaver.memberId}`)).expect(200);
    await leaver.browser.get(url(a, `/job-cards/${id}`)).expect(404);
    const card = await job(a, id);
    expect(card.mechanicId).toBeNull();
    expect(card.events[0]).toMatchObject({
      type: 'assignment',
      from: 'A mechanic',
      note: 'Removed from the garage',
    });
    expect((await send(a, id, '/assign', { mechanicId: leaver.userId })).status).toBe(404);
  });
});

describe('garage isolation and history', () => {
  it('gives another garage nothing, and refuses links across garages', async () => {
    const vehicleId = await vehicle(a, 'Private Person');
    const id = await open(a, vehicleId, { tasks: ['Secret task'] });
    const [task] = (await job(a, id)).tasks;

    await b.browser.get(url(a, `/job-cards/${id}`)).expect(404);
    await b.browser.get(url(b, `/job-cards/${id}`)).expect(404);
    for (const [path, body] of [
      ['/transition', { version: 1, to: 'inspection' }],
      ['/assign', { version: 1, mechanicId: null }],
      ['/tasks', { title: 'Intruder task' }],
      ['/notes', { text: 'Intruder note' }],
    ] as const) {
      await b.browser
        .post(url(b, `/job-cards/${id}${path}`))
        .send(body)
        .expect(404);
    }
    await b.browser
      .patch(url(b, `/job-cards/${id}/tasks/${task!.id}`))
      .send({ status: 'completed' })
      .expect(404);
    // Another garage's vehicle, then another garage's mechanic.
    await b.browser.post(url(b, '/job-cards')).send(jobBody(vehicleId)).expect(404);
    const theirs = await vehicle(b);
    await b.browser
      .post(url(b, '/job-cards'))
      .send(jobBody(theirs, { mechanicId: imran.userId }))
      .expect(404);
    for (const path of ['/job-cards?q=Private', '/job-cards?status=all&q=Private']) {
      expect((await data<{ total: number }>(b, path)).total, path).toBe(0);
    }
    expect((await data<{ jobs: unknown[] }>(b, '/search?q=Private')).jobs).toEqual([]);

    // The database refuses on its own, too.
    const [row] = await t.db.select().from(jobCards).where(eq(jobCards.id, id));
    const copy = { ...row!, id: undefined };
    const violates = { cause: expect.objectContaining({ code: '23503' }) };
    await expect(
      t.db.insert(jobCards).values({ ...copy, garageId: b.garageId, creationKey: randomUUID() }),
    ).rejects.toMatchObject(violates);
    await expect(
      t.db
        .update(jobCards)
        .set({ mechanicId: await userId(b.browser) })
        .where(and(eq(jobCards.id, id))),
    ).rejects.toMatchObject(violates);
  });

  it('keeps the customer of the visit after the vehicle changes owner', async () => {
    const vehicleId = await vehicle(a, 'First Owner');
    const id = await open(a, vehicleId);
    await walk(a, id, 'inspection', 'in_progress', 'quality_check', 'ready', 'delivered');
    const next = await vehicle(a, 'Second Owner');
    const buyer = (await data<{ customerId: string }>(a, `/vehicles/${next}`)).customerId;
    await a.browser
      .patch(url(a, `/vehicles/${vehicleId}`))
      .send({ customerId: buyer })
      .expect(200);
    await t.db.update(vehicles).set({ model: 'Renamed' }).where(eq(vehicles.id, vehicleId));

    const card = await job(a, id);
    expect(card).toMatchObject({ customerName: 'First Owner', model: 'Activa 6G' });
    const list = (query: string) =>
      data<{ items: JobSummary[] }>(a, `/job-cards?status=all&${query}`);
    expect((await list(`customerId=${buyer}`)).items).toEqual([]);
    expect((await list(`customerId=${card.customerId}`)).items).toHaveLength(1);
    expect((await list(`vehicleId=${vehicleId}`)).items).toHaveLength(1);
  });

  it('filters, pages, fills the board and counts', async () => {
    const garage = await createOwner(t, 'counts@jobs.example', 'Counts Garage');
    const first = await newJob({ priority: 'urgent' }, garage);
    const second = await newJob({ expectedDeliveryAt: new Date().toISOString() }, garage);
    await newJob({}, garage);
    await walk(garage, second, 'inspection');

    const page = await data<{ items: JobSummary[]; total: number }>(
      garage,
      '/job-cards?pageSize=2&page=2',
    );
    expect(page).toMatchObject({ total: 3 });
    expect(page.items).toHaveLength(1);
    const count = async (query: string) =>
      (await data<{ total: number }>(garage, `/job-cards?${query}`)).total;
    expect(await count('priority=urgent')).toBe(1);
    expect(await count('status=inspection')).toBe(1);
    expect(await count('overdue=true')).toBe(1);
    expect(await count('overdue=false')).toBe(3);
    expect(await count('mechanic=unassigned')).toBe(3);
    expect(await count('q=JOB-000001')).toBe(1);
    expect(await count('from=2000-01-01&to=2000-01-02')).toBe(0);

    const board = await data<{ columns: { status: string; total: number }[] }>(
      garage,
      '/job-cards/board',
    );
    expect(board.columns.map((c) => c.total)).toEqual([2, 1, 0, 0, 0, 0]);
    expect(await data(garage, '/job-cards/summary')).toMatchObject({
      active: 3,
      receivedToday: 3,
      deliveredToday: 0,
      overdue: 1,
      unassigned: 3,
    });
    expect((await job(garage, first)).priority).toBe('urgent');
  });
});
