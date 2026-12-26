import { servicesHealthSchema } from '@garageos/shared';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';

/** Asks Express for the live status of every service. */
export function useSystemStatus() {
  return useQuery({
    queryKey: ['system-status'],
    queryFn: ({ signal }) => apiGet('/health/services', servicesHealthSchema, signal),
    // Show a failure at once; the screen has its own "Check again" button.
    retry: false,
    staleTime: 0,
  });
}
