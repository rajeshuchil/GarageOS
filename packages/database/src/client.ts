import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export interface DatabaseOptions {
  /** Maximum number of open connections kept in the pool. */
  maxConnections?: number;
  /** How long to wait for a connection before failing. */
  connectionTimeoutMs?: number;
  /** Called when an idle connection breaks, for example when PostgreSQL restarts. */
  onIdleError?: (error: Error) => void;
}

/** Creates the connection pool and the Drizzle client that uses it. */
export function createDatabase(connectionString: string, options: DatabaseOptions = {}) {
  const pool = new Pool({
    connectionString,
    max: options.maxConnections ?? 10,
    connectionTimeoutMillis: options.connectionTimeoutMs ?? 3_000,
    idleTimeoutMillis: 30_000,
  });

  // Without this listener, one broken idle connection would crash the whole process.
  // The pool replaces the broken connection by itself.
  pool.on('error', (error) => options.onIdleError?.(error));

  const db = drizzle(pool, { schema });

  return {
    db,
    /** Runs the smallest possible query. Throws if the database cannot be reached. */
    ping: async () => {
      await pool.query('select 1');
    },
    close: () => pool.end(),
  };
}

export type Database = ReturnType<typeof createDatabase>;
