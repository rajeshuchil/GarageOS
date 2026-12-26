import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell, SIDEBAR_COOKIE } from '@/components/layout/app-shell';
import { DEMO_MODE_COOKIE, GarageProvider } from '@/features/garage/garage-provider';

// Reading the preferences here means the first paint is already correct.
export default async function ApplicationLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  return (
    <GarageProvider initialMode={jar.get(DEMO_MODE_COOKIE)?.value === 'new' ? 'new' : 'populated'}>
      <AppShell initialCollapsed={jar.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
        {children}
      </AppShell>
    </GarageProvider>
  );
}
