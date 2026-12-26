import {
  CircleCheck,
  CircleDashed,
  Clock,
  KeyRound,
  ScanSearch,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { JobStatus } from './types';

/**
 * Four colour meanings only: grey = not started, amber = waiting on someone,
 * blue = being worked on, green = finished. Every status also has a name and an icon.
 */
export const JOB_STATUS = {
  received: { label: 'Received', tone: 'neutral', icon: CircleDashed },
  inspection: { label: 'Inspection', tone: 'neutral', icon: ScanSearch },
  awaiting_approval: { label: 'Awaiting approval', tone: 'warning', icon: Clock },
  in_progress: { label: 'In progress', tone: 'info', icon: Wrench },
  quality_check: { label: 'Quality check', tone: 'info', icon: ShieldCheck },
  ready: { label: 'Ready for delivery', tone: 'success', icon: KeyRound },
  completed: { label: 'Completed', tone: 'neutral', icon: CircleCheck },
} as const satisfies Record<JobStatus, { label: string; tone: string; icon: unknown }>;

/** The stages a vehicle passes through while it is in the workshop, in order. */
export const ACTIVE_STAGES = [
  'received',
  'inspection',
  'awaiting_approval',
  'in_progress',
  'quality_check',
  'ready',
] as const satisfies readonly JobStatus[];
