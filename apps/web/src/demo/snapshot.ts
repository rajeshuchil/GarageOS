// Builds one consistent demo garage. Invoices and payments come from the job cards, so
// totals on different parts of the screen always agree. Never used with real records.
import type {
  GarageSnapshot,
  Invoice,
  JobCard,
  Payment,
  PaymentMethod,
} from '@/features/garage/types';
import { addDays } from '@/lib/format';
import {
  activeJobRows,
  buildVehicles,
  customers,
  DEMO_GARAGE,
  DEMO_HOUR,
  DEMO_TODAY,
  mechanics,
  serviceTemplates,
  spareParts,
} from './records';

const HISTORY_DAYS = 75;

/** A small repeatable random generator (mulberry32): the same seed gives the same history. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const total = (items: { amountPaise: number }[]) =>
  items.reduce((sum, item) => sum + item.amountPaise, 0);

function buildDemoSnapshot(): GarageSnapshot {
  const random = seeded(19);
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!;
  const vehicles = buildVehicles(addDays);
  const jobs: JobCard[] = [];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  let jobNumber = 801;

  const pay = (invoiceId: string, paidOn: string, hour: number, amountPaise: number) => {
    const roll = random();
    const method: PaymentMethod = roll < 0.58 ? 'upi' : roll < 0.86 ? 'cash' : 'card';
    payments.push({
      id: `pay${payments.length + 1}`,
      invoiceId,
      paidOn,
      hour,
      amountPaise,
      method,
    });
  };

  for (let ago = HISTORY_DAYS; ago >= 0; ago--) {
    const day = addDays(DEMO_TODAY, -ago);
    const sunday = new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
    const count = ago === 0 ? 4 : sunday ? Math.floor(random() * 2) : 2 + Math.floor(random() * 4);

    for (let index = 0; index < count; index++) {
      const vehicle = pick(vehicles);
      const [complaint, items] = pick(serviceTemplates[vehicle.kind]);
      const id = `j${jobNumber}`;
      jobs.push({
        id,
        number: `JC-${String(jobNumber).padStart(4, '0')}`,
        vehicleId: vehicle.id,
        mechanicId: pick(mechanics).id,
        status: 'completed',
        complaint,
        items,
        openedOn: addDays(day, -Math.floor(random() * 2)),
        promisedOn: day,
        statusSince: day,
        completedOn: day,
      });

      const invoice: Invoice = {
        id: `i${jobNumber}`,
        number: `INV-${String(jobNumber - 400).padStart(4, '0')}`,
        jobId: id,
        issuedOn: day,
        totalPaise: total(items),
      };
      invoices.push(invoice);
      jobNumber++;

      // Today's visits are spread through the day; a few recent bills are still unpaid.
      const hour = ago === 0 ? [10, 12, 14, 16][index]! : 10 + Math.floor(random() * 9);
      const slot = jobNumber % 11;
      if (ago > 0 && ago <= 24 && slot === 0) continue; // nothing paid yet
      if (ago <= 24 && slot === 5) {
        pay(invoice.id, day, hour, Math.round(invoice.totalPaise / 200) * 100); // part payment
      } else {
        pay(invoice.id, day, hour, invoice.totalPaise);
      }
    }
  }

  for (const row of activeJobRows) {
    jobs.push({
      id: `j${jobNumber}`,
      number: `JC-${String(jobNumber).padStart(4, '0')}`,
      vehicleId: `v${row.vehicle}`,
      mechanicId: row.mechanic,
      status: row.status,
      complaint: row.complaint,
      items: row.items,
      openedOn: addDays(DEMO_TODAY, -row.opened),
      promisedOn: addDays(DEMO_TODAY, row.promised),
      statusSince: addDays(DEMO_TODAY, -row.since),
    });
    jobNumber++;
  }

  return {
    garage: DEMO_GARAGE,
    today: DEMO_TODAY,
    nowHour: DEMO_HOUR,
    customers,
    vehicles,
    mechanics,
    jobs,
    invoices,
    payments,
    parts: spareParts,
    stockEvents: [
      { id: 's1', partId: 'p7', day: DEMO_TODAY, hour: 11, added: 4 },
      { id: 's2', partId: 'p8', day: addDays(DEMO_TODAY, -1), hour: 15, added: 3 },
    ],
  };
}

export const demoSnapshot = buildDemoSnapshot();

/** What a garage looks like just after it registers. */
export const newGarageSnapshot: GarageSnapshot = {
  garage: { name: 'Your new garage', location: 'Not set yet', ownerName: DEMO_GARAGE.ownerName },
  today: DEMO_TODAY,
  nowHour: DEMO_HOUR,
  customers: [],
  vehicles: [],
  mechanics: [],
  jobs: [],
  invoices: [],
  payments: [],
  parts: [],
  stockEvents: [],
};
