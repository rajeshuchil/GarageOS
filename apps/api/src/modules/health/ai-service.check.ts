import { z } from 'zod';
import type { HealthCheck } from './health.service';

// Checking the service name avoids mistaking another program on the same port for ours.
const aiHealthSchema = z.object({ status: z.literal('ok'), service: z.literal('garageos-ai') });

export function createAiServiceCheck(baseUrl: string): HealthCheck {
  return async () => {
    const response = await fetch(new URL('/health', baseUrl), {
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`AI service answered with status ${response.status}`);
    aiHealthSchema.parse(await response.json());
  };
}
