/** Customers, vehicles and odometer readings: one set of rules for the website and the API. */
import { z } from 'zod';
import { emailSchema, nameSchema } from './garage';

export const VEHICLE_TYPES = [
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'scooter', label: 'Scooter' },
  { value: 'car', label: 'Car' },
  { value: 'suv', label: 'SUV' },
  { value: 'commercial', label: 'Commercial vehicle' },
  { value: 'electric_two_wheeler', label: 'Electric two-wheeler' },
  { value: 'other', label: 'Other' },
] as const;

export const FUEL_TYPES = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'electric', label: 'Electric' },
  { value: 'cng', label: 'CNG' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'other', label: 'Other' },
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number]['value'];
export type FuelType = (typeof FUEL_TYPES)[number]['value'];
const vehicleTypeValues = VEHICLE_TYPES.map((t) => t.value);
const fuelTypeValues = FUEL_TYPES.map((t) => t.value);

export const MAX_ODOMETER_KM = 9_999_999;

/**
 * One spelling per phone number, so the same number is found however it was typed.
 * Indian mobiles become ten digits ("+91 90000-12345" -> "9000012345"); other numbers keep
 * their digits and any leading "+". Returns null when it is not a phone number.
 */
export function normalizePhone(value: string) {
  const cleaned = value.replace(/[\s().-]/g, '');
  const indian = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(cleaned);
  if (indian) return indian[1]!;
  return /^\+?\d{8,15}$/.test(cleaned) ? cleaned : null;
}

/** "ka-19 ab 1234" -> "KA19AB1234". Deliberately loose: old and special plates must fit. */
export const normalizeRegistration = (value: string) =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, '');

const isRegistration = (value: string) =>
  /^[A-Za-z0-9 .-]+$/.test(value) && /^(?=.*\d)[A-Z0-9]{4,15}$/.test(normalizeRegistration(value));

const text = (max: number) =>
  z.string().trim().max(max, `Keep this under ${max} characters`).default('');
const required = (message: string, max: number) =>
  z.string().trim().min(1, message).max(max, `Keep this under ${max} characters`);

const phone = z
  .string()
  .trim()
  .max(20, 'This number is too long')
  .refine((v) => normalizePhone(v) !== null, 'Enter a phone number, for example 9000012345');
const optionalPhone = z
  .string()
  .trim()
  .max(20, 'This number is too long')
  .refine((v) => v === '' || normalizePhone(v) !== null, 'Enter a phone number, or leave it empty')
  .default('');

export const customerSchema = z.object({
  fullName: nameSchema,
  phone,
  alternatePhone: optionalPhone,
  email: z.union([z.literal(''), emailSchema]).default(''),
  address: text(200),
  city: text(60),
  state: text(60),
  postalCode: z
    .string()
    .trim()
    .regex(/^([1-9]\d{5})?$/, 'A PIN code has 6 digits')
    .default(''),
  notes: text(1000),
});
export type CustomerInput = z.input<typeof customerSchema>;

/**
 * `requestId` is made once per form, so sending it twice creates one record.
 * `allowSharedPhone` is the person saying "I saw the match, this is somebody else".
 */
export const createCustomerSchema = customerSchema.extend({
  requestId: z.uuid(),
  allowSharedPhone: z.boolean().default(false),
});
export const updateCustomerSchema = customerSchema.extend({
  allowSharedPhone: z.boolean().default(false),
});

const year = z
  .union([z.literal(''), z.null(), z.coerce.number().int()])
  .transform((v) => (v === '' || v === null ? null : v))
  .refine(
    (v) => v === null || (v >= 1900 && v <= new Date().getFullYear() + 1),
    'Enter a year, for example 2022',
  )
  .default(null);

const odometerKm = z.coerce
  .number({ error: 'Enter the reading in kilometres' })
  .int('Use whole kilometres')
  .min(0, 'A reading cannot be negative')
  .max(MAX_ODOMETER_KM, 'This reading is too large');

export const vehicleSchema = z.object({
  registrationNumber: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isRegistration, 'Enter the registration number, for example KA19AB1234'),
  manufacturer: required('Enter the manufacturer', 60),
  model: required('Enter the model', 60),
  variant: text(60),
  vehicleType: z.enum(vehicleTypeValues, 'Choose the vehicle type'),
  fuelType: z.enum(fuelTypeValues, 'Choose the fuel type').default('petrol'),
  manufacturingYear: year,
  colour: text(30),
  chassisNumber: text(30),
  engineNumber: text(30),
  notes: text(1000),
});
export type VehicleInput = z.input<typeof vehicleSchema>;

/** A vehicle for an existing customer (`customerId`) or for a new one (`customer`). */
export const createVehicleSchema = vehicleSchema
  .extend({
    requestId: z.uuid(),
    customerId: z.uuid().optional(),
    customer: customerSchema.extend({ allowSharedPhone: z.boolean().default(false) }).optional(),
    odometerKm: z
      .union([z.literal(''), z.null(), odometerKm])
      .transform((v) => (v === '' ? null : v))
      .default(null),
  })
  .refine((v) => !!v.customerId !== !!v.customer, {
    path: ['customerId'],
    message: 'Choose a customer, or add a new one',
  });

export const updateVehicleSchema = vehicleSchema.extend({ customerId: z.uuid() });

const calendarDay = z.iso.date('Choose a date');

export const odometerSchema = z.object({
  readingKm: odometerKm,
  /** The day the reading was taken, if not today. */
  readOn: calendarDay.optional(),
  notes: text(300),
});
export type OdometerInput = z.input<typeof odometerSchema>;

export const voidReadingSchema = z.object({
  reason: z.string().trim().min(3, 'Say what was wrong').max(200),
});

export const PAGE_SIZE = 20;

const listQuery = {
  q: z.string().trim().max(80).default(''),
  status: z.enum(['active', 'archived']).default('active'),
  direction: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(PAGE_SIZE),
};

export const customerListQuerySchema = z.object({
  ...listQuery,
  sort: z.enum(['createdAt', 'name']).default('createdAt'),
});

export const vehicleListQuerySchema = z.object({
  ...listQuery,
  sort: z.enum(['createdAt', 'registration', 'model']).default('createdAt'),
  manufacturer: z.string().trim().max(60).default(''),
  vehicleType: z.union([z.literal(''), z.enum(vehicleTypeValues)]).default(''),
  fuelType: z.union([z.literal(''), z.enum(fuelTypeValues)]).default(''),
});

export const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(80) });
export const phoneQuerySchema = z.object({
  phone: z.string().trim().max(20),
  excludeId: z.uuid().optional(),
});

// What the API sends back.

const archivedAt = z.string().nullable();

export const customerSummarySchema = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string(),
  email: z.string(),
  city: z.string(),
  vehicleCount: z.number(),
  createdAt: z.string(),
  archivedAt,
});
export type CustomerSummary = z.infer<typeof customerSummarySchema>;

export const customerDetailSchema = customerSummarySchema.extend({
  alternatePhone: z.string(),
  address: z.string(),
  state: z.string(),
  postalCode: z.string(),
  notes: z.string(),
});
export type CustomerDetail = z.infer<typeof customerDetailSchema>;

export const vehicleSummarySchema = z.object({
  id: z.string(),
  registrationNumber: z.string(),
  manufacturer: z.string(),
  model: z.string(),
  variant: z.string(),
  vehicleType: z.enum(vehicleTypeValues),
  customerId: z.string(),
  customerName: z.string(),
  customerPhone: z.string(),
  latestOdometerKm: z.number().nullable(),
  createdAt: z.string(),
  archivedAt,
});
export type VehicleSummary = z.infer<typeof vehicleSummarySchema>;

export const vehicleDetailSchema = vehicleSummarySchema.extend({
  fuelType: z.enum(fuelTypeValues),
  manufacturingYear: z.number().nullable(),
  colour: z.string(),
  chassisNumber: z.string(),
  engineNumber: z.string(),
  notes: z.string(),
});
export type VehicleDetail = z.infer<typeof vehicleDetailSchema>;

export const odometerReadingSchema = z.object({
  id: z.string(),
  readingKm: z.number(),
  recordedAt: z.string(),
  recordedByName: z.string().nullable(),
  source: z.enum(['initial', 'manual', 'job_card']),
  notes: z.string(),
  voidedAt: z.string().nullable(),
  voidReason: z.string(),
});
export type OdometerReading = z.infer<typeof odometerReadingSchema>;
export const odometerListSchema = z.array(odometerReadingSchema);

const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.number(), page: z.number(), pageSize: z.number() });

export const customerPageSchema = page(customerSummarySchema);
export const vehiclePageSchema = page(vehicleSummarySchema).extend({
  /** Every manufacturer in this garage, for the filter. */
  manufacturers: z.array(z.string()),
});

export const searchResultSchema = z.object({
  customers: z.array(customerSummarySchema),
  vehicles: z.array(vehicleSummarySchema),
});

export const recordsSummarySchema = z.object({
  customers: z.number(),
  vehicles: z.number(),
  recentCustomers: z.array(customerSummarySchema),
  recentVehicles: z.array(vehicleSummarySchema),
});

export const createdSchema = z.object({ id: z.string() });
