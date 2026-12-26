import type { JobView } from '@/features/garage/selectors';
import { ACTIVE_STAGES, JOB_STATUS } from '@/features/garage/status';
import type { JobStatus } from '@/features/garage/types';

export type StageFilter = 'active' | JobStatus;
export type SortKey = 'number' | 'customer' | 'status' | 'amount' | 'promised';
export interface Sort {
  key: SortKey;
  direction: 'asc' | 'desc';
}

/** Lower case without spaces, so "ka 19 mc 4821" finds KA19MC4821. */
export const compact = (text: string) => text.toLowerCase().replace(/\s+/g, '');

export function matchesJob({ job, vehicle, customer, mechanic }: JobView, query: string) {
  const needle = compact(query);
  if (!needle) return true;
  return [
    job.number,
    vehicle.registration,
    vehicle.model,
    customer.name,
    mechanic?.name ?? '',
  ].some((value) => compact(value).includes(needle));
}

const stageOrder = (status: JobStatus) => Object.keys(JOB_STATUS).indexOf(status);

const COMPARE: Record<SortKey, (a: JobView, b: JobView) => number> = {
  number: (a, b) => a.job.number.localeCompare(b.job.number),
  customer: (a, b) => a.customer.name.localeCompare(b.customer.name),
  status: (a, b) => stageOrder(a.job.status) - stageOrder(b.job.status),
  amount: (a, b) => a.estimatePaise - b.estimatePaise,
  promised: (a, b) => a.job.promisedOn.localeCompare(b.job.promisedOn),
};

export function filterAndSort(views: JobView[], stage: StageFilter, query: string, sort: Sort) {
  const active: readonly JobStatus[] = ACTIVE_STAGES;
  const sign = sort.direction === 'asc' ? 1 : -1;
  return views
    .filter((v) => (stage === 'active' ? active.includes(v.job.status) : v.job.status === stage))
    .filter((v) => matchesJob(v, query))
    .sort((a, b) => sign * COMPARE[sort.key](a, b) || a.job.number.localeCompare(b.job.number));
}
