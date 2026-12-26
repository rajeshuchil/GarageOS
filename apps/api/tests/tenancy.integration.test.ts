import {
  activityLogs,
  garageInvitations,
  garageMembers,
  garages,
  garageProfiles,
} from '@garageos/database';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  createOwner,
  createTestAccounts,
  garageFields,
  garageInput,
  signUp,
  type Browser,
  type TestAccounts,
} from './accounts.helpers';

// REAL integration test: needs PostgreSQL running (pnpm db:up).
let t: TestAccounts;
let a: { browser: Browser; garageId: string };
let b: { browser: Browser; garageId: string };

beforeAll(async () => {
  t = await createTestAccounts();
  a = await createOwner(t, 'owner-a@example.com', 'Coastal Motors');
  b = await createOwner(t, 'owner-b@example.com', 'Udupi Auto Works');
});
afterAll(() => t?.destroy());

const url = (garageId: string, rest = '') => `/api/v1/garages/${garageId}${rest}`;
const invite = (who: { browser: Browser; garageId: string }, email: string, role: string) =>
  who.browser.post(url(who.garageId, '/invitations')).send({ email, role });
const accept = (browser: Browser, id: string) => browser.post(`/api/v1/invitations/${id}/accept`);
const countGarages = async () => (await t.db.select().from(garages)).length;

describe('creating a garage', () => {
  it('makes the creator its owner and stores the profile', async () => {
    const me = await a.browser.get('/api/v1/me').expect(200);
    expect(me.body.data.activeGarageId).toBe(a.garageId);
    expect(me.body.data.memberships).toEqual([
      expect.objectContaining({ garageId: a.garageId, role: 'owner', city: 'Mangalore' }),
    ]);
    const garage = await a.browser.get(url(a.garageId)).expect(200);
    expect(garage.body.data).toMatchObject({
      name: 'Coastal Motors',
      phone: '9000012345',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
  });

  it('leaves a new account without a garage until onboarding is finished', async () => {
    const browser = await signUp(t, 'halfway@example.com');
    const me = await browser.get('/api/v1/me').expect(200);
    expect(me.body.data).toMatchObject({ memberships: [], activeGarageId: null });
  });

  it('creates one garage when the same request is sent twice, even at once', async () => {
    const browser = await signUp(t, 'retry@example.com');
    const body = garageInput('Retry Garage');
    const before = await countGarages();
    const send = () => browser.post('/api/v1/garages').send(body);
    const [first, second] = await Promise.all([send(), send()]);
    const third = await send();
    expect([first.status, second.status].sort()).toEqual([200, 201]);
    expect(third.body.data.garageId).toBe(first.body.data.garageId);
    expect(second.body.data.garageId).toBe(first.body.data.garageId);
    expect(await countGarages()).toBe(before + 1);
  });

  it('does not hand a garage to someone else who reuses its request ID', async () => {
    const requestId = randomUUID();
    const mine = await signUp(t, 'mine@example.com');
    await mine.post('/api/v1/garages').send(garageInput('Mine', requestId)).expect(201);
    const theirs = await signUp(t, 'theirs@example.com');
    await theirs.post('/api/v1/garages').send(garageInput('Theirs', requestId)).expect(409);
  });

  it('rejects invalid details and creates nothing', async () => {
    const browser = await signUp(t, 'invalid@example.com');
    const before = await countGarages();
    const res = await browser
      .post('/api/v1/garages')
      .send({ ...garageInput('Bad'), phone: '12345', pinCode: '00' })
      .expect(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toEqual([
      'phone',
      'pinCode',
    ]);
    expect(await countGarages()).toBe(before);
  });

  it('saves profile changes and records which fields changed', async () => {
    const input = garageFields('Coastal Motors');
    const res = await a.browser
      .patch(url(a.garageId))
      .send({ ...input, city: 'Surathkal' })
      .expect(200);
    expect(res.body.data.city).toBe('Surathkal');
    const [log] = await t.db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.type, 'garage.updated'));
    expect(log!.metadata).toEqual({ fields: 'city' });
  });
});

describe('one garage cannot reach another', () => {
  it('lets each owner read only their own garage', async () => {
    await a.browser.get(url(a.garageId)).expect(200);
    await b.browser.get(url(b.garageId)).expect(200);
    for (const path of ['', '/team', '/activity']) {
      const res = await a.browser.get(url(b.garageId, path)).expect(404);
      expect(JSON.stringify(res.body)).not.toContain('Udupi');
    }
  });

  it('rejects changes and made-up garage IDs', async () => {
    const input = garageFields('Taken Over');
    await a.browser.patch(url(b.garageId)).send(input).expect(404);
    await invite({ browser: a.browser, garageId: b.garageId }, 'x@example.com', 'manager').expect(
      404,
    );
    await a.browser.get(url(randomUUID())).expect(404);
    await a.browser.get(url('not-a-uuid')).expect(404);
    await a.browser.put('/api/v1/me/active-garage').send({ garageId: b.garageId }).expect(404);
    await request(t.app).get(url(a.garageId)).expect(401);
  });

  it('cannot touch another garage’s members or invitations through its own address', async () => {
    const theirs = await invite(b, 'pending-b@example.com', 'mechanic').expect(201);
    const [member] = await t.db
      .select()
      .from(garageMembers)
      .where(eq(garageMembers.garageId, b.garageId));
    await a.browser.delete(url(a.garageId, `/members/${member!.id}`)).expect(404);
    await a.browser
      .patch(url(a.garageId, `/members/${member!.id}`))
      .send({ role: 'mechanic' })
      .expect(404);
    await a.browser.delete(url(a.garageId, `/invitations/${theirs.body.data.id}`)).expect(404);
  });

  it('switches between two garages the person belongs to', async () => {
    const owner = await createOwner(t, 'two@example.com', 'First Garage');
    const second = await owner.browser.post('/api/v1/garages').send(garageInput('Second Garage'));
    const secondId = second.body.data.garageId;
    const active = async () => (await owner.browser.get('/api/v1/me')).body.data.activeGarageId;
    expect(await active()).toBe(secondId);
    await owner.browser.put('/api/v1/me/active-garage').send({ garageId: owner.garageId });
    expect(await active()).toBe(owner.garageId);
  });
});

describe('roles', () => {
  it('limits managers and mechanics, and takes access away on removal', async () => {
    const owner = await createOwner(t, 'roles@example.com', 'Roles Garage');
    const manager = await addMember(t, owner, 'manager@example.com', 'manager');
    const mechanic = await addMember(t, owner, 'mechanic@example.com', 'mechanic');
    const input = garageFields('Changed');

    await manager.browser.get(url(owner.garageId, '/team')).expect(200);
    await mechanic.browser.get(url(owner.garageId, '/team')).expect(403);
    await mechanic.browser.get(url(owner.garageId)).expect(200);

    for (const person of [manager, mechanic]) {
      await person.browser.patch(url(owner.garageId)).send(input).expect(403);
      await person.browser.get(url(owner.garageId, '/activity')).expect(403);
      await invite(
        { browser: person.browser, garageId: owner.garageId },
        'friend@example.com',
        'manager',
      ).expect(403);
      // Nobody can promote themselves.
      await person.browser
        .patch(url(owner.garageId, `/members/${person.memberId}`))
        .send({ role: 'owner' })
        .expect(403);
    }

    // A role change applies to the very next request.
    await owner.browser
      .patch(url(owner.garageId, `/members/${manager.memberId}`))
      .send({ role: 'mechanic' })
      .expect(200);
    await manager.browser.get(url(owner.garageId, '/team')).expect(403);

    await owner.browser.delete(url(owner.garageId, `/members/${mechanic.memberId}`)).expect(200);
    await mechanic.browser.get(url(owner.garageId)).expect(404);
    const me = await mechanic.browser.get('/api/v1/me').expect(200);
    expect(me.body.data.activeGarageId).toBeNull();
  });

  it('always keeps one owner, even if two act at the same moment', async () => {
    const owner = await createOwner(t, 'last@example.com', 'Last Owner Garage');
    const team = await owner.browser.get(url(owner.garageId, '/team'));
    const ownId = team.body.data.members[0].id;
    for (const attempt of [
      owner.browser.delete(url(owner.garageId, `/members/${ownId}`)),
      owner.browser.patch(url(owner.garageId, `/members/${ownId}`)).send({ role: 'manager' }),
    ]) {
      const res = await attempt.expect(409);
      expect(res.body.error.code).toBe('LAST_OWNER');
    }

    const other = await addMember(t, owner, 'co-owner@example.com', 'manager');
    await owner.browser
      .patch(url(owner.garageId, `/members/${other.memberId}`))
      .send({ role: 'owner' })
      .expect(200);
    const demote = (browser: Browser, id: string) =>
      browser.patch(url(owner.garageId, `/members/${id}`)).send({ role: 'manager' });
    await Promise.all([demote(owner.browser, other.memberId), demote(other.browser, ownId)]);
    const owners = await t.db
      .select()
      .from(garageMembers)
      .where(and(eq(garageMembers.garageId, owner.garageId), eq(garageMembers.role, 'owner')));
    expect(owners).toHaveLength(1);
  });
});

describe('invitations', () => {
  it('gives the invitation link’s ID only to the owner, never to a manager', async () => {
    const owner = await createOwner(t, 'secretive@example.com', 'Secretive Garage');
    const manager = await addMember(t, owner, 'nosy@example.com', 'manager');
    const sent = await invite(owner, 'pending@example.com', 'mechanic').expect(201);

    const forOwner = await owner.browser.get(url(owner.garageId, '/team')).expect(200);
    expect(forOwner.body.data.invitations[0].id).toBe(sent.body.data.id);
    const forManager = await manager.browser.get(url(owner.garageId, '/team')).expect(200);
    expect(forManager.body.data.invitations).toHaveLength(1);
    expect(forManager.text).not.toContain(sent.body.data.id);
  });

  it('shows the invitation to its holder and gives the chosen role once', async () => {
    const sent = await invite(a, 'joiner@example.com', 'mechanic').expect(201);
    const id = sent.body.data.id;
    const view = await request(t.app).get(`/api/v1/invitations/${id}`).expect(200);
    expect(view.body.data).toMatchObject({ garageName: 'Coastal Motors', state: 'pending' });

    const joiner = await signUp(t, 'joiner@example.com');
    await accept(joiner, id).expect(200);
    const me = await joiner.get('/api/v1/me').expect(200);
    expect(me.body.data.memberships).toEqual([
      expect.objectContaining({ garageId: a.garageId, role: 'mechanic' }),
    ]);
    await accept(joiner, id).expect(409);
    // Already a member, so they cannot be invited again.
    await invite(a, 'joiner@example.com', 'manager').expect(400);
  });

  it('refuses the wrong account and a signed-out visitor', async () => {
    const sent = await invite(a, 'intended@example.com', 'manager').expect(201);
    const stranger = await signUp(t, 'stranger-x@example.com');
    const res = await accept(stranger, sent.body.data.id).expect(403);
    expect(res.body.error.code).toBe('WRONG_ACCOUNT');
    await accept(t.browser(), sent.body.data.id).expect(401);
  });

  it('refuses a cancelled or expired invitation', async () => {
    const cancelled = await invite(a, 'cancelled@example.com', 'mechanic').expect(201);
    await a.browser.delete(url(a.garageId, `/invitations/${cancelled.body.data.id}`)).expect(200);
    await accept(await signUp(t, 'cancelled@example.com'), cancelled.body.data.id).expect(409);

    const expired = await invite(a, 'slow@example.com', 'mechanic').expect(201);
    await t.db
      .update(garageInvitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(garageInvitations.id, expired.body.data.id));
    await accept(await signUp(t, 'slow@example.com'), expired.body.data.id).expect(409);
    // An expired invitation can be replaced.
    await invite(a, 'slow@example.com', 'mechanic').expect(201);
  });

  it('refuses duplicates and the owner role', async () => {
    await invite(a, 'dup@example.com', 'mechanic').expect(201);
    await invite(a, 'dup@example.com', 'mechanic').expect(400);
    await invite(a, 'boss@example.com', 'owner').expect(400);
  });

  it('records events without any link or password in them', async () => {
    const logs = await t.db.select().from(activityLogs);
    expect(new Set(logs.map((l) => l.type))).toContain('invitation.accepted');
    const text = JSON.stringify(logs.map((l) => l.metadata));
    expect(text).not.toMatch(/http|password|token/i);
    expect(await t.db.select().from(garageProfiles)).not.toHaveLength(0);
  });
});
