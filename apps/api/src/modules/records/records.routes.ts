import {
  customerListQuerySchema,
  phoneQuerySchema,
  searchQuerySchema,
  vehicleListQuerySchema,
} from '@garageos/shared';
import { customers, vehicles } from '@garageos/database';
import { and, count, eq, isNull } from 'drizzle-orm';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../lib/send-success';
import { garageAccess, requirePermission, signedIn } from '../../middleware/access';
import * as customerService from './customers.service';
import * as odometer from './odometer.service';
import { idFrom, type Db, type Scope } from './shared';
import * as vehicleService from './vehicles.service';

const scopeOf = (res: Response): Scope => ({
  garageId: garageAccess(res).id,
  actorId: signedIn(res).userId,
});
const bodyOf = (req: Request) => z.record(z.string(), z.unknown()).parse(req.body);

/** Mounted inside /garages/:garageId, after requireGarage has confirmed membership. */
export function recordRoutes(db: Db) {
  const router = Router();
  const canCustomers = requirePermission('customers:manage');
  const canVehicles = requirePermission('vehicles:manage');

  router.get('/customers', canCustomers, async (req, res) => {
    const query = customerListQuerySchema.parse(req.query);
    sendSuccess(res, await customerService.listCustomers(db, garageAccess(res).id, query));
  });
  router.get('/customers/duplicates', canCustomers, async (req, res) => {
    const { phone, excludeId } = phoneQuerySchema.parse(req.query);
    const matches = await customerService.phoneMatches(db, garageAccess(res).id, phone, excludeId);
    sendSuccess(
      res,
      matches.map((m) => ({ ...m, archivedAt: m.archivedAt?.toISOString() ?? null })),
    );
  });
  router.post('/customers', canCustomers, async (req, res) => {
    const { id, created } = await customerService.createCustomer(db, scopeOf(res), req.body);
    sendSuccess(res, { id }, created ? 201 : 200);
  });
  router.get('/customers/:id', canCustomers, async (req, res) => {
    const id = idFrom(req.params.id, 'Customer');
    sendSuccess(res, await customerService.getCustomer(db, garageAccess(res).id, id));
  });
  router.patch('/customers/:id', canCustomers, async (req, res) => {
    const id = idFrom(req.params.id, 'Customer');
    sendSuccess(res, await customerService.updateCustomer(db, scopeOf(res), id, bodyOf(req)));
  });
  router.get('/customers/:id/vehicles', canCustomers, canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Customer');
    const { id: garageId } = garageAccess(res);
    await customerService.getCustomer(db, garageId, id);
    sendSuccess(res, await vehicleService.customerVehicles(db, garageId, id));
  });

  router.get('/vehicles', canVehicles, async (req, res) => {
    const query = vehicleListQuerySchema.parse(req.query);
    sendSuccess(res, await vehicleService.listVehicles(db, garageAccess(res).id, query));
  });
  router.post('/vehicles', canVehicles, canCustomers, async (req, res) => {
    const { id, created } = await vehicleService.createVehicle(db, scopeOf(res), req.body);
    sendSuccess(res, { id }, created ? 201 : 200);
  });
  router.get('/vehicles/:id', canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Vehicle');
    sendSuccess(res, await vehicleService.getVehicle(db, garageAccess(res).id, id));
  });
  router.patch('/vehicles/:id', canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Vehicle');
    sendSuccess(res, await vehicleService.updateVehicle(db, scopeOf(res), id, bodyOf(req)));
  });

  for (const [action, archived] of [
    ['archive', true],
    ['restore', false],
  ] as const) {
    router.post(`/customers/:id/${action}`, canCustomers, async (req, res) => {
      const id = idFrom(req.params.id, 'Customer');
      sendSuccess(res, await customerService.setCustomerArchived(db, scopeOf(res), id, archived));
    });
    router.post(`/vehicles/:id/${action}`, canVehicles, async (req, res) => {
      const id = idFrom(req.params.id, 'Vehicle');
      sendSuccess(res, await vehicleService.setVehicleArchived(db, scopeOf(res), id, archived));
    });
  }

  router.get('/vehicles/:id/odometer', canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Vehicle');
    sendSuccess(res, await odometer.listReadings(db, garageAccess(res).id, id));
  });
  router.post('/vehicles/:id/odometer', canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Vehicle');
    const reading = await odometer.addReading(db, scopeOf(res), id, req.body);
    sendSuccess(res, { id: reading.id }, reading.created ? 201 : 200);
  });
  router.post('/vehicles/:id/odometer/:readingId/void', canVehicles, async (req, res) => {
    const id = idFrom(req.params.id, 'Vehicle');
    const readingId = idFrom(req.params.readingId, 'Reading');
    sendSuccess(res, await odometer.voidReading(db, scopeOf(res), id, readingId, req.body));
  });

  router.get('/search', canCustomers, canVehicles, async (req, res) => {
    const { q } = searchQuerySchema.parse(req.query);
    const { id } = garageAccess(res);
    const [foundCustomers, foundVehicles] = await Promise.all([
      customerService.findCustomers(db, id, q, 5),
      vehicleService.findVehicles(db, id, q, 6),
    ]);
    sendSuccess(res, { customers: foundCustomers, vehicles: foundVehicles });
  });

  router.get('/records-summary', canCustomers, canVehicles, async (_req, res) => {
    const { id } = garageAccess(res);
    const [[c], [v], recentCustomers, recentVehicles] = await Promise.all([
      db
        .select({ n: count() })
        .from(customers)
        .where(and(eq(customers.garageId, id), isNull(customers.archivedAt))),
      db
        .select({ n: count() })
        .from(vehicles)
        .where(and(eq(vehicles.garageId, id), isNull(vehicles.archivedAt))),
      customerService.recentCustomers(db, id),
      vehicleService.recentVehicles(db, id),
    ]);
    sendSuccess(res, { customers: c!.n, vehicles: v!.n, recentCustomers, recentVehicles });
  });

  return router;
}
