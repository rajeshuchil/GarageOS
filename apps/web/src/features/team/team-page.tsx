'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  activityListSchema,
  inviteSchema,
  ROLE_LABEL,
  ROLES,
  teamSchema,
  type Role,
  type Team,
} from '@garageos/shared';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Panel } from '@/components/shared/panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { Skeleton } from '@/components/ui/skeleton';
import { useGarage } from '@/features/garage/garage-provider';
import { apiGet, apiSend, messageOf } from '@/lib/api-client';
import { formatDate } from '@/lib/format';

type Member = Team['members'][number];
const day = (iso: string) => formatDate(iso.slice(0, 10));

export function TeamPage() {
  const { me, can } = useGarage();
  const garageId = me!.activeGarageId!;
  const manage = can('team:manage');
  const queryClient = useQueryClient();
  const base = `/garages/${garageId}`;
  // The garage is part of the key, so one garage's team can never be shown for another.
  const key = ['garage', garageId, 'team'];
  const team = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => apiGet(`${base}/team`, teamSchema, signal),
  });
  const activity = useQuery({
    queryKey: ['garage', garageId, 'activity'],
    queryFn: ({ signal }) => apiGet(`${base}/activity`, activityListSchema, signal),
    enabled: can('activity:view'),
  });
  const [removing, setRemoving] = useState<Member | null>(null);

  const change = useMutation({
    mutationFn: (action: {
      method: 'PATCH' | 'DELETE';
      path: string;
      body?: object;
      done: string;
    }) => apiSend(action.method, base + action.path, z.unknown(), action.body),
    onSuccess: (_data, action) => toast.success(action.done),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: async (_data, _error, action) => {
      // Changing your own role changes what this page and the menu may show.
      const self = team.data?.members.find((m) => action.path.endsWith(m.id));
      if (self?.userId === me!.user.id && !_error) return window.location.reload();
      await queryClient.invalidateQueries({ queryKey: ['garage', garageId] });
    },
  });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PageHeader
        title="Team"
        description="The people who work in your garage and what each may do."
      />
      {team.isPending ? (
        <Skeleton className="h-40" />
      ) : team.isError ? (
        <ErrorState title="The team could not be loaded" onRetry={() => void team.refetch()}>
          {messageOf(team.error)}
        </ErrorState>
      ) : (
        <>
          {manage && <InviteForm base={base} queryKey={key} />}
          <Panel title="Members" description={`${team.data.members.length} with access`}>
            <ul className="divide-y">
              {team.data.members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                >
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="truncate text-sm font-medium">
                      {member.name}
                      {member.userId === me!.user.id && (
                        <span className="text-muted-foreground font-normal"> (you)</span>
                      )}
                    </p>
                    <p className="text-muted-foreground truncate text-[13px]">{member.email}</p>
                  </div>
                  <p className="text-muted-foreground text-[13px]">
                    Active since {day(member.joinedAt)}
                  </p>
                  {manage ? (
                    <div className="flex items-center gap-2">
                      <Select
                        aria-label={`Role of ${member.name}`}
                        className="h-9 w-36"
                        value={member.role}
                        disabled={change.isPending}
                        onChange={(event) =>
                          change.mutate({
                            method: 'PATCH',
                            path: `/members/${member.id}`,
                            body: { role: event.target.value as Role },
                            done: `${member.name}’s role was changed`,
                          })
                        }
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABEL[role]}
                          </option>
                        ))}
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Remove ${member.name}`}
                        onClick={() => setRemoving(member)}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <p className="w-24 text-sm font-medium">{ROLE_LABEL[member.role]}</p>
                  )}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Pending invitations" description="Each link works for 48 hours">
            {team.data.invitations.length === 0 ? (
              <p className="text-muted-foreground px-4 py-5 text-sm">No invitations are waiting.</p>
            ) : (
              <ul className="divide-y">
                {team.data.invitations.map((invitation) => (
                  <li
                    key={invitation.id ?? invitation.email}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="truncate text-sm font-medium">{invitation.email}</p>
                      <p className="text-muted-foreground text-[13px]">
                        {ROLE_LABEL[invitation.role]} ·{' '}
                        {invitation.expired ? (
                          <span className="text-destructive font-medium">Expired</span>
                        ) : (
                          `Waiting, expires ${day(invitation.expiresAt)}`
                        )}
                      </p>
                    </div>
                    {manage && (
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Cancel invitation for ${invitation.email}`}
                        disabled={change.isPending}
                        onClick={() =>
                          change.mutate({
                            method: 'DELETE',
                            path: `/invitations/${invitation.id}`,
                            done: 'Invitation cancelled',
                          })
                        }
                      >
                        Cancel
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {activity.data && (
            <Panel title="Recent changes" description="Only owners see this">
              <ul className="divide-y text-sm">
                {activity.data.map((event) => (
                  <li key={event.id} className="flex justify-between gap-4 px-4 py-2">
                    <span>
                      {event.actorName ?? 'Someone'} {EVENTS[event.type] ?? event.type}
                    </span>
                    <span className="text-muted-foreground shrink-0">{day(event.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}

      <Dialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        {removing && (
          <DialogContent hideClose className="max-w-sm p-5">
            <DialogTitle className="font-semibold">Remove {removing.name}?</DialogTitle>
            <DialogDescription className="text-muted-foreground mt-1 text-sm">
              They lose access to this garage at once, and their unfinished jobs become unassigned.
              To bring them back you must invite them again.
            </DialogDescription>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRemoving(null)}>
                Keep
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  change.mutate({
                    method: 'DELETE',
                    path: `/members/${removing.id}`,
                    done: `${removing.name} was removed`,
                  });
                  setRemoving(null);
                }}
              >
                Remove
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

const EVENTS: Record<string, string> = {
  'garage.created': 'created the garage',
  'garage.updated': 'changed the garage details',
  'invitation.sent': 'sent an invitation',
  'invitation.cancelled': 'cancelled an invitation',
  'invitation.accepted': 'joined the garage',
  'member.role_changed': 'changed a role',
  'member.removed': 'removed a member',
  'customer.created': 'added a customer',
  'customer.updated': 'changed a customer',
  'customer.archived': 'archived a customer',
  'customer.restored': 'restored a customer',
  'vehicle.created': 'registered a vehicle',
  'vehicle.updated': 'changed a vehicle',
  'vehicle.archived': 'archived a vehicle',
  'vehicle.restored': 'restored a vehicle',
  'odometer.recorded': 'recorded an odometer reading',
  'odometer.voided': 'marked a reading as wrong',
  'job.created': 'opened a job card',
  'job.assigned': 'changed who works on a job',
  'job.status_changed': 'moved a job card',
};

function InviteForm({ base, queryKey }: { base: string; queryKey: string[] }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', role: 'mechanic' as const },
  });

  const send = handleSubmit(async (values) => {
    setError(null);
    try {
      await apiSend('POST', `${base}/invitations`, z.unknown(), values);
      toast.success(`Invitation created for ${values.email}`);
      reset();
      await queryClient.invalidateQueries({ queryKey: queryKey.slice(0, 2) });
    } catch (failure) {
      setError(messageOf(failure));
    }
  });

  return (
    <Panel title="Invite someone" description="They join with the role you choose">
      <form onSubmit={send} noValidate method="post" className="grid gap-3 p-4">
        <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_auto]">
          <Field id="invite-email" label="Email" error={errors.email?.message}>
            <Input
              id="invite-email"
              type="email"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </Field>
          <Field id="invite-role" label="Role" error={errors.role?.message}>
            <Select id="invite-role" {...register('role')}>
              <option value="mechanic">{ROLE_LABEL.mechanic}</option>
              <option value="manager">{ROLE_LABEL.manager}</option>
            </Select>
          </Field>
          <Button type="submit" size="lg" className="sm:mt-6.5" disabled={isSubmitting}>
            {isSubmitting ? 'Inviting…' : 'Send invitation'}
          </Button>
        </div>
        <FormError>{error}</FormError>
        <p className="text-muted-foreground text-[13px]">
          No email is really sent yet.{' '}
          <Link href="/dev/emails" target="_blank" className="text-primary underline">
            Open the development emails
          </Link>
        </p>
      </form>
    </Panel>
  );
}
