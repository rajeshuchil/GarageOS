'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { z } from 'zod';
import { useGarage } from '@/features/garage/garage-provider';
import { apiGet, apiSend } from '@/lib/api-client';

/**
 * Data of the signed-in garage. The garage ID starts every cache key, so one garage's records
 * can never be shown for another, and `refresh` reloads everything after a change.
 */
export function useGarageApi() {
  const { me } = useGarage();
  const garageId = me!.activeGarageId!;
  const base = `/garages/${garageId}`;
  const queryClient = useQueryClient();
  return {
    garageId,
    get: <T extends z.ZodType>(path: string, schema: T, signal?: AbortSignal) =>
      apiGet(base + path, schema, signal),
    send: <T extends z.ZodType>(
      method: 'POST' | 'PATCH',
      path: string,
      schema: T,
      body?: unknown,
    ) => apiSend(method, base + path, schema, body),
    refresh: () => queryClient.invalidateQueries({ queryKey: ['garage', garageId] }),
  };
}

/** Loads one address of this garage's API. */
export function useRecord<T extends z.ZodType>(path: string, schema: T, enabled = true) {
  const api = useGarageApi();
  return useQuery({
    queryKey: ['garage', api.garageId, path],
    queryFn: ({ signal }) => api.get(path, schema, signal),
    enabled,
  });
}

/** The value, once it has stopped changing for a moment, so typing does not call per key. */
export function useDebounced<T>(value: T, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
