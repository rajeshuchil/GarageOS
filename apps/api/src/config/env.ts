import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

/** An origin is only scheme, host and port: no path and no wildcard. */
const isOrigin = (value: string) =>
  /^https?:/.test(value) && URL.canParse(value) && new URL(value).origin === value;

const originList = z
  .string()
  .transform((value) => value.split(',').map((origin) => origin.trim()))
  .pipe(
    z.array(z.string().refine(isOrigin, 'Must look like http://localhost:3000, without a path')),
  );

const origin = z.string().refine(isOrigin, 'Must look like http://localhost:3000, without a path');

const envObject = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** 127.0.0.1 accepts connections from this computer only. Hosting usually needs 0.0.0.0. */
  API_HOST: z.string().min(1).default('127.0.0.1'),
  API_PORT: port.default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  CORS_ORIGINS: originList,
  AI_SERVICE_URL: z.url({ protocol: /^https?$/ }),
  /** Signs session cookies. Create one with: pnpm setup:secrets */
  BETTER_AUTH_SECRET: z.string().min(32, 'Missing or too short. Run: pnpm setup:secrets'),
  /** The website address people use. Email links point here. */
  BETTER_AUTH_URL: origin.default('http://localhost:3000'),
  AUTH_RATE_LIMIT: z.enum(['on', 'off']).default('on'),
});

const envSchema = envObject.refine(
  (env) => env.NODE_ENV !== 'production' || env.AUTH_RATE_LIMIT === 'on',
  { path: ['AUTH_RATE_LIMIT'], message: 'Rate limiting cannot be turned off in production' },
);

export type Env = z.infer<typeof envSchema>;

/**
 * Checks all settings once, at startup, so a mistake is reported immediately.
 * The error names the wrong variables but never prints their values, which may be secret.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
  }
  return result.data;
}
