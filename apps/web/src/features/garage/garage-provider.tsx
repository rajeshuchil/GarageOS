'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { demoSnapshot, newGarageSnapshot } from '@/demo/snapshot';
import type { GarageSnapshot } from './types';

export type DemoMode = 'populated' | 'new';
export const DEMO_MODE_COOKIE = 'garageos-demo';

export function saveCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

interface GarageContext {
  snapshot: GarageSnapshot;
  mode: DemoMode;
  setMode: (mode: DemoMode) => void;
  /** The job card shown in the side drawer, if any. */
  openJobId: string | null;
  openJob: (id: string | null) => void;
  newJobOpen: boolean;
  setNewJobOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const Context = createContext<GarageContext | null>(null);

/**
 * The one place pages get garage records from. Today it hands out demo data; later it will
 * load the same shapes from the API with TanStack Query, and the pages will not change.
 */
export function GarageProvider({
  initialMode = 'populated',
  children,
}: {
  initialMode?: DemoMode;
  children: ReactNode;
}) {
  const [mode, setModeState] = useState(initialMode);
  const [openJobId, openJob] = useState<string | null>(null);
  const [newJobOpen, setNewJobOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const value = useMemo<GarageContext>(
    () => ({
      snapshot: mode === 'new' ? newGarageSnapshot : demoSnapshot,
      mode,
      setMode: (next) => {
        // A cookie, so the server renders the right view and the page does not flash.
        saveCookie(DEMO_MODE_COOKIE, next);
        setModeState(next);
        openJob(null);
      },
      openJobId,
      openJob,
      newJobOpen,
      setNewJobOpen,
      searchOpen,
      setSearchOpen,
    }),
    [mode, openJobId, newJobOpen, searchOpen],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useGarage() {
  const context = useContext(Context);
  if (!context) throw new Error('useGarage must be used inside GarageProvider');
  return context;
}
