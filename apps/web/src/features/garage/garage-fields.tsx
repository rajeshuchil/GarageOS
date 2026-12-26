'use client';

import { BUSINESS_TYPES, type GarageInput } from '@garageos/shared';
import type { UseFormReturn } from 'react-hook-form';
import { Field, Input, Select } from '@/components/ui/field';

const STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const EMPTY_GARAGE: GarageInput = {
  name: '',
  businessType: '' as GarageInput['businessType'],
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pinCode: '',
  description: '',
  gstin: '',
};

// Both forms hold these fields; onboarding holds one more, which is not shown.
type Form = UseFormReturn<GarageInput, unknown, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function bind(form: Form, name: keyof GarageInput, hint?: boolean) {
  const error = form.formState.errors[name]?.message;
  return {
    field: { id: name, error },
    control: {
      id: name,
      'aria-invalid': !!error,
      'aria-describedby': error || hint ? `${name}-message` : undefined,
      ...form.register(name),
    },
  };
}

export function BasicFields({ form }: { form: Form }) {
  const name = bind(form, 'name');
  const type = bind(form, 'businessType');
  const phone = bind(form, 'phone');
  return (
    <>
      <Field {...name.field} label="Garage name">
        <Input autoComplete="organization" {...name.control} />
      </Field>
      <Field {...type.field} label="Type of garage">
        <Select {...type.control}>
          <option value="">Choose one</option>
          {BUSINESS_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field {...phone.field} label="Contact mobile number">
        <Input type="tel" inputMode="tel" autoComplete="tel" {...phone.control} />
      </Field>
    </>
  );
}

export function LocationFields({ form }: { form: Form }) {
  const address = bind(form, 'address');
  const city = bind(form, 'city');
  const state = bind(form, 'state');
  const pin = bind(form, 'pinCode');
  const email = bind(form, 'email');
  return (
    <>
      <Field {...address.field} label="Address">
        <Input autoComplete="street-address" {...address.control} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field {...city.field} label="City">
          <Input autoComplete="address-level2" {...city.control} />
        </Field>
        <Field {...pin.field} label="PIN code">
          <Input inputMode="numeric" maxLength={6} autoComplete="postal-code" {...pin.control} />
        </Field>
      </div>
      <Field {...state.field} label="State">
        <Select autoComplete="address-level1" {...state.control}>
          <option value="">Choose one</option>
          {STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Field>
      <Field {...email.field} label="Contact email">
        <Input type="email" autoComplete="email" {...email.control} />
      </Field>
    </>
  );
}

export function ExtraFields({ form }: { form: Form }) {
  const description = bind(form, 'description');
  const gstin = bind(form, 'gstin', true);
  return (
    <>
      <Field {...description.field} label="Description (optional)">
        <Input {...description.control} />
      </Field>
      <Field {...gstin.field} label="GSTIN (optional)" hint="Leave empty if you have none.">
        <Input maxLength={15} {...gstin.control} />
      </Field>
    </>
  );
}
