import {
  createVehicleSchema,
  normalizePhone,
  normalizeRegistration,
  vehicleSchema,
} from '@garageos/shared';
import { describe, expect, it } from 'vitest';
import { pageTitle } from '@/components/layout/nav-config';
import { plateText } from '@/components/shared/plate';

describe('phone numbers', () => {
  it.each(['9000012345', '90000 12345', '+91 90000-12345', '919000012345', '09000012345'])(
    'reads %s as the same mobile',
    (typed) => expect(normalizePhone(typed)).toBe('9000012345'),
  );
  it('keeps foreign numbers and refuses text', () => {
    expect(normalizePhone('+971 50 123 4567')).toBe('+971501234567');
    expect(normalizePhone('call me')).toBeNull();
    expect(normalizePhone('12345')).toBeNull();
  });
});

describe('registration numbers', () => {
  it.each(['KA19AB1234', 'KA 19 AB 1234', 'KA-19-AB-1234', 'ka19ab1234'])(
    'compares %s as KA19AB1234',
    (typed) => expect(normalizeRegistration(typed)).toBe('KA19AB1234'),
  );
  it('spaces standard plates and leaves unusual ones as entered', () => {
    expect(plateText('KA19AB1234')).toBe('KA 19 AB 1234');
    expect(plateText('22BH1234AA')).toBe('22 BH 1234 AA');
    expect(plateText('MEA 4567')).toBe('MEA 4567');
  });
});

describe('vehicle form rules', () => {
  const vehicle = {
    registrationNumber: 'KA19AB1234',
    manufacturer: 'Honda',
    model: 'Activa',
    vehicleType: 'scooter',
  };

  it('treats empty optional fields as absent', () => {
    expect(vehicleSchema.parse({ ...vehicle, manufacturingYear: '' }).manufacturingYear).toBeNull();
    const walkIn = { ...vehicle, requestId: crypto.randomUUID(), odometerKm: '' };
    const parsed = createVehicleSchema.parse({ ...walkIn, customerId: crypto.randomUUID() });
    expect(parsed.odometerKm).toBeNull();
    // Exactly one of an existing or a new customer is needed.
    expect(createVehicleSchema.safeParse(walkIn).success).toBe(false);
  });
});

describe('page titles', () => {
  it('names the section on record pages', () => {
    expect(pageTitle('/vehicles/abc/edit')).toBe('Vehicles');
    expect(pageTitle('/demo/customers')).toBe('Customers');
  });
});
