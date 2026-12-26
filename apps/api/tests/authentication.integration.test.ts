import { accounts, sessions, users, verifications } from '@garageos/database';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { safePath } from '../src/middleware/request-logger';
import {
  createTestAccounts,
  emailedLink,
  garageInput,
  PASSWORD,
  signUp,
  type TestAccounts,
} from './accounts.helpers';
import { ALLOWED_ORIGIN } from './helpers';

// REAL integration test: needs PostgreSQL running (pnpm db:up).
let t: TestAccounts;
beforeAll(async () => {
  t = await createTestAccounts();
});
afterAll(() => t?.destroy());

const register = (body: object) => t.browser().post('/api/auth/sign-up/email').send(body);
const signIn = (browser: ReturnType<TestAccounts['browser']>, email: string, password: string) =>
  browser.post('/api/auth/sign-in/email').send({ email, password });

describe('registration', () => {
  it('stores a password hash, never the password, and sets an HTTP-only cookie', async () => {
    const res = await register({ name: 'Asha', email: 'Asha@Example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('garageos.session_token=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');

    const [user] = await t.db.select().from(users).where(eq(users.email, 'asha@example.com'));
    const [account] = await t.db.select().from(accounts).where(eq(accounts.userId, user!.id));
    expect(account!.password).toBeTruthy();
    expect(account!.password).not.toContain(PASSWORD);
    expect(emailedLink(t, 'asha@example.com').pathname).toBe('/api/auth/verify-email');
  });

  it('confirms an email address from the emailed link', async () => {
    await signUp(t, 'verify@example.com');
    const link = emailedLink(t, 'verify@example.com');
    await t.browser().get(link.pathname + link.search);
    const [user] = await t.db.select().from(users).where(eq(users.email, 'verify@example.com'));
    expect(user!.emailVerified).toBe(true);
  });

  it('refuses a second account for the same email', async () => {
    await signUp(t, 'twice@example.com');
    const res = await register({ name: 'Again', email: 'TWICE@example.com', password: PASSWORD });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it.each([
    ['an invalid email', { name: 'Ok Name', email: 'not-an-email', password: PASSWORD }],
    ['a short password', { name: 'Ok Name', email: 'short@example.com', password: 'abc' }],
    ['a blank name', { name: ' ', email: 'blank@example.com', password: PASSWORD }],
  ])('rejects %s', async (_label, body) => {
    expect((await register(body)).status).toBe(400);
  });
});

describe('sign in and sign out', () => {
  it('keeps the session across requests and ends it on the server at sign-out', async () => {
    await signUp(t, 'session@example.com');
    const browser = t.browser();
    const res = await signIn(browser, 'session@example.com', PASSWORD).expect(200);
    const cookie = String(res.headers['set-cookie']).split(';')[0]!;
    await browser.get('/api/v1/me').expect(200);

    await browser.post('/api/auth/sign-out').send({}).expect(200);
    await browser.get('/api/v1/me').expect(401);
    // Even a copy of the old cookie is useless, because the server deleted the session.
    await request(t.app).get('/api/v1/me').set('Cookie', cookie).expect(401);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await signUp(t, 'wrong@example.com');
    const a = await signIn(t.browser(), 'wrong@example.com', 'not-the-password').expect(401);
    const b = await signIn(t.browser(), 'nobody@example.com', 'not-the-password').expect(401);
    expect(a.body.code).toBe(b.body.code);
  });

  it('rejects an expired session', async () => {
    const browser = await signUp(t, 'expired@example.com');
    const [user] = await t.db.select().from(users).where(eq(users.email, 'expired@example.com'));
    await t.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.userId, user!.id));
    await browser.get('/api/v1/me').expect(401);
  });
});

describe('password recovery and change', () => {
  const askReset = (email: string) =>
    t.browser().post('/api/auth/request-password-reset').send({ email });
  const reset = (token: string, newPassword: string) =>
    t.browser().post('/api/auth/reset-password').send({ token, newPassword });
  const tokenFor = (email: string) => emailedLink(t, email).searchParams.get('token')!;

  it('changes the password once, and signs out everywhere', async () => {
    const oldBrowser = await signUp(t, 'forgot@example.com');
    await askReset('forgot@example.com').expect(200);
    const token = tokenFor('forgot@example.com');

    await reset(token, 'a-brand-new-password').expect(200);
    await oldBrowser.get('/api/v1/me').expect(401);
    await signIn(t.browser(), 'forgot@example.com', PASSWORD).expect(401);
    await signIn(t.browser(), 'forgot@example.com', 'a-brand-new-password').expect(200);
    // The link works only once.
    await reset(token, 'another-password-1').expect(400);
  });

  it('rejects an invalid or expired reset token', async () => {
    await reset('made-up-token', 'a-brand-new-password').expect(400);
    await signUp(t, 'late@example.com');
    await askReset('late@example.com').expect(200);
    await t.db.update(verifications).set({ expiresAt: new Date(Date.now() - 1000) });
    await reset(tokenFor('late@example.com'), 'a-brand-new-password').expect(400);
  });

  it('does not reveal whether an email has an account', async () => {
    const res = await askReset('stranger@example.com').expect(200);
    expect(res.body.status).toBe(true);
    expect(t.mailer.preview().some((m) => m.to === 'stranger@example.com')).toBe(false);
  });

  it('requires the current password to change it, and ends other sessions', async () => {
    const first = await signUp(t, 'change@example.com');
    const second = t.browser();
    await signIn(second, 'change@example.com', PASSWORD).expect(200);
    const change = (currentPassword: string) =>
      first.post('/api/auth/change-password').send({
        currentPassword,
        newPassword: 'a-brand-new-password',
        revokeOtherSessions: true,
      });
    await change('not-the-password').expect(400);
    await change(PASSWORD).expect(200);
    await second.get('/api/v1/me').expect(401);
    await first.get('/api/v1/me').expect(200);
  });
});

describe('request protection', () => {
  it('refuses changes that do not come from our website', async () => {
    const browser = await signUp(t, 'csrf@example.com');
    const body = garageInput('Stolen Garage');
    const evil = await browser
      .post('/api/v1/garages')
      .set('Origin', 'https://evil.example')
      .send(body);
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe('BAD_ORIGIN');
    await browser.post('/api/auth/sign-out').set('Origin', 'https://evil.example').expect(403);
  });

  it('closes the library’s own garage routes, which would skip our checks', async () => {
    const browser = await signUp(t, 'direct@example.com');
    for (const path of ['create', 'invite-member', 'update-member-role', 'remove-member']) {
      await browser.post(`/api/auth/organization/${path}`).send({ name: 'x' }).expect(404);
    }
    await browser.get('/api/auth/organization/list').expect(404);
  });

  it('keeps reset tokens and invitation IDs out of logged addresses', () => {
    expect(safePath('/api/v1/invitations/abc-123/accept?x=1')).toBe(
      '/api/v1/invitations/[hidden]/accept',
    );
    expect(safePath('/api/auth/reset-password/secret-token')).toBe(
      '/api/auth/reset-password/[hidden]',
    );
  });

  it('shows emails only to this computer', async () => {
    await request(t.app).get('/api/v1/dev/emails').set('Host', 'localhost:4000').expect(200);
    await request(t.app)
      .get('/api/v1/dev/emails')
      .set('X-Forwarded-Host', 'evil.example')
      .expect(404);
  });
});

describe('rate limiting', () => {
  it('slows down repeated password guesses', async () => {
    const limited = await createTestAccounts({ rateLimit: 'on' });
    try {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 12; attempt++) {
        const res = await request(limited.app)
          .post('/api/auth/sign-in/email')
          .set('Origin', ALLOWED_ORIGIN)
          // A visitor cannot escape the limit by inventing an address.
          .set('X-Forwarded-For', `203.0.113.${attempt}`)
          .set('X-GarageOS-Client-IP', `198.51.100.${attempt}`)
          .send({ email: 'guess@example.com', password: 'guess-guess' });
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 10)).not.toContain(429);
      expect(statuses.slice(10)).toEqual([429, 429]);
    } finally {
      await limited.destroy();
    }
  });
});
