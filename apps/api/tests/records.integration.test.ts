// REAL integration tests: the actual API, sign-in and PostgreSQL, on a temporary database.
import { customers, odometerReadings, vehicles } from '@garageos/database';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addMember,
  createOwner,
  createTestAccounts,
  type Browser,
  type TestAccounts,
} from './accounts.helpers';

let t: TestAccounts;
type Owner = { browser: Browser; garageId: string };
let a: Owner;
let b: Owner;

beforeAll(async () => {
  t = await createTestAccounts();
  a = await createOwner(t, 'a@records.example', 'Garage A');
  b = await createOwner(t, 'b@records.example', 'Garage B');
});
afterAll(() => t.destroy());

const url = (garage: Owner, path: string) => `/api/v1/garages/${garage.garageId}${path}`;
let phoneCounter = 9_000_000_000;
const nextPhone = () => String((phoneCounter += 1));
let plateCounter = 1000;
const nextPlate = () => `KA19AA${(plateCounter += 1)}`;

const person = (fields: object = {}) => ({
  requestId: randomUUID(),
  fullName: 'Rajesh Uchil',
  phone: nextPhone(),
  ...fields,
});
const scooter = (fields: object = {}) => ({
  requestId: randomUUID(),
  registrationNumber: nextPlate(),
  manufacturer: 'Honda',
  model: 'Activa 6G',
  vehicleType: 'scooter',
  ...fields,
});

const newCustomer = async (garage: Owner, fields: object = {}) =>
  (await garage.browser.post(url(garage, '/customers')).send(person(fields)).expect(201)).body.data
    .id as string;
const newVehicle = async (garage: Owner, customerId: string, fields: object = {}) =>
  (
    await garage.browser
      .post(url(garage, '/vehicles'))
      .send(scooter({ customerId, ...fields }))
      .expect(201)
  ).body.data.id as string;
const get = async (garage: Owner, path: string) =>
  (await garage.browser.get(url(garage, path)).expect(200)).body.data;
const count = async (table: typeof customers | typeof vehicles, garage: Owner) =>
  (await t.db.select({ id: table.id }).from(table).where(eq(table.garageId, garage.garageId)))
    .length;

describe('customers', () => {
  it('creates, reads and updates, keeping fields that were not sent', async () => {
    const id = await newCustomer(a, {
      fullName: 'Anita Shetty',
      phone: '+91 98450-11111',
      email: 'ANITA@Example.com',
      city: 'Udupi',
    });
    expect(await get(a, `/customers/${id}`)).toMatchObject({
      fullName: 'Anita Shetty',
      phone: '+91 98450-11111',
      email: 'anita@example.com',
      vehicleCount: 0,
    });
    await a.browser
      .patch(url(a, `/customers/${id}`))
      .send({ city: 'Manipal' })
      .expect(200);
    expect(await get(a, `/customers/${id}`)).toMatchObject({
      city: 'Manipal',
      email: 'anita@example.com',
    });
  });

  it('finds one person by name, email or a phone number typed any way', async () => {
    await newCustomer(a, { fullName: 'Search Target', phone: '9845022222', email: 'st@x.example' });
    for (const q of ['search tar', 'st@x', '98450 22222', '+91 9845022222', '45022']) {
      const list = await get(a, `/customers?q=${encodeURIComponent(q)}`);
      expect(
        list.items.map((c: { fullName: string }) => c.fullName),
        q,
      ).toEqual(['Search Target']);
    }
    expect((await get(a, '/customers?q=%25')).total).toBe(0);
    expect((await get(a, '/customers?q=nobody-here')).items).toEqual([]);
  });

  it('asks before adding a shared phone number, and allows it when confirmed', async () => {
    const id = await newCustomer(a, { fullName: 'First Sharer', phone: '9845033333' });
    const refused = await a.browser
      .post(url(a, '/customers'))
      .send(person({ fullName: 'Second', phone: '+91 98450 33333' }))
      .expect(409);
    expect(refused.body.error.code).toBe('DUPLICATE_PHONE');
    expect(refused.body.error.details.customers).toEqual([{ id, fullName: 'First Sharer' }]);
    expect(await get(a, '/customers/duplicates?phone=098450-33333')).toHaveLength(1);
    await newCustomer(a, { fullName: 'Second', phone: '9845033333', allowSharedPhone: true });
  });

  it('creates one record when the same request arrives twice at once', async () => {
    const body = person();
    const before = await count(customers, a);
    const [x, y] = await Promise.all([
      a.browser.post(url(a, '/customers')).send(body),
      a.browser.post(url(a, '/customers')).send(body),
    ]);
    expect([x.status, y.status].sort()).toEqual([200, 201]);
    expect(x.body.data.id).toBe(y.body.data.id);
    expect(await count(customers, a)).toBe(before + 1);
  });

  it('rejects bad input', async () => {
    for (const fields of [{ phone: '12ab' }, { email: 'no' }, { fullName: ' ' }]) {
      const res = await a.browser.post(url(a, '/customers')).send(person(fields)).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('sorts and pages on the server', async () => {
    const c = await createOwner(t, 'c@records.example', 'Garage C');
    for (const fullName of ['Charlie', 'alice', 'Bob']) await newCustomer(c, { fullName });
    const first = await get(c, '/customers?sort=name&direction=asc&pageSize=2');
    const second = await get(c, '/customers?sort=name&direction=asc&pageSize=2&page=2');
    expect([...first.items, ...second.items].map((x) => x.fullName)).toEqual([
      'alice',
      'Bob',
      'Charlie',
    ]);
    expect(first.total).toBe(3);
    await c.browser.get(url(c, '/customers?pageSize=1000')).expect(400);
  });

  it('is not archived while it has active vehicles', async () => {
    const id = await newCustomer(a);
    const vehicleId = await newVehicle(a, id);
    const refused = await a.browser.post(url(a, `/customers/${id}/archive`)).expect(409);
    expect(refused.body.error.code).toBe('HAS_ACTIVE_VEHICLES');

    await a.browser.post(url(a, `/vehicles/${vehicleId}/archive`)).expect(200);
    await a.browser.post(url(a, `/customers/${id}/archive`)).expect(200);
    await a.browser
      .patch(url(a, `/customers/${id}`))
      .send({ city: 'X' })
      .expect(409);
    // A vehicle cannot come back, or be added, while its owner is archived.
    await a.browser.post(url(a, `/vehicles/${vehicleId}/restore`)).expect(409);
    await a.browser
      .post(url(a, '/vehicles'))
      .send(scooter({ customerId: id }))
      .expect(409);
    const archived = await get(a, '/customers?status=archived');
    expect(archived.items.map((x: { id: string }) => x.id)).toContain(id);

    await a.browser.post(url(a, `/customers/${id}/restore`)).expect(200);
    await a.browser.post(url(a, `/vehicles/${vehicleId}/restore`)).expect(200);
    expect(await get(a, `/customers/${id}`)).toMatchObject({ vehicleCount: 1, archivedAt: null });
  });
});

describe('vehicles', () => {
  it('gives one customer several vehicles and finds a plate however it is typed', async () => {
    const id = await newCustomer(a, { fullName: 'Two Vehicles' });
    const first = await newVehicle(a, id, { registrationNumber: 'ka-19 ab 1234' });
    await newVehicle(a, id, { model: 'Dio' });
    expect(await get(a, `/customers/${id}/vehicles`)).toHaveLength(2);
    for (const q of ['KA19AB1234', 'KA 19 AB 1234', 'KA-19-AB-1234', 'ka19ab1234']) {
      const list = await get(a, `/vehicles?q=${encodeURIComponent(q)}`);
      expect(
        list.items.map((v: { id: string }) => v.id),
        q,
      ).toEqual([first]);
    }
  });

  it('accepts unusual but real registrations', async () => {
    const id = await newCustomer(a);
    for (const registrationNumber of ['22 BH 1234 AA', 'MEA 4567', 'KA19 E 99']) {
      await newVehicle(a, id, { registrationNumber });
    }
    await a.browser
      .post(url(a, '/vehicles'))
      .send(scooter({ customerId: id, registrationNumber: 'ABCD' }))
      .expect(400);
  });

  it('refuses a registration twice, even archived, and even at the same moment', async () => {
    const id = await newCustomer(a);
    const first = await newVehicle(a, id, { registrationNumber: 'KA20ZZ0001' });
    await a.browser.post(url(a, `/vehicles/${first}/archive`)).expect(200);
    const refused = await a.browser
      .post(url(a, '/vehicles'))
      .send(scooter({ customerId: id, registrationNumber: 'KA 20 ZZ 0001' }))
      .expect(409);
    expect(refused.body.error.details).toEqual({ vehicleId: first, archived: true });

    const results = await Promise.all(
      [1, 2].map(() =>
        a.browser
          .post(url(a, '/vehicles'))
          .send(scooter({ customerId: id, registrationNumber: 'KA20ZZ0002' })),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('creates a new customer, vehicle and first reading together, once', async () => {
    const body = scooter({
      customer: { fullName: 'Walk In', phone: nextPhone() },
      odometerKm: 24500,
    });
    const before = [await count(customers, a), await count(vehicles, a)];
    const first = await a.browser.post(url(a, '/vehicles')).send(body).expect(201);
    await a.browser.post(url(a, '/vehicles')).send(body).expect(200);
    expect([await count(customers, a), await count(vehicles, a)]).toEqual([
      before[0]! + 1,
      before[1]! + 1,
    ]);
    const vehicle = await get(a, `/vehicles/${first.body.data.id}`);
    expect(vehicle).toMatchObject({ customerName: 'Walk In', latestOdometerKm: 24500 });
  });

  it('keeps no customer when the vehicle is refused', async () => {
    const id = await newCustomer(a);
    await newVehicle(a, id, { registrationNumber: 'KA20RR0001' });
    const before = await count(customers, a);
    await a.browser
      .post(url(a, '/vehicles'))
      .send(
        scooter({
          registrationNumber: 'KA20RR0001',
          customer: { fullName: 'Never Saved', phone: nextPhone() },
        }),
      )
      .expect(409);
    // And when the database itself refuses part-way through, after the customer was inserted.
    await a.browser
      .post(url(a, '/vehicles'))
      .send(scooter({ customer: { fullName: 'Never Saved', phone: '9845033333' } }))
      .expect(409);
    expect(await count(customers, a)).toBe(before);
  });

  it('updates details, moves ownership and filters', async () => {
    const [one, two] = [await newCustomer(a), await newCustomer(a, { fullName: 'New Owner' })];
    const id = await newVehicle(a, one, { manufacturer: 'Maruti', vehicleType: 'car' });
    await a.browser
      .patch(url(a, `/vehicles/${id}`))
      .send({ colour: 'Grey', customerId: two, fuelType: 'cng' })
      .expect(200);
    expect(await get(a, `/vehicles/${id}`)).toMatchObject({
      colour: 'Grey',
      customerName: 'New Owner',
      model: 'Activa 6G',
    });
    const filtered = await get(a, '/vehicles?manufacturer=maruti&vehicleType=car&fuelType=cng');
    expect(filtered.items.map((v: { id: string }) => v.id)).toEqual([id]);
    expect(filtered.manufacturers).toEqual(['Honda', 'Maruti']);
  });
});

describe('odometer', () => {
  const daysAgo = (n: number) =>
    new Date(Date.now() + 5.5 * 3600_000 - n * 86_400_000).toISOString().slice(0, 10);
  const add = (vehicleId: string, readingKm: number, readOn?: string) =>
    a.browser.post(url(a, `/vehicles/${vehicleId}/odometer`)).send({ readingKm, readOn });

  it('only accepts readings that fit between earlier and later ones', async () => {
    const id = await newVehicle(a, await newCustomer(a), { odometerKm: 20000 });
    await add(id, 19999).expect(409);
    await add(id, -1).expect(400);
    await add(id, 12.5).expect(400);
    await add(id, 25000, daysAgo(-2)).expect(400);
    await add(id, 15000, daysAgo(30)).expect(201);
    await add(id, 14000, daysAgo(10)).expect(409);
    await add(id, 21000, daysAgo(10)).expect(409);
    await add(id, 17000, daysAgo(10)).expect(201);
    await add(id, 24500).expect(201);
    await add(id, 24500).expect(200); // the same reading again is kept once
    expect((await get(a, `/vehicles/${id}`)).latestOdometerKm).toBe(24500);
    const readings = await get(a, `/vehicles/${id}/odometer`);
    expect(readings.map((r: { readingKm: number }) => r.readingKm)).toEqual([
      24500, 20000, 17000, 15000,
    ]);
  });

  it('corrects a mistake by voiding it, which keeps it on record', async () => {
    const id = await newVehicle(a, await newCustomer(a), { odometerKm: 1000 });
    const wrong = (await add(id, 90000).expect(201)).body.data.id;
    await add(id, 2000).expect(409);
    await a.browser
      .post(url(a, `/vehicles/${id}/odometer/${wrong}/void`))
      .send({})
      .expect(400);
    await a.browser
      .post(url(a, `/vehicles/${id}/odometer/${wrong}/void`))
      .send({ reason: 'Typed an extra zero' })
      .expect(200);
    await add(id, 2000).expect(201);
    expect((await get(a, `/vehicles/${id}`)).latestOdometerKm).toBe(2000);
    expect(await get(a, `/vehicles/${id}/odometer`)).toHaveLength(3);
  });

  it('checks two readings saved at the same moment one after the other', async () => {
    const id = await newVehicle(a, await newCustomer(a), { odometerKm: 100 });
    const results = await Promise.all([add(id, 900), add(id, 500)]);
    const stored = await t.db
      .select({ km: odometerReadings.readingKm })
      .from(odometerReadings)
      .where(eq(odometerReadings.vehicleId, id))
      .orderBy(odometerReadings.recordedAt);
    // Either 500 then 900 are both kept, or 900 wins and 500 is refused. Never a decrease.
    const values = stored.map((r) => r.km);
    expect(values).toEqual([...values].sort((x, y) => x - y));
    expect(results.some((r) => r.status === 201)).toBe(true);
  });
});

describe('garage isolation', () => {
  it('gives garage B nothing of garage A, by any route', async () => {
    const customerId = await newCustomer(a, { fullName: 'Secret Person', phone: '9845044444' });
    const vehicleId = await newVehicle(a, customerId, {
      registrationNumber: 'KA19SS0001',
      odometerKm: 10,
    });
    const [reading] = await get(a, `/vehicles/${vehicleId}/odometer`);

    // Garage A's address: B is not a member.
    for (const path of ['/customers', `/vehicles/${vehicleId}`, '/search?q=secret']) {
      await b.browser.get(url(a, path)).expect(404);
    }
    // B's own address with A's IDs.
    for (const path of [
      `/customers/${customerId}`,
      `/customers/${customerId}/vehicles`,
      `/vehicles/${vehicleId}`,
      `/vehicles/${vehicleId}/odometer`,
    ]) {
      await b.browser.get(url(b, path)).expect(404);
    }
    await b.browser
      .patch(url(b, `/customers/${customerId}`))
      .send({ city: 'X' })
      .expect(404);
    await b.browser
      .patch(url(b, `/vehicles/${vehicleId}`))
      .send({ colour: 'X' })
      .expect(404);
    await b.browser.post(url(b, `/customers/${customerId}/archive`)).expect(404);
    await b.browser.post(url(b, `/vehicles/${vehicleId}/archive`)).expect(404);
    await b.browser
      .post(url(b, `/vehicles/${vehicleId}/odometer`))
      .send({ readingKm: 99 })
      .expect(404);
    await b.browser
      .post(url(b, `/vehicles/${vehicleId}/odometer/${reading.id}/void`))
      .send({ reason: 'not mine' })
      .expect(404);
    await b.browser.post(url(b, '/vehicles')).send(scooter({ customerId })).expect(404);

    for (const path of ['/search?q=secret', '/search?q=KA19SS', '/search?q=9845044444']) {
      expect(await get(b, path), path).toEqual({ jobs: [], customers: [], vehicles: [] });
    }
    expect(await get(b, '/customers/duplicates?phone=9845044444')).toEqual([]);
    expect(await get(b, '/records-summary')).toMatchObject({ customers: 0, vehicles: 0 });

    // The same vehicle may be known to both garages, separately.
    await newVehicle(b, await newCustomer(b, { phone: '9845044444' }), {
      registrationNumber: 'KA19SS0001',
    });
    expect((await get(b, '/records-summary')).customers).toBe(1);
  });

  it('is enforced by the database even if the code were wrong', async () => {
    const theirs = await newCustomer(a);
    const violates = (code: string) => ({ cause: expect.objectContaining({ code }) });
    await expect(
      t.db.insert(vehicles).values({
        garageId: b.garageId,
        customerId: theirs,
        registrationNumber: 'KA01AA0001',
        normalizedRegistration: 'KA01AA0001',
        manufacturer: 'Honda',
        model: 'Dio',
        vehicleType: 'scooter',
        fuelType: 'petrol',
        creationKey: randomUUID(),
      }),
    ).rejects.toMatchObject(violates('23503'));
    const mine = await newVehicle(a, theirs);
    await expect(
      t.db.insert(odometerReadings).values({
        garageId: b.garageId,
        vehicleId: mine,
        readingKm: 1,
        recordedAt: new Date(),
        source: 'manual',
      }),
    ).rejects.toMatchObject(violates('23503'));
    await expect(
      t.db.insert(odometerReadings).values({
        garageId: a.garageId,
        vehicleId: mine,
        readingKm: -1,
        recordedAt: new Date(),
        source: 'manual',
      }),
    ).rejects.toMatchObject(violates('23514'));
  });
});

describe('roles', () => {
  it('lets a manager work with records, never a mechanic, and nobody once removed', async () => {
    const owner = await createOwner(t, 'roles@records.example', 'Roles Garage');
    const manager = await addMember(t, owner, 'm@records.example', 'manager');
    const mechanic = await addMember(t, owner, 'w@records.example', 'mechanic');
    const customerId = await newCustomer({ ...owner, browser: manager.browser });
    const vehicleId = await newVehicle({ ...owner, browser: manager.browser }, customerId);
    await manager.browser.post(url(owner, `/vehicles/${vehicleId}/archive`)).expect(200);

    for (const path of [
      '/customers',
      `/customers/${customerId}`,
      '/vehicles',
      `/vehicles/${vehicleId}`,
      `/vehicles/${vehicleId}/odometer`,
      '/records-summary',
      '/customers/duplicates?phone=9000000001',
    ]) {
      await mechanic.browser.get(url(owner, path)).expect(403);
    }
    // A mechanic may search, but only finds job cards assigned to them.
    expect(await get({ ...owner, browser: mechanic.browser }, '/search?q=ka')).toEqual({
      jobs: [],
      customers: [],
      vehicles: [],
    });
    await mechanic.browser.post(url(owner, '/customers')).send(person()).expect(403);
    await mechanic.browser.post(url(owner, '/vehicles')).send(scooter({ customerId })).expect(403);
    await mechanic.browser.post(url(owner, `/customers/${customerId}/archive`)).expect(403);

    await owner.browser.delete(url(owner, `/members/${manager.memberId}`)).expect(200);
    await manager.browser.get(url(owner, '/customers')).expect(404);
  });

  it('keeps names and phone numbers out of the activity record', async () => {
    const res = await a.browser.get(url(a, '/activity')).expect(200);
    expect(res.text).not.toMatch(/Secret Person|9845044444/);
  });
});
