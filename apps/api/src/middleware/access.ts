import { garageMembers, type Database } from '@garageos/database';
import { can, isRole, type Permission, type Role } from '@garageos/shared';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq } from 'drizzle-orm';
import type { RequestHandler, Response } from 'express';
import { z } from 'zod';
import type { Auth } from '../auth/auth';
import { AppError } from '../lib/app-error';

export interface SignedIn {
  userId: string;
  sessionId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  activeGarageId: string | null;
}

export interface GarageAccess {
  id: string;
  role: Role;
}

/** Who is asking. Only valid after requireUser. */
export const signedIn = (res: Response) => res.locals.user as SignedIn;
/** Which garage, and as what. Only valid after requireGarage. */
export const garageAccess = (res: Response) => res.locals.garage as GarageAccess;

/**
 * Browsers attach cookies automatically, so a request that changes something must also prove it
 * came from our own website. This is the protection against cross-site request forgery.
 */
export const requireSameOrigin =
  (origins: string[]): RequestHandler =>
  (req, _res, next) => {
    const reads = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (!reads && !origins.includes(req.headers.origin ?? '')) {
      throw new AppError(403, 'BAD_ORIGIN', 'This request did not come from the GarageOS website.');
    }
    next();
  };

export const requireUser =
  (auth: Auth): RequestHandler =>
  async (req, res, next) => {
    const result = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!result) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');
    res.locals.user = {
      userId: result.user.id,
      sessionId: result.session.id,
      email: result.user.email,
      name: result.user.name,
      emailVerified: result.user.emailVerified,
      activeGarageId: result.session.activeOrganizationId ?? null,
    } satisfies SignedIn;
    res.setHeader('Cache-Control', 'no-store');
    next();
  };

/**
 * The tenant boundary. The garage ID in the address is only a request: it is accepted after the
 * database confirms that the signed-in person belongs to that garage. Every route for garage
 * data must sit behind this, and every query there must filter by garageAccess(res).id.
 */
export const requireGarage =
  (db: Database['db']): RequestHandler =>
  async (req, res, next) => {
    // The same answer for "no such garage" and "not yours", so IDs cannot be probed.
    const notFound = new AppError(404, 'GARAGE_NOT_FOUND', 'This garage was not found.');
    const garageId = z.uuid().safeParse(req.params.garageId);
    if (!garageId.success) throw notFound;

    const [member] = await db
      .select({ role: garageMembers.role })
      .from(garageMembers)
      .where(
        and(
          eq(garageMembers.garageId, garageId.data),
          eq(garageMembers.userId, signedIn(res).userId),
        ),
      );
    if (!member || !isRole(member.role)) throw notFound;

    res.locals.garage = { id: garageId.data, role: member.role } satisfies GarageAccess;
    next();
  };

export const requirePermission =
  (permission: Permission): RequestHandler =>
  (_req, res, next) => {
    if (!can(garageAccess(res).role, permission)) {
      throw new AppError(403, 'FORBIDDEN', 'Your role does not allow this.');
    }
    next();
  };
