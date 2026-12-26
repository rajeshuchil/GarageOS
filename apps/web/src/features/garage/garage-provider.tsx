'use client';

import { can, type Me, type Permission, type Role } from '@garageos/shared';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { demoSnapshot, newGarageSnapshot } from '@/demo/snapshot';
import { DEMO_MODE_COOKIE, saveCookie } from '@/lib/preferences';
import type { GarageSnapshot } from './types';

export type DemoMode = 'populated' | 'new';

/** The signed-in person and the garage being shown. */
export interface RealGarage {
  me: Me;
  role: Role;
  snapshot: GarageSnapshot;
}

interface GarageContext {
  snapshot: GarageSnapshot;
  /** Null in the demo. */
  me: Me | null;
  isDemo: boolean;
  role: Role;
  can: (permission: Permission) => boolean;
  /** Keeps links inside the demo while the demo is open. */
  link: (path: string) => string;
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
 * The one place pages get garage records from. A signed-in person gets their own garage, which
 * has no business records yet. Without `real` this is the demo, with invented records.
 */
export function GarageProvider({
  real,
  initialMode = 'populated',
  children,
}: {
  real?: RealGarage;
  initialMode?: DemoMode;
  children: ReactNode;
}) {
  const [mode, setModeState] = useState(initialMode);
  const [openJobId, openJob] = useState<string | null>(null);
  const [newJobOpen, setNewJobOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const value = useMemo<GarageContext>(
    () => ({
      snapshot: real ? real.snapshot : mode === 'new' ? newGarageSnapshot : demoSnapshot,
      me: real?.me ?? null,
      isDemo: !real,
      role: real?.role ?? 'owner',
      can: (permission) => can(real?.role ?? 'owner', permission),
      link: (path) => (real ? path : `/demo${path}`),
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
    [real, mode, openJobId, newJobOpen, searchOpen],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useGarage() {
  const context = useContext(Context);
  if (!context) throw new Error('useGarage must be used inside GarageProvider');
  return context;
}
