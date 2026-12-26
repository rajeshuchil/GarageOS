/**
 * What the frontend knows about a garage. Demo data fills these shapes today; API responses
 * will fill them from Phase 4. Money is whole paise; days are "YYYY-MM-DD" in IST.
 */

export type JobStatus =
  | 'received'
  | 'inspection'
  | 'awaiting_approval'
  | 'in_progress'
  | 'quality_check'
  | 'ready'
  | 'completed';

export type PaymentMethod = 'upi' | 'cash' | 'card';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  area: string;
}

export interface Vehicle {
  id: string;
  customerId: string;
  model: string;
  kind: 'two-wheeler' | 'car';
  registration: string;
  odometerKm: number;
  nextServiceOn?: string;
}

export interface Mechanic {
  id: string;
  name: string;
}

export interface JobItem {
  label: string;
  kind: 'part' | 'labour';
  amountPaise: number;
}

export interface JobCard {
  id: string;
  number: string;
  vehicleId: string;
  mechanicId?: string;
  status: JobStatus;
  complaint: string;
  items: JobItem[];
  openedOn: string;
  promisedOn: string;
  /** The day the job entered its current status. */
  statusSince: string;
  completedOn?: string;
}

export interface Invoice {
  id: string;
  number: string;
  jobId: string;
  issuedOn: string;
  totalPaise: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  paidOn: string;
  hour: number;
  amountPaise: number;
  method: PaymentMethod;
}

export interface SparePart {
  id: string;
  name: string;
  sku: string;
  stock: number;
  minimum: number;
}

export interface StockEvent {
  id: string;
  partId: string;
  day: string;
  hour: number;
  added: number;
}

export interface GarageSnapshot {
  garage: { name: string; location: string; ownerName: string };
  today: string;
  nowHour: number;
  customers: Customer[];
  vehicles: Vehicle[];
  mechanics: Mechanic[];
  jobs: JobCard[];
  invoices: Invoice[];
  payments: Payment[];
  parts: SparePart[];
  stockEvents: StockEvent[];
}
