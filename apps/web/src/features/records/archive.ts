'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { messageOf } from '@/lib/api-client';
import { useGarageApi } from './api';

/** Archive or restore a customer or vehicle. The server explains any refusal. */
export function useArchive(kind: 'customers' | 'vehicles') {
  const api = useGarageApi();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      api.send('POST', `/${kind}/${id}/${archived ? 'archive' : 'restore'}`, z.unknown()),
    onSuccess: (_data, { archived }) => toast.success(archived ? 'Archived' : 'Restored'),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => api.refresh(),
  });
}
