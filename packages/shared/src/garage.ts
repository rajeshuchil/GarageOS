import { z } from 'zod';
import { ROLES } from './roles';

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Enter at least 2 characters')
  .max(80, 'Keep this under 80 characters');

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter an email address like name@example.com').max(254));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`);

export const BUSINESS_TYPES = [
  { value: 'two_wheeler', label: 'Two-wheeler workshop' },
  { value: 'car', label: 'Car service centre' },
  { value: 'multi_brand', label: 'Multi-brand garage' },
  { value: 'two_and_four', label: 'Two-wheeler and car workshop' },
  { value: 'other', label: 'Other' },
] as const;
const businessTypeValues = BUSINESS_TYPES.map((type) => type.value);

/** Indian mobile numbers: ten digits starting 6 to 9. "+91" and spaces are accepted and removed. */
const mobileSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, '').replace(/^(\+91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number, for example 9000012345'));

const optionalText = (max: number) =>
  z.string().trim().max(max, `Keep this under ${max} characters`).default('');

export const garageSchema = z.object({
  name: nameSchema,
  businessType: z.enum(businessTypeValues, 'Choose the type of garage'),
  phone: mobileSchema,
  email: emailSchema,
  address: z
    .string()
    .trim()
    .min(5, 'Enter the street address')
    .max(200, 'Keep this under 200 characters'),
  city: z.string().trim().min(2, 'Enter the city').max(60),
  state: z.string().trim().min(2, 'Choose the state').max(60),
  pinCode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'A PIN code has 6 digits, for example 575001'),
  description: optionalText(500),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])?$/, 'A GSTIN has 15 characters')
    .default(''),
});
export type GarageInput = z.input<typeof garageSchema>;

/** `requestId` is made once per onboarding form, so sending it twice creates one garage. */
export const createGarageSchema = garageSchema.extend({ requestId: z.uuid() });

export const inviteSchema = z.object({
  email: emailSchema,
  role: z.enum(['manager', 'mechanic'], 'Choose a role'),
});

export const roleChangeSchema = z.object({ role: z.enum(ROLES) });

export const activeGarageSchema = z.object({ garageId: z.uuid() });

const membershipSchema = z.object({
  garageId: z.string(),
  name: z.string(),
  city: z.string(),
  state: z.string(),
  role: z.enum(ROLES),
});
export type Membership = z.infer<typeof membershipSchema>;

/** GET /api/v1/me */
export const meSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    emailVerified: z.boolean(),
  }),
  memberships: z.array(membershipSchema),
  /** The garage to show. Null when the person has not joined or created one. */
  activeGarageId: z.string().nullable(),
});
export type Me = z.infer<typeof meSchema>;

/** GET /api/v1/garages/:garageId */
export const garageDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  businessType: z.enum(businessTypeValues),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  pinCode: z.string(),
  description: z.string(),
  gstin: z.string(),
  currency: z.string(),
  timezone: z.string(),
});
export type GarageDetail = z.infer<typeof garageDetailSchema>;

/** GET /api/v1/garages/:garageId/team */
export const teamSchema = z.object({
  members: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      name: z.string(),
      email: z.string(),
      role: z.enum(ROLES),
      joinedAt: z.string(),
    }),
  ),
  invitations: z.array(
    z.object({
      // The secret in the invitation link. Sent only to people who may cancel invitations.
      id: z.string().optional(),
      email: z.string(),
      role: z.enum(ROLES),
      expiresAt: z.string(),
      expired: z.boolean(),
    }),
  ),
});
export type Team = z.infer<typeof teamSchema>;

/** GET /api/v1/garages/:garageId/activity */
export const activityListSchema = z.array(
  z.object({
    id: z.string(),
    type: z.string(),
    actorName: z.string().nullable(),
    createdAt: z.string(),
  }),
);

/** GET /api/v1/invitations/:id (what the person holding the link may see) */
export const invitationViewSchema = z.object({
  id: z.string(),
  garageName: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  state: z.enum(['pending', 'expired', 'used', 'cancelled']),
});
export type InvitationView = z.infer<typeof invitationViewSchema>;
