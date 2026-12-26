import { jobViews } from '@/features/garage/selectors';
import type { GarageSnapshot } from '@/features/garage/types';
import { compact, matchesJob } from '@/features/job-cards/table';

/** Finds job cards, vehicles and customers by name, registration, model, phone or number. */
export function searchRecords(snapshot: GarageSnapshot, query: string, limit = 5) {
  const needle = compact(query);
  if (!needle) return { jobs: [], vehicles: [], customers: [] };
  const has = (...values: string[]) => values.some((v) => compact(v).includes(needle));
  const owners = new Map(snapshot.customers.map((c) => [c.id, c]));

  return {
    // Vehicles still in the workshop first, then the latest history.
    jobs: jobViews(snapshot)
      .filter((v) => matchesJob(v, query))
      .sort(
        (a, b) =>
          Number(a.job.status === 'completed') - Number(b.job.status === 'completed') ||
          b.job.number.localeCompare(a.job.number),
      )
      .slice(0, limit),
    vehicles: snapshot.vehicles
      .filter((v) => has(v.registration, v.model, owners.get(v.customerId)!.name))
      .map((vehicle) => ({ vehicle, customer: owners.get(vehicle.customerId)! }))
      .slice(0, limit),
    customers: snapshot.customers.filter((c) => has(c.name, c.phone)).slice(0, limit),
  };
}
