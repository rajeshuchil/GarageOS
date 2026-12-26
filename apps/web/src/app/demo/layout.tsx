import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { GarageProvider } from '@/features/garage/garage-provider';
import { DEMO_MODE_COOKIE, SIDEBAR_COOKIE } from '@/lib/preferences';

// The public demo: invented records, no sign-in, nothing stored.
export default async function DemoLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  return (
    <GarageProvider
      initialMode={store.get(DEMO_MODE_COOKIE)?.value === 'new' ? 'new' : 'populated'}
    >
      <AppShell initialCollapsed={store.get(SIDEBAR_COOKIE)?.value === 'collapsed'}>
        {children}
      </AppShell>
    </GarageProvider>
  );
}
