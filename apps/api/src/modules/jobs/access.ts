import { isClosed, type JobCardStatus, type Role } from '@garageos/shared';
import type { Scope } from '../records/shared';

/** A scope that also says what the person is, because job cards differ by role. */
export interface JobScope extends Scope {
  role: Role;
  actorName: string;
}

const BEFORE_QUALITY_CHECK: readonly JobCardStatus[] = [
  'received',
  'inspection',
  'awaiting_approval',
  'in_progress',
];

/**
 * What this person may do on this card now. The services enforce exactly these answers, and the
 * website receives them to decide which controls to show.
 */
export function permitted(
  job: { status: string; mechanicId: string | null; approvedAt: Date | null },
  { role, actorId }: JobScope,
) {
  const status = job.status as JobCardStatus;
  const active = !isClosed(status);
  const office = role !== 'mechanic';
  const worker = office || job.mechanicId === actorId;
  const open = worker && BEFORE_QUALITY_CHECK.includes(status);
  return {
    edit: office && active,
    assign: office && active,
    approve: office && status === 'awaiting_approval' && !job.approvedAt,
    addTask: open,
    workTasks: worker && status === 'in_progress',
    addNote: worker && active,
    findings: open,
  };
}
