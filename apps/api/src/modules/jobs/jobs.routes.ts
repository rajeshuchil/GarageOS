import {
  boardQuerySchema,
  can,
  jobListQuerySchema,
  searchQuerySchema,
  type Permission,
} from '@garageos/shared';
import { Router, type Request, type Response } from 'express';
import { sendSuccess } from '../../lib/send-success';
import { garageAccess, requirePermission, signedIn } from '../../middleware/access';
import { findCustomers } from '../records/customers.service';
import { idFrom, type Db } from '../records/shared';
import { findVehicles } from '../records/vehicles.service';
import type { JobScope } from './access';
import * as service from './jobs.service';
import * as queries from './queries';

const scopeOf = (res: Response): JobScope => ({
  garageId: garageAccess(res).id,
  role: garageAccess(res).role,
  actorId: signedIn(res).userId,
  actorName: signedIn(res).name,
});

/** Mounted inside /garages/:garageId, after requireGarage has confirmed membership. */
export function jobRoutes(db: Db) {
  const router = Router();
  // Owners and managers see every card; mechanics only their own (enforced in each query).
  const view = requirePermission('work:view-assigned');
  const work = requirePermission('work:update-assigned');
  const manage = requirePermission('jobs:manage');
  const jobId = (req: Request) => idFrom(req.params.id, 'Job');

  router.get('/job-cards', view, async (req, res) => {
    const query = jobListQuerySchema.parse(req.query);
    sendSuccess(res, await queries.listJobs(db, scopeOf(res), query));
  });
  router.get('/job-cards/board', view, async (req, res) => {
    const query = boardQuerySchema.parse(req.query);
    sendSuccess(res, await queries.jobBoard(db, scopeOf(res), query));
  });
  router.get('/job-cards/summary', view, async (_req, res) => {
    sendSuccess(res, await queries.jobCounts(db, scopeOf(res)));
  });
  router.get('/job-cards/mechanics', manage, async (_req, res) => {
    sendSuccess(res, await queries.listMechanics(db, garageAccess(res).id));
  });
  router.post('/job-cards', manage, async (req, res) => {
    const { id, created } = await service.createJob(db, scopeOf(res), req.body);
    sendSuccess(res, { id }, created ? 201 : 200);
  });
  router.get('/job-cards/:id', view, async (req, res) => {
    sendSuccess(res, await queries.getJob(db, scopeOf(res), jobId(req)));
  });

  // Every change answers with the card as it now is.
  const change = (
    method: 'post' | 'patch',
    path: string,
    guard: ReturnType<typeof requirePermission>,
    run: (req: Request, scope: JobScope, id: string) => Promise<unknown>,
  ) =>
    router[method](`/job-cards/:id${path}`, guard, async (req, res) => {
      const scope = scopeOf(res);
      const id = jobId(req);
      await run(req, scope, id);
      sendSuccess(res, await queries.getJob(db, scope, id));
    });

  change('patch', '', work, (req, scope, id) => service.updateJob(db, scope, id, req.body));
  change('post', '/assign', manage, (req, scope, id) => service.assignJob(db, scope, id, req.body));
  change('post', '/transition', work, (req, scope, id) =>
    service.transitionJob(db, scope, id, req.body),
  );
  change('post', '/approval', manage, (req, scope, id) =>
    service.approveJob(db, scope, id, req.body),
  );
  change('post', '/tasks', work, (req, scope, id) => service.addTask(db, scope, id, req.body));
  change('patch', '/tasks/:taskId', work, (req, scope, id) =>
    service.updateTask(db, scope, id, idFrom(req.params.taskId, 'Task'), req.body),
  );
  change('post', '/notes', work, (req, scope, id) => service.addNote(db, scope, id, req.body));

  router.get('/search', view, async (req, res) => {
    const { q } = searchQuerySchema.parse(req.query);
    const scope = scopeOf(res);
    const may = (permission: Permission) => can(scope.role, permission);
    const [jobs, customers, vehicles] = await Promise.all([
      queries.findJobs(db, scope, q, 5),
      may('customers:manage') ? findCustomers(db, scope.garageId, q, 5) : [],
      may('vehicles:manage') ? findVehicles(db, scope.garageId, q, 6) : [],
    ]);
    sendSuccess(res, { jobs, customers, vehicles });
  });

  return router;
}
