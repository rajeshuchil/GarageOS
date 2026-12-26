import { describe, expect, it } from 'vitest';
import { demoSnapshot, newGarageSnapshot } from '@/demo/snapshot';
import {
  collections,
  completedServices,
  estimateOf,
  isNewGarage,
  jobViews,
  lowStock,
  outstanding,
  percentChange,
  periodDays,
  pipeline,
  recentActivity,
  tasks,
  unpaidInvoices,
} from '@/features/garage/selectors';
import { filterAndSort } from '@/features/job-cards/table';
import { searchRecords } from '@/features/search/search';
import {
  formatDate,
  formatMoney,
  formatMoneyShort,
  formatRegistration,
  relativeDay,
} from '@/lib/format';

const snapshot = demoSnapshot;

describe('Indian formatting', () => {
  it('groups rupees the Indian way and reads paise', () => {
    expect(formatMoney(125_000)).toBe('₹1,250');
    expect(formatMoney(14_560_000)).toBe('₹1,45,600');
    expect(formatMoneyShort(2_500_000)).toBe('₹25k');
    expect(formatMoneyShort(14_560_000)).toBe('₹1.5L');
  });

  it('formats dates, registrations and relative days', () => {
    expect(formatDate('2026-12-06')).toBe('06 Dec 2026');
    expect(formatRegistration('KA19MC4821')).toBe('KA 19 MC 4821');
    expect(relativeDay('2026-12-24', '2026-12-26')).toBe('2 days ago');
    expect(relativeDay('2026-12-27', '2026-12-26')).toBe('tomorrow');
  });
});

describe('demo data consistency', () => {
  it('has unique job numbers and no broken links', () => {
    expect(new Set(snapshot.jobs.map((j) => j.number)).size).toBe(snapshot.jobs.length);
    for (const view of jobViews(snapshot)) {
      expect(view.vehicle).toBeDefined();
      expect(view.customer).toBeDefined();
    }
  });

  it('bills exactly the job items and never collects more than billed', () => {
    const jobs = new Map(snapshot.jobs.map((j) => [j.id, j]));
    for (const invoice of snapshot.invoices) {
      expect(invoice.totalPaise).toBe(estimateOf(jobs.get(invoice.jobId)!));
      const paid = snapshot.payments
        .filter((p) => p.invoiceId === invoice.id)
        .reduce((t, p) => t + p.amountPaise, 0);
      expect(paid).toBeLessThanOrEqual(invoice.totalPaise);
      expect(Number.isInteger(paid)).toBe(true);
    }
  });

  it('keeps related figures in agreement', () => {
    const billed = snapshot.invoices.reduce((t, i) => t + i.totalPaise, 0);
    const paid = snapshot.payments.reduce((t, p) => t + p.amountPaise, 0);
    expect(outstanding(snapshot).paise).toBe(billed - paid);
    expect(unpaidInvoices(snapshot).length).toBeGreaterThan(0);
    const active = snapshot.jobs.filter((j) => j.status !== 'completed').length;
    expect(pipeline(snapshot).reduce((t, stage) => t + stage.jobs.length, 0)).toBe(active);
  });
});

describe('date ranges', () => {
  it('compares equal periods', () => {
    expect(periodDays('7d', '2026-12-26').current).toHaveLength(7);
    expect(periodDays('7d', '2026-12-26').previous.at(-1)).toBe('2026-12-19');
    const month = periodDays('month', '2026-12-26');
    expect(month.current[0]).toBe('2026-12-01');
    expect(month.previous[0]).toBe('2026-11-01');
    expect(month.previous.at(-1)).toBe('2026-11-26');
  });

  it('has no previous day when last month was shorter', () => {
    expect(periodDays('month', '2026-03-31').previous.at(-1)).toBeUndefined();
  });

  it('adds payment methods and chart buckets up to the same total', () => {
    for (const range of ['today', '7d', '30d', 'month'] as const) {
      const { total, methods, buckets } = collections(snapshot, range);
      expect(methods.upi + methods.cash + methods.card).toBe(total);
      expect(buckets.reduce((t, b) => t + b.paise, 0)).toBe(total);
      expect(total).toBeGreaterThan(0);
    }
    expect(collections(snapshot, '30d').total).toBeGreaterThan(collections(snapshot, '7d').total);
    expect(completedServices(snapshot, 'today').total).toBe(4);
  });

  it('gives no percentage when there is nothing to compare with', () => {
    expect(percentChange(500, 0)).toBeNull();
    expect(percentChange(150, 100)).toBe(50);
  });
});

describe('job card filtering and sorting', () => {
  const views = jobViews(snapshot);
  const sort = { key: 'amount', direction: 'desc' } as const;

  it('shows only vehicles in the workshop by default', () => {
    const rows = filterAndSort(views, 'active', '', sort);
    expect(rows.every((r) => r.job.status !== 'completed')).toBe(true);
    const amounts = rows.map((r) => r.estimatePaise);
    expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
  });

  it('filters by status and finds a registration typed with spaces', () => {
    expect(filterAndSort(views, 'ready', '', sort)).toHaveLength(3);
    const found = filterAndSort(views, 'active', 'ka 19 mc 4821', sort);
    expect(found.map((r) => r.customer.name)).toEqual(['Arjun Shetty']);
    expect(filterAndSort(views, 'active', 'no such vehicle', sort)).toEqual([]);
  });
});

describe('search', () => {
  it('finds a customer, their vehicle and job', () => {
    const results = searchRecords(snapshot, 'priya');
    expect(results.customers[0]?.name).toBe('Priya Rao');
    expect(results.vehicles[0]?.vehicle.model).toBe('Honda Activa 6G');
    expect(results.jobs[0]?.job.status).toBe('ready');
  });

  it('returns nothing for an empty query', () => {
    expect(searchRecords(snapshot, '   ')).toEqual({ jobs: [], vehicles: [], customers: [] });
  });
});

describe('a new garage', () => {
  it('has zero figures and nothing to do, without errors', () => {
    expect(isNewGarage(newGarageSnapshot)).toBe(true);
    expect(collections(newGarageSnapshot, '30d').total).toBe(0);
    expect(outstanding(newGarageSnapshot).paise).toBe(0);
    expect(tasks(newGarageSnapshot)).toEqual([]);
    expect(lowStock(newGarageSnapshot)).toEqual([]);
    expect(recentActivity(newGarageSnapshot)).toEqual([]);
    expect(searchRecords(newGarageSnapshot, 'priya').customers).toEqual([]);
  });

  it('lists urgent tasks first for the demo garage', () => {
    const urgency = tasks(snapshot).map((t) => Number(t.urgent));
    expect(urgency).toEqual([...urgency].sort((a, b) => b - a));
  });
});
