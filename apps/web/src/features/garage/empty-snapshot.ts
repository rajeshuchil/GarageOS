import type { GarageSnapshot } from './types';

/**
 * A real garage before it has any business records. Customers, job cards and money arrive in
 * later phases; until then they are empty, never filled with demo figures.
 */
export function emptySnapshot(garage: GarageSnapshot['garage'], now = new Date()): GarageSnapshot {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString();
  return {
    garage,
    today: ist.slice(0, 10),
    nowHour: Number(ist.slice(11, 13)),
    customers: [],
    vehicles: [],
    mechanics: [],
    jobs: [],
    invoices: [],
    payments: [],
    parts: [],
    stockEvents: [],
  };
}
