import { z } from 'zod';

export const serviceStatusSchema = z.enum(['up', 'down']);
export type ServiceStatus = z.infer<typeof serviceStatusSchema>;

/** GET /api/v1/health */
export const livenessSchema = z.object({
  status: z.literal('ok'),
  uptimeSeconds: z.number(),
});
export type Liveness = z.infer<typeof livenessSchema>;

/** GET /api/v1/health/ready */
export const readinessSchema = z.object({
  status: z.literal('ready'),
  checks: z.object({ database: serviceStatusSchema }),
});
export type Readiness = z.infer<typeof readinessSchema>;

/** GET /api/v1/health/services */
export const servicesHealthSchema = z.object({
  environment: z.enum(['development', 'test', 'production']),
  services: z.object({
    api: serviceStatusSchema,
    database: serviceStatusSchema,
    ai: serviceStatusSchema,
  }),
});
export type ServicesHealth = z.infer<typeof servicesHealthSchema>;
