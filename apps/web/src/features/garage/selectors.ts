/** Pure calculations on a garage snapshot. No React here, so they are easy to test. */
import { addDays, daysBetween, formatMoney, formatShortDate, plural } from '@/lib/format';
import { ACTIVE_STAGES } from './status';
import type { GarageSnapshot, JobCard, PaymentMethod } from './types';

export type RangeKey = 'today' | '7d' | '30d' | 'month';

export const RANGES: { key: RangeKey; label: string; comparedWith: string }[] = [
  { key: 'today', label: 'Today', comparedWith: 'yesterday by this time' },
  { key: '7d', label: '7 days', comparedWith: 'the 7 days before' },
  { key: '30d', label: '30 days', comparedWith: 'the 30 days before' },
  { key: 'month', label: 'This month', comparedWith: 'the same days last month' },
];

export const estimateOf = (job: JobCard) =>
  job.items.reduce((sum, item) => sum + item.amountPaise, 0);

/** A job card together with the records it points to. */
export function jobViews(snapshot: GarageSnapshot) {
  const vehicles = new Map(snapshot.vehicles.map((v) => [v.id, v]));
  const customers = new Map(snapshot.customers.map((c) => [c.id, c]));
  const mechanics = new Map(snapshot.mechanics.map((m) => [m.id, m]));
  return snapshot.jobs.map((job) => {
    const vehicle = vehicles.get(job.vehicleId)!;
    return {
      job,
      vehicle,
      customer: customers.get(vehicle.customerId)!,
      mechanic: job.mechanicId ? mechanics.get(job.mechanicId) : undefined,
      estimatePaise: estimateOf(job),
    };
  });
}
export type JobView = ReturnType<typeof jobViews>[number];

/** The days covered by a range and the matching earlier days. Both lists have equal length. */
export function periodDays(range: RangeKey, today: string) {
  if (range === 'month') {
    const dayOfMonth = Number(today.slice(8));
    const current = Array.from({ length: dayOfMonth }, (_, i) =>
      addDays(today, i - dayOfMonth + 1),
    );
    const lastMonthEnd = addDays(current[0]!, -1);
    const lastMonthStart = `${lastMonthEnd.slice(0, 8)}01`;
    const previous = current.map((_, i) => {
      const day = addDays(lastMonthStart, i);
      return day <= lastMonthEnd ? day : undefined; // shorter previous month
    });
    return { current, previous };
  }
  const length = range === 'today' ? 1 : range === '7d' ? 7 : 30;
  const current = Array.from({ length }, (_, i) => addDays(today, i - length + 1));
  return { current, previous: current.map((day) => addDays(day, -length)) };
}

const OPENING_HOUR = 10;

export function collections(snapshot: GarageSnapshot, range: RangeKey) {
  const { current, previous } = periodDays(range, snapshot.today);
  const hourly = range === 'today';
  // For "today", yesterday is counted only up to the same hour, to compare fairly.
  const inTime = snapshot.payments.filter((p) => !hourly || p.hour <= snapshot.nowHour);
  const sum = (match: (paidOn: string, hour: number) => boolean) =>
    inTime.reduce((total, p) => (match(p.paidOn, p.hour) ? total + p.amountPaise : total), 0);

  const buckets = hourly
    ? Array.from({ length: snapshot.nowHour - OPENING_HOUR + 1 }, (_, i) => {
        const hour = OPENING_HOUR + i;
        return {
          key: String(hour),
          paise: sum((day, h) => day === current[0] && h === hour),
          previousPaise: sum((day, h) => day === previous[0] && h === hour),
        };
      })
    : current.map((day, i) => ({
        key: day,
        paise: sum((paidOn) => paidOn === day),
        previousPaise: sum((paidOn) => paidOn === previous[i]),
      }));

  const currentDays = new Set(current);
  const methods: Record<PaymentMethod, number> = { upi: 0, cash: 0, card: 0 };
  for (const p of inTime) if (currentDays.has(p.paidOn)) methods[p.method] += p.amountPaise;

  return {
    buckets,
    methods,
    total: buckets.reduce((t, b) => t + b.paise, 0),
    previousTotal: buckets.reduce((t, b) => t + b.previousPaise, 0),
  };
}

export function completedServices(snapshot: GarageSnapshot, range: RangeKey) {
  const { current, previous } = periodDays(range, snapshot.today);
  const count = (day?: string) => snapshot.jobs.filter((j) => j.completedOn === day && day).length;
  const buckets = current.map((day, i) => ({
    key: day,
    count: count(day),
    previousCount: count(previous[i]),
  }));
  return {
    buckets,
    total: buckets.reduce((t, b) => t + b.count, 0),
    previousTotal: buckets.reduce((t, b) => t + b.previousCount, 0),
  };
}

/** Percentage change, or null when there is nothing to compare with. */
export const percentChange = (now: number, before: number) =>
  before === 0 ? null : Math.round(((now - before) / before) * 100);

const OVERDUE_AFTER_DAYS = 7;

export function unpaidInvoices(snapshot: GarageSnapshot) {
  const paid = new Map<string, number>();
  for (const p of snapshot.payments) {
    paid.set(p.invoiceId, (paid.get(p.invoiceId) ?? 0) + p.amountPaise);
  }
  return snapshot.invoices
    .map((invoice) => ({
      invoice,
      duePaise: invoice.totalPaise - (paid.get(invoice.id) ?? 0),
      ageDays: daysBetween(invoice.issuedOn, snapshot.today),
    }))
    .filter((entry) => entry.duePaise > 0)
    .sort((a, b) => b.ageDays - a.ageDays);
}

export function outstanding(snapshot: GarageSnapshot) {
  const unpaid = unpaidInvoices(snapshot);
  const overdue = unpaid.filter((u) => u.ageDays > OVERDUE_AFTER_DAYS);
  const sum = (list: typeof unpaid) => list.reduce((t, u) => t + u.duePaise, 0);
  return {
    count: unpaid.length,
    paise: sum(unpaid),
    overdueCount: overdue.length,
    overduePaise: sum(overdue),
  };
}

export function pipeline(snapshot: GarageSnapshot) {
  const views = jobViews(snapshot);
  return ACTIVE_STAGES.map((status) => ({
    status,
    jobs: views.filter((v) => v.job.status === status),
  }));
}

export function lowStock(snapshot: GarageSnapshot) {
  return snapshot.parts
    .filter((part) => part.stock < part.minimum)
    .map((part) => ({
      ...part,
      level: part.stock === 0 ? ('out' as const) : ('low' as const),
    }))
    .sort((a, b) => a.stock / a.minimum - b.stock / b.minimum);
}

export interface Task {
  id: string;
  kind: 'approval' | 'pickup' | 'payment' | 'stock' | 'reminder';
  title: string;
  detail: string;
  urgent: boolean;
  actionLabel: string;
  /** Either a job card to open, or a page to visit. */
  jobId?: string;
  href?: string;
}

/** What the owner should do next, most pressing first. */
export function tasks(snapshot: GarageSnapshot): Task[] {
  const { today } = snapshot;
  const views = jobViews(snapshot);
  const byJob = new Map(views.map((v) => [v.job.id, v]));
  const list: Task[] = [];

  const waiting = views
    .filter((v) => v.job.status === 'awaiting_approval')
    .sort((a, b) => a.job.statusSince.localeCompare(b.job.statusSince));
  for (const { job, customer, vehicle, estimatePaise } of waiting) {
    const days = daysBetween(job.statusSince, today);
    if (days < 1) continue;
    list.push({
      id: `approval-${job.id}`,
      kind: 'approval',
      title: `Call ${customer.name} to approve ${formatMoney(estimatePaise)}`,
      detail: `${vehicle.model} has been waiting ${plural(days, 'day')}`,
      urgent: days >= 2,
      actionLabel: 'Open job',
      jobId: job.id,
    });
  }

  for (const { job, customer, vehicle } of views.filter((v) => v.job.status === 'ready')) {
    const late = daysBetween(job.promisedOn, today);
    list.push({
      id: `pickup-${job.id}`,
      kind: 'pickup',
      title: `Hand over ${customer.name}’s ${vehicle.model}`,
      detail:
        late > 0 ? `Promised ${formatShortDate(job.promisedOn)}, not collected` : 'Ready today',
      urgent: late > 0,
      actionLabel: 'Open job',
      jobId: job.id,
    });
  }

  for (const { invoice, duePaise, ageDays } of unpaidInvoices(snapshot)) {
    if (ageDays <= OVERDUE_AFTER_DAYS) continue;
    const view = byJob.get(invoice.jobId)!;
    list.push({
      id: `payment-${invoice.id}`,
      kind: 'payment',
      title: `Collect ${formatMoney(duePaise)} from ${view.customer.name}`,
      detail: `${invoice.number} is ${ageDays} days old`,
      urgent: ageDays > 14,
      actionLabel: 'Open job',
      jobId: invoice.jobId,
    });
  }

  const low = lowStock(snapshot);
  if (low.length > 0) {
    const out = low.filter((p) => p.level === 'out');
    list.push({
      id: 'stock',
      kind: 'stock',
      title: `Reorder ${plural(low.length, 'spare part')}`,
      detail: out.length ? `${out[0]!.name} is out of stock` : `${low[0]!.name} is running low`,
      urgent: out.length > 0,
      actionLabel: 'View parts',
      href: '/inventory',
    });
  }

  for (const vehicle of snapshot.vehicles) {
    if (!vehicle.nextServiceOn || daysBetween(today, vehicle.nextServiceOn) > 7) continue;
    const customer = snapshot.customers.find((c) => c.id === vehicle.customerId)!;
    list.push({
      id: `reminder-${vehicle.id}`,
      kind: 'reminder',
      title: `Remind ${customer.name} about servicing`,
      detail: `${vehicle.model} is due ${formatShortDate(vehicle.nextServiceOn)}`,
      urgent: false,
      actionLabel: 'View vehicles',
      href: '/vehicles',
    });
  }

  // Urgent first; otherwise keep the order above (approvals, pickups, money, stock, reminders).
  return list.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}

export interface Activity {
  id: string;
  kind: 'payment' | 'completed' | 'opened' | 'approval' | 'stock';
  day: string;
  hour?: number;
  text: string;
  jobId?: string;
}

export function recentActivity(snapshot: GarageSnapshot, limit = 7): Activity[] {
  const views = jobViews(snapshot);
  const byJob = new Map(views.map((v) => [v.job.id, v]));
  const invoices = new Map(snapshot.invoices.map((i) => [i.id, i]));
  const since = addDays(snapshot.today, -1);
  const events: Activity[] = [];

  for (const p of snapshot.payments) {
    if (p.paidOn < since) continue;
    const view = byJob.get(invoices.get(p.invoiceId)!.jobId)!;
    events.push({
      id: p.id,
      kind: 'payment',
      day: p.paidOn,
      hour: p.hour,
      text: `${formatMoney(p.amountPaise)} received from ${view.customer.name}`,
      jobId: view.job.id,
    });
  }
  for (const { job, vehicle } of views) {
    if (job.status !== 'completed' && job.openedOn >= since) {
      events.push({
        id: `open-${job.id}`,
        kind: 'opened',
        day: job.openedOn,
        hour: 10,
        text: `${job.number} opened for ${vehicle.model}`,
        jobId: job.id,
      });
    }
    if (job.status === 'awaiting_approval' && job.statusSince >= since) {
      events.push({
        id: `estimate-${job.id}`,
        kind: 'approval',
        day: job.statusSince,
        hour: 13,
        text: `Estimate for ${job.number} is waiting for approval`,
        jobId: job.id,
      });
    }
  }
  for (const s of snapshot.stockEvents) {
    const part = snapshot.parts.find((p) => p.id === s.partId)!;
    events.push({
      id: s.id,
      kind: 'stock',
      day: s.day,
      hour: s.hour,
      text: `${s.added} × ${part.name} added to stock`,
    });
  }

  return events
    .filter((e) => e.day < snapshot.today || (e.hour ?? 0) <= snapshot.nowHour)
    .sort((a, b) => b.day.localeCompare(a.day) || (b.hour ?? 0) - (a.hour ?? 0))
    .slice(0, limit);
}

export const isNewGarage = (snapshot: GarageSnapshot) =>
  snapshot.customers.length === 0 && snapshot.jobs.length === 0;
