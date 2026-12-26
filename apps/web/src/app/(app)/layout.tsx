import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { requireAccount } from '@/features/account/server-account';
import { emptySnapshot } from '@/features/garage/empty-snapshot';
import { GarageProvider } from '@/features/garage/garage-provider';
import { SIDEBAR_COOKIE } from '@/lib/preferences';

// Every page in this group needs a signed-in person who belongs to a garage.
export default async function ApplicationLayout({ children }: { children: ReactNode }) {
  const { me, garage } = await requireAccount();
  const store = await cookies();
  const snapshot = emptySnapshot({
    name: garage.name,
    location: `${garage.city}, ${garage.state}`,
    ownerName: me.user.name,
  });
  return (
    <GarageProvider key={garage.garageId} real={{ me, role: garage.role, snapshot }}>
      <AppShell initialCollapsed={store.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
        {children}
      </AppShell>
    </GarageProvider>
  );
}
