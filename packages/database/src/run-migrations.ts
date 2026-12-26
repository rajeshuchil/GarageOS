import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './client';

const migrationsFolder = fileURLToPath(new URL('../migrations', import.meta.url));

/** Applies every migration that has not been applied yet. Safe to run repeatedly. */
export async function runMigrations(database: Database) {
  await migrate(database.db, { migrationsFolder });
}
