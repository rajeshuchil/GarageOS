import { createAccessControl } from 'better-auth/plugins/access';

// Better Auth checks these for its own invitation and membership actions. They must agree with
// PERMISSIONS in packages/shared, where only owners hold "team:manage" and "garage:update".
const statements = {
  organization: ['update', 'delete'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
  team: [],
  ac: [],
} as const;

export const ac = createAccessControl(statements);

export const roles = {
  owner: ac.newRole({
    organization: ['update'],
    member: ['create', 'update', 'delete'],
    invitation: ['create', 'cancel'],
  }),
  manager: ac.newRole({ organization: [], member: [], invitation: [] }),
  mechanic: ac.newRole({ organization: [], member: [], invitation: [] }),
};
