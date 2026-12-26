/* eslint-disable no-console -- a test helper */
import { createDatabase, runMigrations } from '@garageos/database';
import { sql } from 'drizzle-orm';

// Starts the API for the browser tests on a database of its own, emptied on every run.
const E2E_DATABASE = 'garageos_e2e';

const serverUrl = process.env.DATABASE_URL;
if (!serverUrl) throw new Error('DATABASE_URL is required');
const url = new URL(serverUrl);
url.pathname = `/${E2E_DATABASE}`;

const admin = createDatabase(serverUrl, { maxConnections: 1 });
await admin.db.execute(sql`drop database if exists ${sql.identifier(E2E_DATABASE)} with (force)`);
await admin.db.execute(sql`create database ${sql.identifier(E2E_DATABASE)}`);
await admin.close();

const database = createDatabase(url.toString(), { maxConnections: 1 });
await runMigrations(database);
await database.close();
console.log(`Browser-test database ready: ${E2E_DATABASE}`);

process.env.DATABASE_URL = url.toString();
await import('../src/server');
