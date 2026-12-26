import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
  check,
  foreignKey,
  integer,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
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

// Business records. Every one has a `garage_id`, and links between them include it, so the
// database itself refuses a vehicle that points at another garage's customer.

const optional = (name: string) => text(name).notNull().default('');
const createdBy = () => uuid('created_by').references(() => users.id, { onDelete: 'set null' });

export const customers = pgTable(
  'customers',
  {
    id: id(),
    garageId: garageRef(),
    fullName: text('full_name').notNull(),
    /** As typed, for showing and calling. */
    phone: text('phone').notNull(),
    /** For searching and matching. See normalizePhone. */
    normalizedPhone: text('normalized_phone').notNull(),
    alternatePhone: optional('alternate_phone'),
    normalizedAlternatePhone: optional('normalized_alternate_phone'),
    email: optional('email'),
    address: optional('address'),
    city: optional('city'),
    state: optional('state'),
    postalCode: optional('postal_code'),
    notes: optional('notes'),
    /** Makes "create customer" safe to send twice. */
    creationKey: uuid('creation_key').notNull(),
    createdBy: createdBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: time('archived_at'),
  },
  (table) => [
    // Target of the composite foreign key on vehicles.
    uniqueIndex('customers_garage_id_idx').on(table.garageId, table.id),
    uniqueIndex('customers_garage_creation_key_idx').on(table.garageId, table.creationKey),
    // Not unique: families share phone numbers.
    index('customers_garage_phone_idx').on(table.garageId, table.normalizedPhone),
    index('customers_garage_created_idx').on(table.garageId, table.createdAt),
    check('customers_name_not_blank', sql`length(trim(${table.fullName})) > 0`),
    check('customers_phone_format', sql`${table.normalizedPhone} ~ '^[+]?[0-9]{8,15}$'`),
  ],
);

export const vehicles = pgTable(
  'vehicles',
  {
    id: id(),
    garageId: garageRef(),
    customerId: uuid('customer_id').notNull(),
    registrationNumber: text('registration_number').notNull(),
    /** Capitals and digits only. Unique within a garage, archived vehicles included. */
    normalizedRegistration: text('normalized_registration_number').notNull(),
    manufacturer: text('manufacturer').notNull(),
    model: text('model').notNull(),
    variant: optional('variant'),
    vehicleType: text('vehicle_type').notNull(),
    fuelType: text('fuel_type').notNull(),
    manufacturingYear: integer('manufacturing_year'),
    colour: optional('colour'),
    chassisNumber: optional('chassis_number'),
    engineNumber: optional('engine_number'),
    notes: optional('notes'),
    creationKey: uuid('creation_key').notNull(),
    createdBy: createdBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: time('archived_at'),
  },
  (table) => [
    foreignKey({
      name: 'vehicles_customer_same_garage_fk',
      columns: [table.garageId, table.customerId],
      foreignColumns: [customers.garageId, customers.id],
    }),
    uniqueIndex('vehicles_garage_id_idx').on(table.garageId, table.id),
    uniqueIndex('vehicles_garage_registration_idx').on(
      table.garageId,
      table.normalizedRegistration,
    ),
    uniqueIndex('vehicles_garage_creation_key_idx').on(table.garageId, table.creationKey),
    index('vehicles_garage_customer_idx').on(table.garageId, table.customerId),
    index('vehicles_garage_created_idx').on(table.garageId, table.createdAt),
    check(
      'vehicles_registration_format',
      sql`${table.normalizedRegistration} ~ '^[A-Z0-9]{4,15}$'`,
    ),
    check(
      'vehicles_type',
      sql`${table.vehicleType} in ('motorcycle', 'scooter', 'car', 'suv', 'commercial', 'electric_two_wheeler', 'other')`,
    ),
    check(
      'vehicles_fuel_type',
      sql`${table.fuelType} in ('petrol', 'diesel', 'electric', 'cng', 'hybrid', 'other')`,
    ),
    check('vehicles_year', sql`${table.manufacturingYear} between 1900 and 2100`),
  ],
);

/**
 * The only place odometer values are stored; "current reading" is the latest one here.
 * Rows are never edited: a wrong reading is voided, with a reason, and stays visible.
 */
export const odometerReadings = pgTable(
  'vehicle_odometer_readings',
  {
    id: id(),
    garageId: garageRef(),
    vehicleId: uuid('vehicle_id').notNull(),
    readingKm: integer('reading_km').notNull(),
    recordedAt: time('recorded_at').notNull(),
    recordedBy: uuid('recorded_by').references(() => users.id, { onDelete: 'set null' }),
    source: text('source').notNull(),
    notes: optional('notes'),
    voidedAt: time('voided_at'),
    voidedBy: uuid('voided_by').references(() => users.id, { onDelete: 'set null' }),
    voidReason: optional('void_reason'),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: 'odometer_vehicle_same_garage_fk',
      columns: [table.garageId, table.vehicleId],
      foreignColumns: [vehicles.garageId, vehicles.id],
    }).onDelete('cascade'),
    index('odometer_vehicle_time_idx').on(table.garageId, table.vehicleId, table.recordedAt),
    check('odometer_reading_range', sql`${table.readingKm} between 0 and 9999999`),
    check('odometer_source', sql`${table.source} in ('initial', 'manual', 'job_card')`),
  ],
);

/** The last job number used by each garage. Updated inside the transaction that creates a job. */
export const jobCounters = pgTable('job_counters', {
  garageId: uuid('garage_id')
    .primaryKey()
    .references(() => garages.id, { onDelete: 'cascade' }),
  lastNumber: integer('last_number').notNull(),
});

const personRef = (name: string) => uuid(name).references(() => users.id, { onDelete: 'set null' });

/**
 * One visit by one vehicle. The customer and vehicle details are copied at intake, so the card
 * still says who came and in what after the vehicle is sold or the record is edited.
 */
export const jobCards = pgTable(
  'job_cards',
  {
    id: id(),
    garageId: garageRef(),
    number: integer('number').notNull(),
    vehicleId: uuid('vehicle_id').notNull(),
    customerId: uuid('customer_id').notNull(),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    registrationNumber: text('registration_number').notNull(),
    manufacturer: text('manufacturer').notNull(),
    model: text('model').notNull(),
    odometerKm: integer('odometer_km'),
    serviceType: text('service_type').notNull(),
    priority: text('priority').notNull(),
    complaints: text('complaints').notNull(),
    findings: optional('findings'),
    status: text('status').notNull().default('received'),
    /** Also checked by a database trigger to be a member of this garage. */
    mechanicId: personRef('mechanic_id'),
    mechanicName: text('mechanic_name'),
    approvalRequired: boolean('approval_required').notNull().default(false),
    approvedAt: time('approved_at'),
    approvalMethod: text('approval_method'),
    approvalNote: text('approval_note'),
    approvedByName: text('approved_by_name'),
    expectedDeliveryAt: time('expected_delivery_at'),
    receivedAt: time('received_at').notNull().defaultNow(),
    startedAt: time('started_at'),
    readyAt: time('ready_at'),
    deliveredAt: time('delivered_at'),
    cancelledAt: time('cancelled_at'),
    cancellationReason: optional('cancellation_reason'),
    /** Goes up with every change to the card, so an out-of-date save can be refused. */
    version: integer('version').notNull().default(1),
    creationKey: uuid('creation_key').notNull(),
    createdBy: createdBy(),
    updatedBy: personRef('updated_by'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'job_cards_vehicle_same_garage_fk',
      columns: [table.garageId, table.vehicleId],
      foreignColumns: [vehicles.garageId, vehicles.id],
    }),
    foreignKey({
      name: 'job_cards_customer_same_garage_fk',
      columns: [table.garageId, table.customerId],
      foreignColumns: [customers.garageId, customers.id],
    }),
    uniqueIndex('job_cards_garage_id_idx').on(table.garageId, table.id),
    uniqueIndex('job_cards_garage_number_idx').on(table.garageId, table.number),
    uniqueIndex('job_cards_garage_creation_key_idx').on(table.garageId, table.creationKey),
    // A vehicle can be in the workshop only once at a time.
    uniqueIndex('job_cards_one_open_per_vehicle_idx')
      .on(table.garageId, table.vehicleId)
      .where(sql`${table.status} not in ('delivered', 'cancelled')`),
    index('job_cards_garage_status_idx').on(table.garageId, table.status, table.receivedAt),
    index('job_cards_garage_mechanic_idx').on(table.garageId, table.mechanicId, table.status),
    index('job_cards_garage_vehicle_idx').on(table.garageId, table.vehicleId, table.receivedAt),
    index('job_cards_garage_customer_idx').on(table.garageId, table.customerId, table.receivedAt),
    index('job_cards_garage_received_idx').on(table.garageId, table.receivedAt),
    check('job_cards_number_positive', sql`${table.number} > 0`),
    check(
      'job_cards_status',
      sql`${table.status} in ('received', 'inspection', 'awaiting_approval', 'in_progress', 'quality_check', 'ready', 'delivered', 'cancelled')`,
    ),
    check('job_cards_priority', sql`${table.priority} in ('normal', 'high', 'urgent')`),
    check(
      'job_cards_service_type',
      sql`${table.serviceType} in ('general_service', 'repair', 'inspection', 'other')`,
    ),
    check('job_cards_odometer_range', sql`${table.odometerKm} between 0 and 9999999`),
    check(
      'job_cards_delivered_time',
      sql`(${table.status} = 'delivered') = (${table.deliveredAt} is not null) and ${table.deliveredAt} >= ${table.receivedAt}`,
    ),
    check(
      'job_cards_cancelled_reason',
      sql`(${table.status} = 'cancelled') = (${table.cancelledAt} is not null) and (${table.status} <> 'cancelled' or length(trim(${table.cancellationReason})) > 0)`,
    ),
  ],
);

const jobRef = (name: string, table: { garageId: AnyPgColumn; jobCardId: AnyPgColumn }) =>
  foreignKey({
    name,
    columns: [table.garageId, table.jobCardId],
    foreignColumns: [jobCards.garageId, jobCards.id],
  }).onDelete('cascade');

export const jobTasks = pgTable(
  'job_card_tasks',
  {
    id: id(),
    garageId: garageRef(),
    jobCardId: uuid('job_card_id').notNull(),
    title: text('title').notNull(),
    status: text('status').notNull().default('pending'),
    skipReason: optional('skip_reason'),
    position: integer('position').notNull(),
    completedAt: time('completed_at'),
    completedByName: text('completed_by_name'),
    createdBy: createdBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    jobRef('job_card_tasks_same_garage_fk', table),
    index('job_card_tasks_card_idx').on(table.garageId, table.jobCardId, table.position),
    check(
      'job_card_tasks_status',
      sql`${table.status} in ('pending', 'in_progress', 'completed', 'skipped')`,
    ),
    check(
      'job_card_tasks_skip_reason',
      sql`${table.status} <> 'skipped' or length(trim(${table.skipReason})) > 0`,
    ),
  ],
);

/** The history of a job card: status changes, assignments, approvals and work notes. */
export const jobEvents = pgTable(
  'job_card_events',
  {
    id: id(),
    garageId: garageRef(),
    jobCardId: uuid('job_card_id').notNull(),
    type: text('type').notNull(),
    fromValue: text('from_value'),
    toValue: text('to_value'),
    note: optional('note'),
    actorId: personRef('actor_id'),
    /** Kept as written, so history still names people who have left. */
    actorName: text('actor_name').notNull(),
    createdAt: time('created_at')
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (table) => [
    jobRef('job_card_events_same_garage_fk', table),
    index('job_card_events_card_idx').on(table.garageId, table.jobCardId, table.createdAt),
    check(
      'job_card_events_type',
      sql`${table.type} in ('created', 'status', 'assignment', 'approval', 'update', 'task', 'note')`,
    ),
  ],
);
