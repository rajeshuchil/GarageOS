// DEMONSTRATION DATA. Every person, vehicle and amount here is invented.
import type { Customer, JobItem, Mechanic, SparePart, Vehicle } from '@/features/garage/types';

export const DEMO_GARAGE = {
  name: 'Coastal Motors',
  location: 'Mangalore, Karnataka',
  ownerName: 'Rajesh Uchil',
};

/** A fixed "today", so every visit and every test sees the same numbers. */
export const DEMO_TODAY = '2026-12-26';
export const DEMO_HOUR = 17;

export const mechanics: Mechanic[] = [
  { id: 'm1', name: 'Santhosh Poojary' },
  { id: 'm2', name: 'Imran Sheikh' },
  { id: 'm3', name: 'Ganesh Naik' },
  { id: 'm4', name: 'Vinay D’Souza' },
];

// name, area, model, kind, registration, odometer, days until next service (optional)
type Row = [string, string, string, 'T' | 'C', string, number, number?];

const rows: Row[] = [
  ['Arjun Shetty', 'Kadri', 'Royal Enfield Classic 350', 'T', 'KA19MC4821', 18420],
  ['Priya Rao', 'Bejai', 'Honda Activa 6G', 'T', 'KA19HF2207', 12310],
  ['Kiran Kumar', 'Surathkal', 'Maruti Suzuki Swift', 'C', 'KA20MB7340', 46850],
  ['Sneha Pai', 'Kodialbail', 'TVS Jupiter', 'T', 'KA19EY5512', 9640],
  ['Mohammed Farhan', 'Bunder', 'Bajaj Pulsar 150', 'T', 'KA19HD8093', 27115],
  ['Deepak Hegde', 'Kankanady', 'Hyundai i20', 'C', 'KA19MK1184', 38200],
  ['Ananya Kamath', 'Falnir', 'Suzuki Access 125', 'T', 'KA19EX6630', 14980],
  ['Ramesh Bhat', 'Urwa', 'Yamaha R15', 'T', 'KA19HG3345', 8720],
  ['Fathima Zahra', 'Ullal', 'Honda Activa 6G', 'T', 'KA19EW9021', 21370],
  ['Nithin Salian', 'Derebail', 'Maruti Suzuki Baleno', 'C', 'KA19MJ4478', 31540],
  ['Shwetha Acharya', 'Kulshekar', 'TVS Jupiter', 'T', 'KA19EV1290', 17865],
  ['Joel Pinto', 'Bendur', 'Royal Enfield Hunter 350', 'T', 'KA19HH7756', 6410],
  ['Kavitha Suvarna', 'Attavar', 'Hyundai Grand i10', 'C', 'KA20ME5678', 52290],
  ['Prashanth Alva', 'Pumpwell', 'Hero Splendor Plus', 'T', 'KA19HB4102', 43180, 2],
  ['Meghana Shenoy', 'Balmatta', 'Honda Dio', 'T', 'KA19HE2964', 11050, 4],
  ['Abdul Rahman', 'Jeppu', 'Bajaj Pulsar NS200', 'T', 'KA19HC6618', 33720],
  ['Lavanya Nayak', 'Bondel', 'Maruti Suzuki WagonR', 'C', 'KA19MH9035', 61400, 6],
  ['Sachin Kotian', 'Padil', 'Yamaha FZ-S', 'T', 'KA19HA5571', 29480],
  ['Divya Prabhu', 'Mannagudda', 'Suzuki Burgman Street', 'T', 'KA19EZ3408', 7890],
  ['Rahul Menon', 'Valencia', 'Tata Nexon', 'C', 'KA19ML2231', 24760],
  ['Rajesh Uchil', 'Hampankatta', 'Honda City', 'C', 'KA19MD1010', 40120],
  ['Vidya Amin', 'Yeyyadi', 'TVS Ntorq 125', 'T', 'KA19HJ8847', 10230],
];

export const customers: Customer[] = rows.map(([name, area], index) => ({
  id: `c${index + 1}`,
  name,
  area: `${area}, Mangalore`,
  // Obviously fictional numbers.
  phone: `90000 ${String(10000 + index * 137).padStart(5, '0')}`,
}));

export function buildVehicles(addDays: (day: string, n: number) => string): Vehicle[] {
  return rows.map(([, , model, kind, registration, odometerKm, service], index) => ({
    id: `v${index + 1}`,
    customerId: `c${index + 1}`,
    model,
    kind: kind === 'C' ? 'car' : 'two-wheeler',
    registration,
    odometerKm,
    nextServiceOn: service === undefined ? undefined : addDays(DEMO_TODAY, service),
  }));
}

const part = (label: string, rupees: number): JobItem => ({
  label,
  kind: 'part',
  amountPaise: rupees * 100,
});
const labour = (label: string, rupees: number): JobItem => ({
  label,
  kind: 'labour',
  amountPaise: rupees * 100,
});

/** Typical jobs, used for past service history. */
export const serviceTemplates: Record<'two-wheeler' | 'car', [string, JobItem[]][]> = {
  'two-wheeler': [
    ['Periodic service', [part('Castrol engine oil', 420), labour('General service', 550)]],
    ['Brake noise', [part('Brake shoe set', 380), labour('Brake service', 250)]],
    [
      'Chain and sprocket wear',
      [part('Chain sprocket kit', 1450), labour('Fitting and adjustment', 300)],
    ],
    ['Starting trouble', [part('NGK spark plug', 160), labour('Electrical check', 300)]],
    [
      'Full service',
      [part('Engine oil and filters', 780), part('Brake pads', 520), labour('Full service', 900)],
    ],
    ['Battery replacement', [part('Battery 12V 5Ah', 1650), labour('Fitting', 100)]],
  ],
  car: [
    [
      'Periodic service',
      [part('Engine oil and oil filter', 2350), labour('General service', 1800)],
    ],
    ['AC not cooling', [part('Cabin filter and gas top-up', 1900), labour('AC service', 1200)]],
    ['Brake service', [part('Front brake pads', 2100), labour('Brake service', 800)]],
    ['Wheel alignment', [labour('Alignment and balancing', 1100)]],
    ['Clutch repair', [part('Clutch kit', 5400), labour('Clutch overhaul', 2600)]],
  ],
};

type ActiveRow = {
  vehicle: number;
  status:
    'received' | 'inspection' | 'awaiting_approval' | 'in_progress' | 'quality_check' | 'ready';
  mechanic?: string;
  complaint: string;
  items: JobItem[];
  opened: number; // days before today
  since: number; // days in the current status
  promised: number; // days from today
};

export const activeJobRows: ActiveRow[] = [
  {
    vehicle: 1,
    status: 'awaiting_approval',
    mechanic: 'm1',
    complaint: 'Engine noise at idle and oil seepage',
    items: [
      part('Timing chain kit', 2850),
      part('Gasket set', 640),
      labour('Engine top-end work', 1800),
    ],
    opened: 3,
    since: 2,
    promised: 1,
  },
  {
    vehicle: 2,
    status: 'ready',
    mechanic: 'm2',
    complaint: 'Periodic service',
    items: [
      part('Castrol engine oil', 420),
      part('Activa air filter', 260),
      labour('General service', 550),
    ],
    opened: 1,
    since: 0,
    promised: 0,
  },
  {
    vehicle: 3,
    status: 'in_progress',
    mechanic: 'm3',
    complaint: 'Clutch slipping under load',
    items: [part('Clutch kit', 5400), labour('Clutch overhaul', 2600)],
    opened: 2,
    since: 1,
    promised: 1,
  },
  {
    vehicle: 4,
    status: 'ready',
    mechanic: 'm4',
    complaint: 'Front brake weak',
    items: [part('Honda brake shoe set', 380), labour('Brake service', 250)],
    opened: 2,
    since: 1,
    promised: -1,
  },
  {
    vehicle: 5,
    status: 'in_progress',
    mechanic: 'm1',
    complaint: 'Chain noise and poor pickup',
    items: [part('Chain sprocket kit', 1450), labour('Fitting and tuning', 600)],
    opened: 1,
    since: 0,
    promised: 0,
  },
  {
    vehicle: 6,
    status: 'awaiting_approval',
    mechanic: 'm3',
    complaint: 'AC not cooling, unusual smell',
    items: [part('AC compressor', 8900), part('Cabin filter', 650), labour('AC repair', 2400)],
    opened: 2,
    since: 1,
    promised: 2,
  },
  {
    vehicle: 7,
    status: 'quality_check',
    mechanic: 'm2',
    complaint: 'Self-start not working',
    items: [part('Starter relay', 340), labour('Electrical repair', 450)],
    opened: 1,
    since: 0,
    promised: 0,
  },
  {
    vehicle: 8,
    status: 'inspection',
    mechanic: 'm4',
    complaint: 'Vibration above 60 km/h',
    items: [labour('Inspection', 250)],
    opened: 0,
    since: 0,
    promised: 1,
  },
  {
    vehicle: 9,
    status: 'received',
    complaint: 'Periodic service and horn not working',
    items: [part('Engine oil', 420), labour('General service', 550)],
    opened: 0,
    since: 0,
    promised: 1,
  },
  {
    vehicle: 10,
    status: 'in_progress',
    mechanic: 'm3',
    complaint: '40,000 km service',
    items: [
      part('Engine oil and filters', 3150),
      part('Brake fluid', 450),
      labour('Major service', 2800),
    ],
    opened: 1,
    since: 1,
    promised: 0,
  },
  {
    vehicle: 11,
    status: 'awaiting_approval',
    mechanic: 'm2',
    complaint: 'Rear tyre worn and suspension noise',
    items: [part('Rear tyre', 1650), part('Rear shock absorber', 1400), labour('Fitting', 350)],
    opened: 1,
    since: 0,
    promised: 1,
  },
  {
    vehicle: 12,
    status: 'received',
    complaint: 'First paid service',
    items: [part('Engine oil', 620), labour('General service', 650)],
    opened: 0,
    since: 0,
    promised: 1,
  },
  {
    vehicle: 13,
    status: 'ready',
    mechanic: 'm1',
    complaint: 'Wheel alignment and brake check',
    items: [labour('Alignment and balancing', 1100), labour('Brake check', 400)],
    opened: 1,
    since: 0,
    promised: 0,
  },
  {
    vehicle: 20,
    status: 'inspection',
    mechanic: 'm4',
    complaint: 'Warning light on dashboard',
    items: [labour('Diagnostic scan', 800)],
    opened: 0,
    since: 0,
    promised: 2,
  },
  {
    vehicle: 16,
    status: 'in_progress',
    mechanic: 'm2',
    complaint: 'Fork oil leak',
    items: [part('Fork seal set', 480), labour('Front fork service', 700)],
    opened: 1,
    since: 0,
    promised: 1,
  },
];

export const spareParts: SparePart[] = [
  { id: 'p1', name: 'Castrol Activ engine oil 1L', sku: 'OIL-CAS-1L', stock: 4, minimum: 12 },
  { id: 'p2', name: 'Honda brake shoe set', sku: 'BRK-HON-SH', stock: 2, minimum: 8 },
  { id: 'p3', name: 'Activa air filter', sku: 'FLT-ACT-AIR', stock: 0, minimum: 6 },
  { id: 'p4', name: 'NGK spark plug CPR8EA', sku: 'PLG-NGK-CPR8', stock: 9, minimum: 10 },
  { id: 'p5', name: 'Pulsar clutch cable', sku: 'CBL-BAJ-CL', stock: 11, minimum: 5 },
  { id: 'p6', name: 'Swift oil filter', sku: 'FLT-MAR-OIL', stock: 7, minimum: 4 },
  { id: 'p7', name: 'Battery 12V 5Ah', sku: 'BAT-12V-5A', stock: 6, minimum: 3 },
  { id: 'p8', name: 'Chain sprocket kit 150cc', sku: 'CHN-150-KIT', stock: 5, minimum: 3 },
];
