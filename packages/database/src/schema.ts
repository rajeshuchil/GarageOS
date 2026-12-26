import { sql } from 'drizzle-orm';
import { char, check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * A garage is one tenant (one customer business) of GarageOS.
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
