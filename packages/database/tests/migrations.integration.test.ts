import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, garages, type Database } from '../src';
import { runMigrations } from '../src/run-migrations';

// REAL integration test: needs PostgreSQL running (pnpm db:up).
// It creates its own empty, randomly named database and deletes only that one,
// so the development data is never touched.
const serverUrl = process.env.DATABASE_URL;
if (!serverUrl) throw new Error('DATABASE_URL is required for integration tests');

const testDbName = `garageos_test_${randomUUID().replaceAll('-', '')}`;
const testUrl = new URL(serverUrl);
testUrl.pathname = `/${testDbName}`;

const admin = createDatabase(serverUrl, { maxConnections: 1 });
let database: Database;

beforeAll(async () => {
  await admin.db.execute(sql`create database ${sql.identifier(testDbName)}`);
  database = createDatabase(testUrl.toString());
  await runMigrations(database);
});

afterAll(async () => {
  await database?.close();
  await admin.db.execute(sql`drop database if exists ${sql.identifier(testDbName)}`);
  await admin.close();
});

/** Drizzle wraps PostgreSQL errors; the original one, with its code, is in `cause`. */
const pgError = (code: string) => ({ cause: expect.objectContaining({ code }) });

describe('migrations on a clean database', () => {
  it('can be run a second time without changing anything', async () => {
    const count = () =>
      database.db.execute(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
    const before = (await count()).rows;
    await runMigrations(database);
    expect((await count()).rows).toEqual(before);
  });

  it('enables pgvector and can compare two vectors', async () => {
    const result = await database.db.execute(
      sql`select '[1,2,3]'::vector <-> '[1,2,5]'::vector as distance`,
    );
    expect(result.rows[0]).toEqual({ distance: 2 });
  });
});

describe('garages table', () => {
  it('stores a garage with Indian defaults', async () => {
    const [garage] = await database.db
      .insert(garages)
      .values({ name: 'Sri Balaji Motors', slug: 'sri-balaji-motors' })
      .returning();
    expect(garage).toMatchObject({ timezone: 'Asia/Kolkata', currency: 'INR' });
    expect(garage?.createdAt).toBeInstanceOf(Date);
  });

  it('rejects duplicate slugs', async () => {
    await database.db.insert(garages).values({ name: 'First', slug: 'same-slug' });
    await expect(
      database.db.insert(garages).values({ name: 'Second', slug: 'same-slug' }),
    ).rejects.toMatchObject(pgError('23505'));
  });

  it.each([
    { name: '   ', slug: 'blank-name' },
    { name: 'Bad slug', slug: 'Bad Slug!' },
    { name: 'Bad currency', slug: 'bad-currency', currency: 'inr' },
  ])('rejects invalid values: $slug', async (values) => {
    await expect(database.db.insert(garages).values(values)).rejects.toMatchObject(
      pgError('23514'),
    );
  });

  it('undoes every change when a transaction fails', async () => {
    await expect(
      database.db.transaction(async (tx) => {
        await tx.insert(garages).values({ name: 'Rolled back', slug: 'rolled-back' });
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    const rows = await database.db.select().from(garages).where(eq(garages.slug, 'rolled-back'));
    expect(rows).toEqual([]);
  });
});
