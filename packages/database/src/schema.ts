import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Tables from "users" to "garageInvitations" are read and written by Better Auth, which finds
// columns by these property names. Renaming a property needs a matching change in auth.ts.

const id = () => uuid('id').primaryKey().defaultRandom();
const time = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => time('created_at').notNull().defaultNow();
const updatedAt = () =>
  time('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/**
 * A garage is one tenant (one customer business) of GarageOS. It is also Better Auth's
 * "organization", so there is exactly one record per business.
 * Every business table added later will point here through a `garage_id` column.
 */
export const garages = pgTable(
  'garages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    /** Short, unique, URL-friendly name, for example "sri-balaji-motors". */
    slug: text('slug').notNull().unique(),
    /** Used only to display dates. Stored timestamps are always UTC. */
    timezone: text('timezone').notNull().default('Asia/Kolkata'),
    /** ISO 4217 currency code. */
    currency: char('currency', { length: 3 }).notNull().default('INR'),
    /** Required by Better Auth; not used yet. */
    logo: text('logo'),
    metadata: text('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('garages_name_not_blank', sql`length(trim(${table.name})) > 0`),
    check('garages_slug_format', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('garages_currency_format', sql`${table.currency} ~ '^[A-Z]{3}$'`),
  ],
);

export type Garage = typeof garages.$inferSelect;
export type NewGarage = typeof garages.$inferInsert;

export const users = pgTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

const userRef = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

const garageRef = () =>
  uuid('garage_id')
    .notNull()
    .references(() => garages.id, { onDelete: 'cascade' });

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: userRef(),
    token: text('token').notNull().unique(),
    expiresAt: time('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    /** Which garage to show first. Never used as proof of access. */
    activeGarageId: uuid('active_garage_id').references(() => garages.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

/** One row per way of signing in. Here: the password hash. */
export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    userId: userRef(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    password: text('password'),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: time('access_token_expires_at'),
    refreshTokenExpiresAt: time('refresh_token_expires_at'),
    scope: text('scope'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('accounts_user_id_idx').on(table.userId),
    uniqueIndex('accounts_provider_account_idx').on(table.providerId, table.accountId),
  ],
);

/** Short-lived, single-use values such as password reset tokens. */
export const verifications = pgTable(
  'verifications',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: time('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
);

export const garageMembers = pgTable(
  'garage_members',
  {
    id: id(),
    garageId: garageRef(),
    userId: userRef(),
    role: text('role').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('garage_members_garage_user_idx').on(table.garageId, table.userId),
    index('garage_members_user_id_idx').on(table.userId),
    check('garage_members_role', sql`${table.role} in ('owner', 'manager', 'mechanic')`),
  ],
);

export const garageInvitations = pgTable(
  'garage_invitations',
  {
    id: id(),
    garageId: garageRef(),
    email: text('email').notNull(),
    role: text('role').notNull(),
    status: text('status').notNull().default('pending'),
    expiresAt: time('expires_at').notNull(),
    inviterId: uuid('inviter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    index('garage_invitations_garage_id_idx').on(table.garageId),
    index('garage_invitations_email_idx').on(table.email),
    check('garage_invitations_role', sql`${table.role} in ('owner', 'manager', 'mechanic')`),
  ],
);

/** Business details, one row per garage, written in the same transaction as the garage. */
export const garageProfiles = pgTable(
  'garage_profiles',
  {
    garageId: uuid('garage_id')
      .primaryKey()
      .references(() => garages.id, { onDelete: 'cascade' }),
    businessType: text('business_type').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    address: text('address').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pinCode: char('pin_code', { length: 6 }).notNull(),
    description: text('description').notNull().default(''),
    gstin: text('gstin').notNull().default(''),
    /** Makes "create garage" safe to send twice. */
    creationKey: uuid('creation_key').notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check('garage_profiles_pin_code', sql`${table.pinCode} ~ '^[1-9][0-9]{5}$'`),
    check('garage_profiles_phone', sql`${table.phone} ~ '^[6-9][0-9]{9}$'`),
  ],
);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: id(),
    garageId: garageRef(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    targetId: text('target_id').notNull(),
    /** Small, non-secret facts only, for example the old and new role. */
    metadata: jsonb('metadata').$type<Record<string, string>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index('activity_logs_garage_created_idx').on(table.garageId, table.createdAt)],
);
