import { z } from 'zod';
import type { Role } from './roles';
import { customerSummarySchema, MAX_ODOMETER_KM, PAGE_SIZE, vehicleSummarySchema } from './records';

export const JOB_STATUSES = [
  'received',
  'inspection',
  'awaiting_approval',
  'in_progress',
  'quality_check',
  'ready',
  'delivered',
  'cancelled',
] as const;
export type JobCardStatus = (typeof JOB_STATUSES)[number];

/** The stages a vehicle passes through while it is in the workshop, in order. */
export const BOARD_STATUSES = JOB_STATUSES.slice(0, 6) as readonly JobCardStatus[];
export const isClosed = (status: JobCardStatus) => status === 'delivered' || status === 'cancelled';

export const JOB_STATUS_LABEL: Record<JobCardStatus, string> = {
  received: 'Received',
  inspection: 'Inspection',
  awaiting_approval: 'Awaiting approval',
  in_progress: 'In progress',
  quality_check: 'Quality check',
  ready: 'Ready for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PRIORITIES = [
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
] as const;

export const SERVICE_TYPES = [
  { value: 'general_service', label: 'General service' },
  { value: 'repair', label: 'Repair' },
  { value: 'inspection', label: 'Inspection only' },
  { value: 'other', label: 'Other' },
] as const;

export const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'skipped'] as const;
export const TASK_STATUS_LABEL: Record<(typeof TASK_STATUSES)[number], string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
  skipped: 'Skipped',
};

export const APPROVAL_METHODS = [
  { value: 'in_person', label: 'In person' },
  { value: 'phone', label: 'Phone call' },
  { value: 'message', label: 'Text or WhatsApp message' },
] as const;

/* ----- The status rules ----- */

interface Move {
  from: JobCardStatus;
  to: JobCardStatus;
  label: string;
  /** Owners and managers can always make a listed move; `mechanic` adds the assigned mechanic. */
  mechanic?: boolean;
  needsReason?: boolean;
}

const cancel = (from: JobCardStatus): Move => ({
  from,
  to: 'cancelled',
  label: 'Cancel job',
  needsReason: true,
});

/** Every allowed change of status. Anything not listed is refused. */
export const JOB_MOVES: readonly Move[] = [
  { from: 'received', to: 'inspection', label: 'Start inspection', mechanic: true },
  cancel('received'),
  { from: 'inspection', to: 'awaiting_approval', label: 'Ask for approval', mechanic: true },
  { from: 'inspection', to: 'in_progress', label: 'Start repair', mechanic: true },
  cancel('inspection'),
  { from: 'awaiting_approval', to: 'in_progress', label: 'Start repair', mechanic: true },
  { from: 'awaiting_approval', to: 'inspection', label: 'Back to inspection' },
  cancel('awaiting_approval'),
  { from: 'in_progress', to: 'quality_check', label: 'Send to quality check', mechanic: true },
  {
    from: 'in_progress',
    to: 'awaiting_approval',
    label: 'Ask for approval again',
    needsReason: true,
  },
  cancel('in_progress'),
  { from: 'quality_check', to: 'ready', label: 'Pass quality check' },
  { from: 'quality_check', to: 'in_progress', label: 'Return for correction', needsReason: true },
  cancel('quality_check'),
  { from: 'ready', to: 'delivered', label: 'Record delivery' },
  { from: 'ready', to: 'quality_check', label: 'Check again', needsReason: true },
];

export interface JobFacts {
  status: JobCardStatus;
  approvalRequired: boolean;
  approved: boolean;
  /** Tasks that are neither completed nor skipped. */
  openTasks: number;
}

/**
 * The moves this person may make, each with the reason it cannot be made yet, if any. The API
 * enforces this; the website shows the same answer it was given.
 */
export function movesFor(job: JobFacts, role: Role, assignedToMe: boolean) {
  return JOB_MOVES.filter(
    (move) => move.from === job.status && (role !== 'mechanic' || (move.mechanic && assignedToMe)),
  ).map((move) => {
    let blocked: string | null = null;
    if (move.from === 'inspection' && move.to === 'in_progress' && job.approvalRequired) {
      blocked = 'This job needs the customer’s approval first.';
    } else if (move.from === 'awaiting_approval' && move.to === 'in_progress' && !job.approved) {
      blocked = 'The customer’s approval has not been recorded.';
    } else if ((move.to === 'quality_check' || move.to === 'ready') && job.openTasks > 0) {
      blocked = 'Complete or skip every task first.';
    }
    return { to: move.to, label: move.label, needsReason: !!move.needsReason, blocked };
  });
}

/* ----- What may be sent ----- */

const text = (max: number) => z.string().trim().max(max).default('');
const required = (max: number, message: string) => z.string().trim().min(3, message).max(max);
const version = z.number().int().positive();
const moment = z.iso.datetime({ offset: true });
const priority = z.enum(PRIORITIES.map((p) => p.value) as ['normal', 'high', 'urgent']);
const serviceType = z.enum(
  SERVICE_TYPES.map((s) => s.value) as ['general_service', 'repair', 'inspection', 'other'],
);
const taskTitle = required(200, 'Describe the task in at least 3 characters');

export const createJobSchema = z.object({
  requestId: z.uuid(),
  vehicleId: z.uuid('Choose a vehicle'),
  complaints: required(2000, 'Write what the customer asked for'),
  serviceType: serviceType.default('general_service'),
  priority: priority.default('normal'),
  odometerKm: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().min(0).max(MAX_ODOMETER_KM).nullable(),
  ),
  expectedDeliveryAt: moment.nullable().default(null),
  approvalRequired: z.boolean().default(false),
  mechanicId: z.uuid().nullable().default(null),
  tasks: z.array(taskTitle).max(30).default([]),
});

export const updateJobSchema = z.object({
  version,
  complaints: required(2000, 'Write what the customer asked for').optional(),
  findings: z.string().trim().max(4000).optional(),
  serviceType: serviceType.optional(),
  priority: priority.optional(),
  expectedDeliveryAt: moment.nullable().optional(),
  approvalRequired: z.boolean().optional(),
});

export const assignJobSchema = z.object({
  version,
  mechanicId: z.uuid().nullable(),
  reason: text(300),
});
export const transitionJobSchema = z.object({
  version,
  to: z.enum(JOB_STATUSES),
  reason: text(500),
});
export const approveJobSchema = z.object({
  version,
  method: z.enum(APPROVAL_METHODS.map((m) => m.value) as ['in_person', 'phone', 'message']),
  note: required(500, 'Note who approved what'),
});
export const addTaskSchema = z.object({ title: taskTitle });
export const updateTaskSchema = z
  .object({ status: z.enum(TASK_STATUSES), skipReason: text(300) })
  .refine((t) => t.status !== 'skipped' || t.skipReason.length >= 3, {
    message: 'Say why the task is skipped',
    path: ['skipReason'],
  });
export const addNoteSchema = z.object({ text: required(2000, 'Write at least 3 characters') });

const day = z.iso
  .date()
  .optional()
  .or(z.literal('').transform(() => undefined));
const filters = {
  q: z.string().trim().max(100).default(''),
  priority: priority.or(z.literal('')).default(''),
  /** A mechanic's user ID, or "unassigned". */
  mechanic: z.uuid().or(z.literal('unassigned')).or(z.literal('')).default(''),
  from: day,
  to: day,
  overdue: z.stringbool().default(false),
};
export const boardQuerySchema = z.object(filters);
export const jobListQuerySchema = z.object({
  ...filters,
  status: z.enum(['active', 'closed', 'all', ...JOB_STATUSES]).default('active'),
  vehicleId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  sort: z.enum(['received', 'number', 'expected', 'updated']).default('received'),
  direction: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(PAGE_SIZE),
});

/* ----- What comes back ----- */

const moveSchema = z.object({
  to: z.enum(JOB_STATUSES),
  label: z.string(),
  needsReason: z.boolean(),
  blocked: z.string().nullable(),
});

export const jobSummarySchema = z.object({
  id: z.string(),
  number: z.string(),
  status: z.enum(JOB_STATUSES),
  priority: z.enum(['normal', 'high', 'urgent']),
  registrationNumber: z.string(),
  manufacturer: z.string(),
  model: z.string(),
  /** Null for mechanics, who do not see customer details. */
  customerName: z.string().nullable(),
  mechanicId: z.string().nullable(),
  mechanicName: z.string().nullable(),
  receivedAt: z.string(),
  expectedDeliveryAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
  overdue: z.boolean(),
  tasksDone: z.number(),
  tasksTotal: z.number(),
  complaints: z.string(),
  findings: z.string(),
  odometerKm: z.number().nullable(),
  completedWork: z.array(z.string()),
  version: z.number(),
  moves: z.array(moveSchema),
});

export const jobTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(TASK_STATUSES),
  skipReason: z.string(),
  completedByName: z.string().nullable(),
});

export const jobEventSchema = z.object({
  id: z.string(),
  type: z.enum(['created', 'status', 'assignment', 'approval', 'update', 'task', 'note']),
  from: z.string().nullable(),
  to: z.string().nullable(),
  note: z.string(),
  actorName: z.string(),
  createdAt: z.string(),
});

export const jobDetailSchema = jobSummarySchema.extend({
  vehicleId: z.string().nullable(),
  customerId: z.string().nullable(),
  customerPhone: z.string().nullable(),
  serviceType: z.enum(['general_service', 'repair', 'inspection', 'other']),
  approvalRequired: z.boolean(),
  approval: z
    .object({
      at: z.string(),
      method: z.string(),
      note: z.string().nullable(),
      byName: z.string(),
    })
    .nullable(),
  cancellationReason: z.string(),
  tasks: z.array(jobTaskSchema),
  events: z.array(jobEventSchema),
  /** What this person may do on this card right now. */
  may: z.object({
    edit: z.boolean(),
    assign: z.boolean(),
    approve: z.boolean(),
    addTask: z.boolean(),
    workTasks: z.boolean(),
    addNote: z.boolean(),
    findings: z.boolean(),
  }),
});

export const jobPageSchema = z.object({
  items: z.array(jobSummarySchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
export const jobBoardSchema = z.object({
  columns: z.array(
    z.object({
      status: z.enum(JOB_STATUSES),
      total: z.number(),
      items: z.array(jobSummarySchema),
    }),
  ),
});
export const jobSummaryCountsSchema = z.object({
  byStatus: z.record(z.enum(JOB_STATUSES), z.number()),
  active: z.number(),
  receivedToday: z.number(),
  deliveredToday: z.number(),
  overdue: z.number(),
  unassigned: z.number(),
  openTasks: z.number(),
  total: z.number(),
  attention: z.array(jobSummarySchema),
  recent: z.array(jobSummarySchema),
});
export const mechanicListSchema = z.array(z.object({ id: z.string(), name: z.string() }));

export const searchResultSchema = z.object({
  jobs: z.array(jobSummarySchema),
  customers: z.array(customerSummarySchema),
  vehicles: z.array(vehicleSummarySchema),
});

export type JobSummary = z.infer<typeof jobSummarySchema>;
export type JobDetail = z.infer<typeof jobDetailSchema>;
export type JobTask = z.infer<typeof jobTaskSchema>;
export type JobEvent = z.infer<typeof jobEventSchema>;
export type JobMove = z.infer<typeof moveSchema>;
export type CreateJobInput = z.input<typeof createJobSchema>;

export const jobNumber = (n: number) => `JOB-${String(n).padStart(6, '0')}`;
