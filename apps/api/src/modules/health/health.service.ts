import type { ServiceStatus } from '@garageos/shared';
import type { Logger } from '../../lib/logger';

/** A check resolves when the dependency works and throws when it does not. */
export type HealthCheck = () => Promise<unknown>;

export interface HealthChecks {
  database: HealthCheck;
  ai: HealthCheck;
}

const CHECK_TIMEOUT_MS = 3_000;

/** Runs a check with a time limit and reports only "up" or "down". */
export async function getStatus(
  name: keyof HealthChecks,
  check: HealthCheck,
  logger: Logger,
  timeoutMs = CHECK_TIMEOUT_MS,
): Promise<ServiceStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${timeoutMs} ms`)), timeoutMs);
  });

  try {
    await Promise.race([check(), timeout]);
    return 'up';
  } catch (error) {
    // The reason stays in the server log. It may contain hostnames or ports.
    logger.warn({ dependency: name, err: error }, 'Dependency check failed');
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}
