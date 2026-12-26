'use client';

import {
  APPROVAL_METHODS,
  jobDetailSchema,
  JOB_STATUS_LABEL,
  mechanicListSchema,
  PRIORITIES,
  SERVICE_TYPES,
  TASK_STATUS_LABEL,
  type JobDetail as Job,
  type JobEvent,
  type JobMove,
} from '@garageos/shared';
import { Check, ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { Panel } from '@/components/shared/panel';
import { Plate } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, Input, inputClass, Select } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { useGarage } from '@/features/garage/garage-provider';
import { useRecord } from '@/features/records/api';
import { BackLink, Loaded } from '@/features/records/kit';
import { ApiError, messageOf } from '@/lib/api-client';
import { formatKm, formatMoment, fromLocalInput, toLocalInput } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MoveDialog, needsDialog, useJobChange } from './actions';
import { Due, JobBadge, Priority, Progress } from './bits';

export function JobDetailPage({ id }: { id: string }) {
  const job = useRecord(`/job-cards/${encodeURIComponent(id)}`, jobDetailSchema);
  const { can } = useGarage();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <BackLink href="/job-cards">{can('jobs:manage') ? 'Job cards' : 'My job cards'}</BackLink>
      <Loaded query={job} title="This job card could not be loaded">
        {(data) => <Card job={data} />}
      </Loaded>
    </div>
  );
}

const labelOf = (list: readonly { value: string; label: string }[], value: string) =>
  list.find((item) => item.value === value)?.label ?? value;

function Card({ job }: { job: Job }) {
  return (
    <>
      <Header job={job} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Customer complaints">
            <p className="px-4 py-3 text-sm break-words whitespace-pre-wrap">{job.complaints}</p>
          </Panel>
          {job.status === 'awaiting_approval' && job.may.approve && <Approval job={job} />}
          <Findings job={job} />
          <Tasks job={job} />
          <History job={job} />
        </div>
        <Facts job={job} />
      </div>
    </>
  );
}

function Header({ job }: { job: Job }) {
  const change = useJobChange(job.id);
  const [asking, setAsking] = useState<JobMove | null>(null);
  const forward = job.moves.find((m) => !m.needsReason);
  const blocked = [...new Set(job.moves.flatMap((m) => m.blocked ?? []))];

  const make = (move: JobMove) =>
    needsDialog(move)
      ? setAsking(move)
      : change.mutate({ path: '/transition', body: { version: job.version, to: move.to } });

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums">{job.number}</h1>
            <JobBadge status={job.status} />
            <Priority priority={job.priority} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Plate registration={job.registrationNumber} className="text-base" />
            <span>
              {job.manufacturer} {job.model}
            </span>
          </div>
          <p className="text-muted-foreground text-sm">
            <Due job={job} />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {job.moves.map((move) => (
            <Button
              key={move.to}
              variant={move === forward ? 'default' : move.to === 'cancelled' ? 'ghost' : 'outline'}
              disabled={!!move.blocked || change.isPending}
              onClick={() => make(move)}
            >
              {move.label}
            </Button>
          ))}
        </div>
      </div>
      {blocked.map((reason) => (
        <p key={reason} className="bg-warning-soft text-warning rounded-md px-3 py-2 text-sm">
          {reason}
        </p>
      ))}
      {job.status === 'cancelled' && (
        <p className="bg-muted rounded-md px-3 py-2 text-sm">Cancelled: {job.cancellationReason}</p>
      )}
      <MoveDialog job={job} move={asking} onClose={() => setAsking(null)} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-2.5">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function Facts({ job }: { job: Job }) {
  const [assigning, setAssigning] = useState(false);
  const [editing, setEditing] = useState(false);
  return (
    <div className="grid gap-4">
      <Panel
        title="Mechanic"
        actions={
          job.may.assign && (
            <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
              {job.mechanicId ? 'Reassign' : 'Assign mechanic'}
            </Button>
          )
        }
      >
        <p className={cn('px-4 py-3 text-sm', !job.mechanicName && 'text-muted-foreground')}>
          {job.mechanicName ?? 'Nobody is assigned yet.'}
        </p>
      </Panel>
      <Panel
        title="Visit"
        actions={
          job.may.edit && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              Edit details
            </Button>
          )
        }
      >
        <dl className="divide-y text-sm">
          {job.customerName && (
            <Fact label="Customer">
              <Link href={`/customers/${job.customerId}`} className="font-medium underline">
                {job.customerName}
              </Link>
              <span className="text-muted-foreground block tabular-nums">{job.customerPhone}</span>
            </Fact>
          )}
          {job.vehicleId && (
            <Fact label="Vehicle">
              <Link href={`/vehicles/${job.vehicleId}`} className="underline">
                Open record
              </Link>
            </Fact>
          )}
          <Fact label="Odometer at intake">
            {job.odometerKm === null ? 'Not noted' : formatKm(job.odometerKm)}
          </Fact>
          <Fact label="Service">{labelOf(SERVICE_TYPES, job.serviceType)}</Fact>
          <Fact label="Priority">{labelOf(PRIORITIES, job.priority)}</Fact>
          <Fact label="Received">{formatMoment(job.receivedAt)}</Fact>
          <Fact label="Expected">
            {job.expectedDeliveryAt ? formatMoment(job.expectedDeliveryAt) : 'Not set'}
          </Fact>
          <Fact label="Approval">
            {job.approval ? (
              <>
                Recorded manually: {labelOf(APPROVAL_METHODS, job.approval.method)}
                <span className="text-muted-foreground block">
                  {job.approval.byName}, {formatMoment(job.approval.at)}
                </span>
                {job.approval.note && <span className="block">{job.approval.note}</span>}
              </>
            ) : job.approvalRequired ? (
              'Required, not recorded'
            ) : (
              'Not required'
            )}
          </Fact>
        </dl>
      </Panel>
      <Dialog open={assigning} onOpenChange={setAssigning}>
        <DialogContent className="max-w-sm p-5">
          <Assign job={job} onDone={() => setAssigning(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-md overflow-y-auto p-5">
          <EditDetails job={job} onDone={() => setEditing(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Assign({ job, onDone }: { job: Job; onDone: () => void }) {
  const mechanics = useRecord('/job-cards/mechanics', mechanicListSchema);
  const change = useJobChange(job.id, 'Assignment saved');
  const [mechanicId, setMechanicId] = useState(job.mechanicId ?? '');
  const [reason, setReason] = useState('');
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        change.mutate(
          {
            path: '/assign',
            body: { version: job.version, mechanicId: mechanicId || null, reason },
          },
          { onSuccess: onDone },
        );
      }}
    >
      <DialogTitle className="font-semibold">Assign mechanic</DialogTitle>
      <DialogDescription className="text-muted-foreground text-sm">
        Only the assigned mechanic can see this job.
      </DialogDescription>
      <Field id="mechanic" label="Mechanic">
        <Select id="mechanic" value={mechanicId} onChange={(e) => setMechanicId(e.target.value)}>
          <option value="">Unassigned</option>
          {mechanics.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      </Field>
      {mechanics.data?.length === 0 && (
        <p className="text-sm">
          No mechanic has joined yet.{' '}
          <Link href="/team" className="text-primary underline">
            Invite one
          </Link>
        </p>
      )}
      {job.mechanicId && (
        <Field id="assignReason" label="Reason (optional)">
          <Input id="assignReason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
      <Button type="submit" disabled={change.isPending}>
        Save assignment
      </Button>
    </form>
  );
}

const isStale = (error: unknown) => error instanceof ApiError && error.code === 'STALE_JOB';

/** Shown when someone else saved first. What was typed stays on screen. */
function Stale({ onContinue, children }: { onContinue: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="bg-warning-soft grid gap-2 rounded-md p-3 text-sm">
      <p className="text-warning font-semibold">Someone else changed this job card</p>
      <p>What you typed is still here. Check the latest version before saving over it.</p>
      {children}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onContinue}
        className="justify-self-start"
      >
        I have checked, keep editing
      </Button>
    </div>
  );
}

function EditDetails({ job, onDone }: { job: Job; onDone: () => void }) {
  const change = useJobChange(job.id, 'Changes saved');
  // The version the form was filled from. A newer save by someone else must be noticed.
  const [version, setVersion] = useState(job.version);
  const [values, setValues] = useState({
    complaints: job.complaints,
    serviceType: job.serviceType,
    priority: job.priority,
    expected: toLocalInput(job.expectedDeliveryAt),
    approvalRequired: job.approvalRequired,
  });
  const set = (next: Partial<typeof values>) => setValues({ ...values, ...next });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { expected, ...rest } = values;
    change.mutate(
      {
        method: 'PATCH',
        body: { version, ...rest, expectedDeliveryAt: fromLocalInput(expected) },
      },
      { onSuccess: onDone },
    );
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <DialogTitle className="font-semibold">Edit job details</DialogTitle>
      <DialogDescription className="sr-only">Change what was recorded at intake</DialogDescription>
      <Field id="editComplaints" label="Customer complaints">
        <textarea
          id="editComplaints"
          rows={3}
          className={cn(inputClass, 'h-auto py-2')}
          value={values.complaints}
          onChange={(e) => set({ complaints: e.target.value })}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="editService" label="Service">
          <Select
            id="editService"
            value={values.serviceType}
            onChange={(e) => set({ serviceType: e.target.value as Job['serviceType'] })}
          >
            {SERVICE_TYPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="editPriority" label="Priority">
          <Select
            id="editPriority"
            value={values.priority}
            onChange={(e) => set({ priority: e.target.value as Job['priority'] })}
          >
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field id="editExpected" label="Expected delivery">
        <Input
          id="editExpected"
          type="datetime-local"
          value={values.expected}
          onChange={(e) => set({ expected: e.target.value })}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={values.approvalRequired}
          onChange={(e) => set({ approvalRequired: e.target.checked })}
        />
        Needs the customer’s approval before repair
      </label>
      {isStale(change.error) ? (
        <Stale
          onContinue={() => {
            setVersion(job.version);
            change.reset();
          }}
        />
      ) : (
        <FormError>{change.error ? messageOf(change.error) : null}</FormError>
      )}
      <Button type="submit" disabled={change.isPending}>
        Save changes
      </Button>
    </form>
  );
}

function Findings({ job }: { job: Job }) {
  const change = useJobChange(job.id, 'Findings saved');
  // Null while nothing is being typed; then it remembers what the typing started from.
  const [draft, setDraft] = useState<{ text: string; version: number; base: string } | null>(null);
  const text = draft?.text ?? job.findings;
  return (
    <Panel title="Inspection findings">
      {job.may.findings ? (
        <form
          className="grid gap-2 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft) return;
            // Only the findings are sent. If nobody else changed them, a change elsewhere on
            // the card is no conflict.
            const version = job.findings === draft.base ? job.version : draft.version;
            change.mutate(
              { method: 'PATCH', body: { version, findings: draft.text } },
              { onSuccess: () => setDraft(null) },
            );
          }}
        >
          <textarea
            aria-label="Inspection findings"
            rows={4}
            className={cn(inputClass, 'h-auto py-2')}
            placeholder="What did you find? One point per line is easiest to read."
            value={text}
            onChange={(e) =>
              setDraft({
                text: e.target.value,
                version: draft?.version ?? job.version,
                base: draft?.base ?? job.findings,
              })
            }
          />
          {isStale(change.error) && (
            <Stale
              onContinue={() => {
                setDraft({ text, version: job.version, base: job.findings });
                change.reset();
              }}
            >
              <p className="whitespace-pre-wrap">Saved findings now: {job.findings || '(empty)'}</p>
            </Stale>
          )}
          <Button
            type="submit"
            size="sm"
            className="justify-self-end"
            disabled={!draft || draft.text === job.findings || change.isPending}
          >
            Save findings
          </Button>
        </form>
      ) : (
        <p
          className={cn(
            'px-4 py-3 text-sm break-words whitespace-pre-wrap',
            !job.findings && 'text-muted-foreground',
          )}
        >
          {job.findings || 'Nothing recorded.'}
        </p>
      )}
    </Panel>
  );
}

function Approval({ job }: { job: Job }) {
  const change = useJobChange(job.id, 'Approval recorded');
  const [method, setMethod] = useState<string>('phone');
  const [note, setNote] = useState('');
  return (
    <Panel
      title="Record manual approval"
      description="Only record what the customer actually agreed to."
    >
      <form
        className="grid gap-3 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          change.mutate({ path: '/approval', body: { version: job.version, method, note } });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field id="approvalMethod" label="How">
            <Select id="approvalMethod" value={method} onChange={(e) => setMethod(e.target.value)}>
              {APPROVAL_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="approvalNote" label="Who approved what">
            <Input id="approvalNote" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <Button
          type="submit"
          className="justify-self-start"
          disabled={note.trim().length < 3 || change.isPending}
        >
          Record approval
        </Button>
      </form>
    </Panel>
  );
}

function Tasks({ job }: { job: Job }) {
  const change = useJobChange(job.id);
  const [title, setTitle] = useState('');
  const [skipping, setSkipping] = useState<Job['tasks'][number] | null>(null);
  const [reason, setReason] = useState('');
  const done = job.tasks.filter((t) => t.status === 'completed' || t.status === 'skipped').length;
  const set = (taskId: string, status: string, skipReason = '') =>
    change.mutate({
      method: 'PATCH',
      path: `/tasks/${taskId}`,
      body: { status, skipReason },
    });

  return (
    <Panel title="Repair tasks" actions={<Progress done={done} total={job.tasks.length} />}>
      {job.tasks.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No tasks yet">
          List the work to be done, so nothing is forgotten.
        </EmptyState>
      ) : (
        <ul className="divide-y text-sm">
          {job.tasks.map((task) => {
            const finished = task.status === 'completed' || task.status === 'skipped';
            return (
              <li key={task.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <div className="min-w-0 flex-1 basis-40">
                  <p className={cn('break-words', finished && 'text-muted-foreground')}>
                    {task.title}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {task.status === 'completed' && <Check aria-hidden className="inline size-3" />}{' '}
                    {TASK_STATUS_LABEL[task.status]}
                    {task.completedByName && ` by ${task.completedByName}`}
                    {task.skipReason && `: ${task.skipReason}`}
                  </p>
                </div>
                {job.may.workTasks && (
                  <div className="flex gap-1">
                    {finished ? (
                      <Button size="sm" variant="ghost" onClick={() => set(task.id, 'pending')}>
                        Reopen
                      </Button>
                    ) : (
                      <>
                        {task.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => set(task.id, 'in_progress')}
                          >
                            Start
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSkipping(task);
                            setReason('');
                          }}
                        >
                          Skip
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Complete ${task.title}`}
                          onClick={() => set(task.id, 'completed')}
                        >
                          Done
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {job.may.addTask && (
        <form
          className="flex gap-2 border-t p-3"
          onSubmit={(event) => {
            event.preventDefault();
            change.mutate({ path: '/tasks', body: { title } }, { onSuccess: () => setTitle('') });
          }}
        >
          <Input
            aria-label="New task"
            placeholder="Add a task"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={title.trim().length < 3 || change.isPending}
          >
            Add task
          </Button>
        </form>
      )}
      <Dialog open={!!skipping} onOpenChange={(open) => !open && setSkipping(null)}>
        <DialogContent className="max-w-sm p-5">
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              set(skipping!.id, 'skipped', reason);
              setSkipping(null);
            }}
          >
            <DialogTitle className="font-semibold">Skip this task?</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm">
              {skipping?.title}
            </DialogDescription>
            <Field id="skipReason" label="Why is it not needed?">
              <Input id="skipReason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Button type="submit" disabled={reason.trim().length < 3}>
              Skip task
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

const stage = (value: string | null) =>
  JOB_STATUS_LABEL[value as keyof typeof JOB_STATUS_LABEL] ?? value;

function describe(event: JobEvent) {
  switch (event.type) {
    case 'created':
      return 'Opened the job card';
    case 'status':
      return `Moved from ${stage(event.from)} to ${stage(event.to)}`;
    case 'assignment':
      if (!event.to) return `Unassigned ${event.from}`;
      return event.from ? `Reassigned from ${event.from} to ${event.to}` : `Assigned ${event.to}`;
    case 'approval':
      return `Recorded approval: ${labelOf(APPROVAL_METHODS, event.to!)}`;
    case 'task':
      return `Task ${event.to!.toLowerCase()}`;
    case 'note':
      return 'Work note';
    default:
      return 'Updated the card';
  }
}

function History({ job }: { job: Job }) {
  const change = useJobChange(job.id, 'Note added');
  const [text, setText] = useState('');
  return (
    <Panel title="Notes and history">
      {job.may.addNote && (
        <form
          className="flex gap-2 border-b p-3"
          onSubmit={(event) => {
            event.preventDefault();
            change.mutate({ path: '/notes', body: { text } }, { onSuccess: () => setText('') });
          }}
        >
          <Input
            aria-label="Work note"
            placeholder="Add a work note"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-w-0 flex-1"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={text.trim().length < 3 || change.isPending}
          >
            Add note
          </Button>
        </form>
      )}
      <ol className="divide-y text-sm">
        {job.events.map((event) => (
          <li key={event.id} className="px-4 py-2.5">
            <p className="font-medium">{describe(event)}</p>
            {event.note && <p className="break-words whitespace-pre-wrap">{event.note}</p>}
            <p className="text-muted-foreground text-xs">
              {event.actorName} · {formatMoment(event.createdAt)}
            </p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
