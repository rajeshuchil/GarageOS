/* eslint-disable no-console -- this is a command-line script */
import { createDatabase } from './client';
import { runMigrations } from './run-migrations';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Create a .env file with: cp .env.example .env');
  process.exit(1);
}

const database = createDatabase(url, { maxConnections: 1 });
try {
  await runMigrations(database);
  console.log(`Migrations are up to date on database "${new URL(url).pathname.slice(1)}".`);
} catch (error) {
  console.error('Migration failed:', error);
  process.exitCode = 1;
} finally {
  await database.close();
}
