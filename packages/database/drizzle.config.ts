import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './migrations',
  strict: true,
  // Only "studio" connects to the database. "generate" just compares files.
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
