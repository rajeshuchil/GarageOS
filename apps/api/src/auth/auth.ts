import {
  accounts,
  garageInvitations,
  garageMembers,
  garages,
  sessions,
  users,
  verifications,
  type Database,
} from '@garageos/database';
import { nameSchema, PASSWORD_MAX, PASSWORD_MIN, ROLE_LABEL, isRole } from '@garageos/shared';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { organization } from 'better-auth/plugins';
import type { Env } from '../config/env';
import type { Logger } from '../lib/logger';
import type { Mailer } from '../lib/mailer';
import { ac, roles } from './roles';

export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const INVITATION_SECONDS = 48 * 60 * 60;
/** Set by Express from the real connection, so a visitor cannot choose their own address. */
export const CLIENT_IP_HEADER = 'x-garageos-client-ip';

export interface AuthDependencies {
  db: Database['db'];
  env: Pick<
    Env,
    'NODE_ENV' | 'BETTER_AUTH_URL' | 'BETTER_AUTH_SECRET' | 'CORS_ORIGINS' | 'AUTH_RATE_LIMIT'
  >;
  mailer: Mailer;
  logger: Logger;
}

function checkName(name: unknown) {
  const result = nameSchema.safeParse(name);
  if (!result.success) {
    throw new APIError('BAD_REQUEST', { message: `Name: ${result.error.issues[0]!.message}` });
  }
  return result.data;
}

/** The only authentication system: users, sessions, passwords, invitations. */
export function createAuth({ db, env, mailer, logger }: AuthDependencies) {
  const appUrl = env.BETTER_AUTH_URL;

  return betterAuth({
    appName: 'GarageOS',
    baseURL: appUrl,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: env.CORS_ORIGINS,
    telemetry: { enabled: false },
    logger: { level: 'warn', log: (level, message) => logger[level](`Auth: ${message}`) },
    database: drizzleAdapter(db, {
      provider: 'pg',
      transaction: true,
      schema: {
        users,
        sessions,
        accounts,
        verifications,
        garages,
        garageMembers,
        garageInvitations,
      },
    }),
    advanced: {
      database: { generateId: 'uuid' },
      cookiePrefix: 'garageos',
      // Stated because the library switches its origin check off under test by itself.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
    },
    user: { modelName: 'users' },
    account: { modelName: 'accounts' },
    verification: { modelName: 'verifications' },
    session: {
      modelName: 'sessions',
      expiresIn: SESSION_SECONDS,
      // A session ends exactly seven days after signing in.
      disableSessionRefresh: true,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        await mailer.send({
          to: user.email,
          subject: 'Reset your GarageOS password',
          text: 'Use this link within one hour to choose a new password.',
          link: `${appUrl}/reset-password?token=${encodeURIComponent(token)}`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: async ({ user, url }) => {
        await mailer.send({
          to: user.email,
          subject: 'Confirm your email address',
          text: 'Open this link to confirm that this address is yours.',
          link: url,
        });
      },
    },
    rateLimit: {
      enabled: env.AUTH_RATE_LIMIT === 'on',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 5 },
        '/request-password-reset': { window: 60, max: 3 },
        '/reset-password': { window: 60, max: 5 },
        '/change-password': { window: 60, max: 5 },
        '/send-verification-email': { window: 60, max: 3 },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({ data: { ...user, name: checkName(user.name), image: null } }),
        },
        update: {
          before: async (user) => ({
            data: {
              ...user,
              ...(user.name !== undefined && { name: checkName(user.name) }),
              image: null,
            },
          }),
        },
      },
    },
    hooks: {
      // Garage actions go through /api/v1, where tenant checks and activity logging happen.
      // This closes Better Auth's own HTTP routes for them; server-side calls still work.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.request && ctx.path.startsWith('/organization')) {
          throw new APIError('NOT_FOUND');
        }
      }),
    },
    plugins: [
      organization({
        ac,
        roles,
        creatorRole: 'owner',
        allowUserToCreateOrganization: false,
        disableOrganizationDeletion: true,
        invitationExpiresIn: INVITATION_SECONDS,
        invitationLimit: 20,
        membershipLimit: 100,
        sendInvitationEmail: async ({ id, email, role, organization: garage, inviter }) => {
          const label = isRole(role) ? ROLE_LABEL[role].toLowerCase() : role;
          await mailer.send({
            to: email,
            subject: `Join ${garage.name} on GarageOS`,
            text: `${inviter.user.name} invited you to join as ${label}. The link works for 48 hours.`,
            link: `${appUrl}/invite/${id}`,
          });
        },
        schema: {
          organization: { modelName: 'garages' },
          member: { modelName: 'garageMembers', fields: { organizationId: 'garageId' } },
          invitation: { modelName: 'garageInvitations', fields: { organizationId: 'garageId' } },
          session: { fields: { activeOrganizationId: 'activeGarageId' } },
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
