'use client';

import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  JOB_STATUS_LABEL,
  jobDetailSchema,
  type jobBoardSchema,
  type JobCardStatus,
  type JobMove,
  type JobSummary,
} from '@garageos/shared';
import { GripVertical, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Plate, plateText } from '@/components/shared/plate';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useGarageApi } from '@/features/records/api';
import { messageOf } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { MoveDialog, needsDialog } from './actions';
import { Due, Priority, Progress, STATUS_LOOK } from './bits';

type Board = z.infer<typeof jobBoardSchema>;

const BAR = {
  neutral: 'bg-muted-foreground/45',
  info: 'bg-info',
  warning: 'bg-warning',
  success: 'bg-success',
};

/** Arrow keys carry a card a whole column at a time. */
const byColumn: KeyboardCoordinateGetter = (event, { currentCoordinates }) => {
  const step = event.code === 'ArrowRight' ? 190 : event.code === 'ArrowLeft' ? -190 : 0;
  if (!step) return undefined;
  event.preventDefault();
  return { ...currentCoordinates, x: currentCoordinates.x + step };
};

export function Board({ board, queryKey }: { board: Board; queryKey: readonly unknown[] }) {
  const api = useGarageApi();
  const queryClient = useQueryClient();
  const [dragging, setDragging] = useState<JobSummary | null>(null);
  const [asking, setAsking] = useState<{ job: JobSummary; move: JobMove } | null>(null);
  const [tab, setTab] = useState<JobCardStatus>(
    board.columns.find((c) => c.total)?.status ?? 'received',
  );
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A press and hold, so that a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: byColumn }),
  );

  // The card moves on screen at once, and goes back if the server says no.
  const transition = useMutation({
    mutationFn: ({ job, to }: { job: JobSummary; to: JobCardStatus }) =>
      api.send('POST', `/job-cards/${job.id}/transition`, jobDetailSchema, {
        version: job.version,
        to,
      }),
    onMutate: async ({ job, to }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData<Board>(queryKey);
      queryClient.setQueryData<Board>(
        queryKey,
        (old) =>
          old && {
            columns: old.columns.map((column) => {
              const without = column.items.filter((item) => item.id !== job.id);
              const left = column.items.length - without.length;
              return column.status === to
                ? {
                    ...column,
                    total: column.total + 1,
                    items: [...without, { ...job, status: to, moves: [] }],
                  }
                : { ...column, total: column.total - left, items: without };
            }),
          },
      );
      return { before };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.before);
      toast.error(messageOf(error));
    },
    onSettled: () => api.refresh(),
  });

  const attempt = (job: JobSummary, to: JobCardStatus) => {
    if (to === job.status || transition.isPending) return;
    const move = job.moves.find((m) => m.to === to);
    if (!move) {
      toast.error(`${job.number} cannot go straight to ${JOB_STATUS_LABEL[to]}.`);
    } else if (move.blocked) {
      toast.error(move.blocked);
    } else if (needsDialog(move)) {
      setAsking({ job, move });
    } else {
      transition.mutate({ job, to });
    }
  };

  const dragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    const job = active.data.current as JobSummary | undefined;
    if (job && over) attempt(job, over.id as JobCardStatus);
  };

  const open = board.columns.find((c) => c.status === tab)!;

  return (
    <>
      {/* Phones: one stage at a time. */}
      <div className="grid gap-2 md:hidden">
        <div role="tablist" aria-label="Stages" className="grid grid-cols-3 gap-1">
          {board.columns.map(({ status, total }) => (
            <button
              key={status}
              role="tab"
              type="button"
              aria-selected={tab === status}
              onClick={() => setTab(status)}
              className={cn(
                'rounded-md border px-2 py-1.5 text-xs font-medium',
                tab === status ? 'bg-foreground text-background' : 'bg-card',
              )}
            >
              {JOB_STATUS_LABEL[status]} <span className="tabular-nums">{total}</span>
            </button>
          ))}
        </div>
        <ul className="grid gap-2" role="tabpanel">
          {open.items.map((job) => (
            <li key={job.id}>
              <Card job={job} onMove={attempt} />
            </li>
          ))}
          {!open.items.length && (
            <li className="text-muted-foreground bg-card rounded-lg border p-6 text-center text-sm">
              No vehicle at this stage.
            </li>
          )}
        </ul>
      </div>

      <DndContext
        id="job-board"
        sensors={sensors}
        onDragStart={({ active }) => setDragging(active.data.current as JobSummary)}
        onDragEnd={dragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div className="hidden grid-cols-[repeat(6,minmax(172px,1fr))] items-stretch gap-2 overflow-x-auto pb-2 md:grid">
          {board.columns.map((column) => (
            <Column key={column.status} column={column} dragging={dragging}>
              {column.items.map((job) => (
                <DraggableCard key={job.id} job={job} onMove={attempt} />
              ))}
            </Column>
          ))}
        </div>
      </DndContext>

      <MoveDialog
        job={asking?.job ?? { id: '', number: '', version: 1 }}
        move={asking?.move ?? null}
        onClose={() => setAsking(null)}
      />
    </>
  );
}

function Column({
  column: { status, total, items },
  dragging,
  children,
}: {
  column: Board['columns'][number];
  dragging: JobSummary | null;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const move = dragging?.moves.find((m) => m.to === status);
  const allowed = !!move && !move.blocked;
  const look = STATUS_LOOK[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={JOB_STATUS_LABEL[status]}
      className={cn(
        'bg-muted/50 flex min-h-64 flex-col rounded-lg border',
        dragging && allowed && 'border-primary border-dashed',
        dragging && !allowed && dragging.status !== status && 'opacity-50',
        isOver && allowed && 'bg-accent ring-primary ring-2',
      )}
    >
      <h2 className="flex items-center justify-between gap-2 px-2.5 pt-2 pb-1.5 text-[13px] leading-4 font-semibold">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className={cn('size-2 rounded-full', BAR[look.tone])} />
          {JOB_STATUS_LABEL[status]}
        </span>
        <span className="text-muted-foreground tabular-nums">{total}</span>
      </h2>
      {isOver && move?.blocked && (
        <p className="text-warning px-2.5 pb-1 text-xs">{move.blocked}</p>
      )}
      <ul className="grid content-start gap-1.5 px-1.5 pb-1.5">{children}</ul>
      {total > items.length && (
        <Link
          href={`/job-cards?view=table&status=${status}`}
          className="text-primary px-2.5 pb-2 text-xs font-medium underline"
        >
          {total - items.length} more
        </Link>
      )}
    </section>
  );
}

type OnMove = (job: JobSummary, to: JobCardStatus) => void;

function DraggableCard({ job, onMove }: { job: JobSummary; onMove: OnMove }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, isDragging } =
    useDraggable({ id: job.id, data: job, disabled: !job.moves.length });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={cn(isDragging && 'shadow-popover relative z-20 cursor-grabbing')}
    >
      <Card
        job={job}
        onMove={onMove}
        handle={
          job.moves.length > 0 && (
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              aria-label={`Drag ${job.number}`}
              className="text-muted-foreground hover:text-foreground cursor-grab"
            >
              <GripVertical aria-hidden className="size-4" />
            </button>
          )
        }
      />
    </li>
  );
}

function Card({
  job,
  onMove,
  handle,
}: {
  job: JobSummary;
  onMove: OnMove;
  handle?: React.ReactNode;
}) {
  return (
    <article
      aria-label={`${job.number}, ${plateText(job.registrationNumber)}`}
      className={cn(
        'bg-card grid grid-cols-[minmax(0,1fr)] gap-1.5 rounded-md border p-2 text-[13px]',
        job.overdue && 'border-destructive/50',
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="flex min-w-0 items-center gap-1">
          {handle}
          <Link
            href={`/job-cards/${job.id}`}
            className="font-semibold tabular-nums underline-offset-2 hover:underline"
          >
            {job.number}
          </Link>
        </span>
        {job.moves.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Move ${job.number}`}>
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {job.moves.map((move) => (
                <DropdownMenuItem key={move.to} onSelect={() => onMove(job, move.to)}>
                  {move.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <Link href={`/job-cards/${job.id}`} draggable={false} className="grid gap-1" tabIndex={-1}>
        <Plate registration={job.registrationNumber} className="justify-self-start" />
        <span className="truncate">
          {job.manufacturer} {job.model}
        </span>
      </Link>
      <p className="text-muted-foreground text-xs">
        {job.customerName && <span className="block truncate">{job.customerName}</span>}
        <span className="block truncate">{job.mechanicName ?? 'Unassigned'}</span>
      </p>
      <p className="text-xs">
        <Due job={job} />
      </p>
      <div className="flex items-center justify-between gap-2">
        <Progress done={job.tasksDone} total={job.tasksTotal} />
        <Priority priority={job.priority} />
      </div>
    </article>
  );
}
