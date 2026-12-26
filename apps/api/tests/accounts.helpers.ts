import { createDatabase, runMigrations, type Database } from '@garageos/database';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import { createApp } from '../src/app';
import { createAuth } from '../src/auth/auth';
import { createMailer } from '../src/lib/mailer';
import { ALLOWED_ORIGIN, silentLogger } from './helpers';

export const PASSWORD = 'correct-horse-9';

/** A real app on its own, randomly named database. Development data is never touched. */
export async function createTestAccounts({ rateLimit = 'off' as 'on' | 'off' } = {}) {
  const serverUrl = process.env.DATABASE_URL;
  if (!serverUrl) throw new Error('DATABASE_URL is required for integration tests');
  const name = `garageos_test_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(serverUrl);
  url.pathname = `/${name}`;

  const admin = createDatabase(serverUrl, { maxConnections: 1 });
  await admin.db.execute(sql`create database ${sql.identifier(name)}`);
  const database: Database = createDatabase(url.toString());
  await runMigrations(database);

  const env = {
    NODE_ENV: 'test' as const,
    CORS_ORIGINS: [ALLOWED_ORIGIN],
    BETTER_AUTH_URL: ALLOWED_ORIGIN,
    BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
    AUTH_RATE_LIMIT: rateLimit,
  };
  const mailer = createMailer('preview', silentLogger);
  const auth = createAuth({ db: database.db, env, mailer, logger: silentLogger });
  const app = createApp({
    env,
    logger: silentLogger,
    healthChecks: { database: database.ping, ai: async () => {} },
    accounts: { auth, db: database.db, mailer, previewEmails: true },
  });

  return {
    app,
    db: database.db,
    mailer,
    /** A browser: keeps cookies and sends our website as the origin. */
    browser: () => request.agent(app).set('Origin', ALLOWED_ORIGIN),
    async destroy() {
      await database.close();
      await admin.db.execute(sql`drop database if exists ${sql.identifier(name)}`);
      await admin.close();
    },
  };
}

export type TestAccounts = Awaited<ReturnType<typeof createTestAccounts>>;
export type Browser = ReturnType<TestAccounts['browser']>;

export async function signUp(t: TestAccounts, email: string, name = 'Test Person') {
  const browser = t.browser();
  await browser
    .post('/api/auth/sign-up/email')
    .send({ name, email, password: PASSWORD })
    .expect(200);
  return browser;
}

export const garageFields = (name: string) => ({
  name,
  businessType: 'two_wheeler',
  phone: '+91 90000 12345',
  email: 'desk@example.com',
  address: '12 Hill Road, Kadri',
  city: 'Mangalore',
  state: 'Karnataka',
  pinCode: '575001',
});

export const garageInput = (name: string, requestId: string = randomUUID()) => ({
  requestId,
  ...garageFields(name),
});

export async function createOwner(t: TestAccounts, email: string, garageName: string) {
  const browser = await signUp(t, email, 'Garage Owner');
  const res = await browser.post('/api/v1/garages').send(garageInput(garageName)).expect(201);
  return { browser, garageId: res.body.data.garageId as string };
}

/** The last link emailed to this address. */
export const emailedLink = (t: TestAccounts, to: string) => {
  const mail = t.mailer.preview().find((m) => m.to === to);
  if (!mail) throw new Error(`No email for ${to}`);
  return new URL(mail.link);
};

export async function addMember(
  t: TestAccounts,
  owner: { browser: Browser; garageId: string },
  email: string,
  role: 'manager' | 'mechanic',
) {
  const invited = await owner.browser
    .post(`/api/v1/garages/${owner.garageId}/invitations`)
    .send({ email, role })
    .expect(201);
  const browser = await signUp(t, email, `A ${role}`);
  await browser.post(`/api/v1/invitations/${invited.body.data.id}/accept`).expect(200);
  const team = await owner.browser.get(`/api/v1/garages/${owner.garageId}/team`).expect(200);
  const member = team.body.data.members.find((m: { email: string }) => m.email === email);
  return { browser, memberId: member.id as string };
}
