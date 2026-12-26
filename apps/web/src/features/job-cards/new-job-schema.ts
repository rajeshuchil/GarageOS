import { z } from 'zod';

/** Rules for the new job card form. Phase 5 moves these to packages/shared for the API too. */
export const newJobSchema = (today: string) =>
  z.object({
    vehicleId: z.string().min(1, 'Choose the vehicle that came in'),
    odometerKm: z
      .string()
      .regex(/^\d{1,7}$/, 'Enter the reading in kilometres, digits only, for example 18420'),
    complaint: z
      .string()
      .trim()
      .min(10, 'Describe the problem in at least 10 characters')
      .max(500, 'Keep this under 500 characters'),
    promisedOn: z
      .string()
      .min(1, 'Choose when the vehicle should be ready')
      .refine((day) => day >= today, 'The delivery date cannot be in the past'),
    mechanicId: z.string(),
  });

export type NewJob = z.infer<ReturnType<typeof newJobSchema>>;
