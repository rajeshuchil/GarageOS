/**
 * The one list of who may do what. The API enforces it; the website only uses it to hide
 * controls a person cannot use.
 */
export const ROLES = ['owner', 'manager', 'mechanic'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Manager',
  mechanic: 'Mechanic',
};

const EVERYONE = ROLES;
const OFFICE = ['owner', 'manager'] as const;
const OWNER = ['owner'] as const;

export const PERMISSIONS = {
  'dashboard:view': EVERYONE,
  'garage:view': EVERYONE,
  'garage:update': OWNER,
  'team:view': OFFICE,
  'team:manage': OWNER,
  'activity:view': OWNER,
  'subscription:manage': OWNER,
  // Used by later phases. Defined now so every module asks the same question.
  'work:view-assigned': EVERYONE,
  'work:update-assigned': EVERYONE,
  'customers:manage': OFFICE,
  // Mechanics get their assigned vehicles with job cards, not the whole directory.
  'vehicles:manage': OFFICE,
  'jobs:manage': OFFICE,
  'estimates:manage': OFFICE,
  'inventory:manage': OFFICE,
  'finance:view': OFFICE,
  'reports:view': OFFICE,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const isRole = (value: unknown): value is Role =>
  (ROLES as readonly unknown[]).includes(value);

export const can = (role: Role, permission: Permission) =>
  (PERMISSIONS[permission] as readonly Role[]).includes(role);
