'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { jobDetailSchema, type JobMove, type JobSummary } from '@garageos/shared';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { useGarageApi } from '@/features/records/api';
import { messageOf } from '@/lib/api-client';

/**
 * One change to a job card. Whether it succeeds or not, the garage's data is reloaded, so the
 * screen never keeps showing something the server refused.
 */
export function useJobChange(jobId: string, done?: string) {
  const api = useGarageApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      path = '',
      method = 'POST',
      body,
    }: {
      path?: string;
      method?: 'POST' | 'PATCH';
      body: object;
    }) => api.send(method, `/job-cards/${jobId}${path}`, jobDetailSchema, body),
    onSuccess: (job) => {
      // The reply is the whole card. Showing it at once means the next change carries its
      // version, instead of being refused as out of date while the page reloads.
      queryClient.setQueryData(['garage', api.garageId, `/job-cards/${jobId}`], job);
      if (done) toast.success(done);
    },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => api.refresh(),
  });
}

/** Moves that are recorded at once; the others ask for a reason or a confirmation first. */
export const needsDialog = (move: JobMove) => move.needsReason || move.to === 'delivered';

type Job = Pick<JobSummary, 'id' | 'number' | 'version'>;

export function MoveDialog({
  job,
  move,
  onClose,
}: {
  job: Job;
  move: JobMove | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!move} onOpenChange={(open) => !open && onClose()}>
      <DialogContent hideClose className="top-[20dvh] max-w-sm p-5">
        {move && <MoveForm job={job} move={move} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function MoveForm({ job, move, onClose }: { job: Job; move: JobMove; onClose: () => void }) {
  const change = useJobChange(job.id);
  const [reason, setReason] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    change.mutate(
      { path: '/transition', body: { version: job.version, to: move.to, reason } },
      { onSuccess: onClose },
    );
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <DialogTitle className="font-semibold">
        {move.label}: {job.number}
      </DialogTitle>
      <DialogDescription className="text-muted-foreground text-sm">
        {move.to === 'delivered'
          ? 'Confirm the customer has the vehicle. The job card is then closed for good.'
          : move.to === 'cancelled'
            ? 'The card is closed and kept in history.'
            : 'The reason is kept in the job’s history.'}
      </DialogDescription>
      {move.needsReason && (
        <Field id="moveReason" label="Reason">
          <Input
            id="moveReason"
            autoComplete="off"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Keep as it is
        </Button>
        <Button
          type="submit"
          variant={move.to === 'cancelled' ? 'destructive' : 'default'}
          disabled={change.isPending || (move.needsReason && reason.trim().length < 3)}
        >
          {move.label}
        </Button>
      </div>
    </form>
  );
}
