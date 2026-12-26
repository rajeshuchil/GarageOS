import { sql } from 'drizzle-orm';
import type { Database } from '@garageos/database';
import { z } from 'zod';
import { AppError } from '../../lib/app-error';

export type Db = Database['db'];
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Which garage, and who is acting. The garage ID has already passed requireGarage. */
export interface Scope {
  garageId: string;
  actorId: string;
}

export type What = 'Customer' | 'Vehicle' | 'Reading' | 'Job' | 'Task' | 'Mechanic';

export const notFound = (what: What) =>
  new AppError(404, `${what.toUpperCase()}_NOT_FOUND`, `This ${what.toLowerCase()} was not found.`);

export const idFrom = (value: unknown, what: What) => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw notFound(what);
  return parsed.data;
};

/**
 * Makes requests about the same thing (a phone number, a registration) take turns until this
 * transaction ends, so two of them cannot both find "no record yet" and both insert.
 */
export const takeTurns = (tx: Tx, key: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);

/** A "contains" pattern in which the person's own % and _ are ordinary characters. */
export const containing = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** The digits to look for when a search looks like part of a phone number. */
export function phoneDigits(q: string) {
  if (!/^[+\d\s().-]+$/.test(q)) return null;
  const digits = q.replace(/\D/g, '');
  const local = q.trim().startsWith('+91') ? digits.slice(2) : digits;
  return local.length >= 3 ? local : null;
}
