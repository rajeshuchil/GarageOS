import { can, type Permission } from '@garageos/shared';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/shared/empty-state';
import { requireAccount } from './server-account';

/** Checks the role on the server before a restricted page is rendered. */
export async function Allowed({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const { garage } = await requireAccount();
  if (can(garage.role, permission)) return children;
  return (
    <div className="bg-card rounded-lg border">
      <EmptyState icon={Lock} title="You do not have access to this page" className="py-14">
        Your role in {garage.name} does not include it. Ask the garage owner if you need it.
      </EmptyState>
    </div>
  );
}
