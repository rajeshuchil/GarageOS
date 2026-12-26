'use client';

import { Menu, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useGarage, type DemoMode } from '@/features/garage/garage-provider';
import { JobCardSheet } from '@/features/job-cards/job-card-sheet';
import { NewJobDialog } from '@/features/job-cards/new-job-dialog';
import { formatDate } from '@/lib/format';
import { saveCookie, SIDEBAR_COOKIE } from '@/lib/preferences';
import { cn } from '@/lib/utils';
import { CommandMenu } from './command-menu';
import { NotificationMenu, QuickCreate, ThemeSwitcher, UserMenu } from './header-menus';
import { pageTitle } from './nav-config';
import { Sidebar, SidebarContent } from './sidebar';

/** True on Apple devices. The server cannot know, so it assumes false. */
const useIsMac = () =>
  useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false,
  );

export function AppShell({
  initialCollapsed,
  children,
}: {
  initialCollapsed: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { snapshot, setSearchOpen, isDemo } = useGarage();

  // "Back" can restore a frozen copy of a page from before signing out. Load it again instead.
  useEffect(() => {
    if (isDemo) return;
    const reload = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener('pageshow', reload);
    return () => window.removeEventListener('pageshow', reload);
  }, [isDemo]);
  const isMac = useIsMac();

  const toggle = () => {
    saveCookie(SIDEBAR_COOKIE, collapsed ? 'expanded' : 'collapsed');
    setCollapsed(!collapsed);
  };

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="bg-card sr-only z-50 rounded-md border px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar collapsed={collapsed} onToggle={toggle} />

      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent
          side="left"
          className="bg-sidebar text-sidebar-foreground border-0 [&>button]:text-sidebar-foreground"
        >
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <DialogDescription className="sr-only">Go to another page</DialogDescription>
          <SidebarContent onNavigate={() => setDrawerOpen(false)} />
        </DialogContent>
      </Dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-3 sm:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu aria-hidden />
          </Button>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex items-center gap-2 text-sm whitespace-nowrap">
              <li className="text-muted-foreground hidden truncate xl:block">
                {snapshot.garage.name}
              </li>
              <li aria-hidden className="text-muted-foreground hidden xl:block">
                /
              </li>
              <li aria-current="page" className="truncate font-medium">
                {pageTitle(pathname)}
              </li>
            </ol>
          </nav>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="border-input text-muted-foreground hover:bg-accent hidden h-9 w-72 items-center gap-2 rounded-md border px-3 text-sm md:flex"
          >
            <Search aria-hidden className="size-4" />
            <span className="min-w-0 flex-1 truncate text-left">Search jobs and vehicles</span>
            <kbd className="rounded-sm border px-1.5 font-sans text-xs">
              {isMac ? '⌘ K' : 'Ctrl K'}
            </kbd>
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            aria-label="Search"
            onClick={() => setSearchOpen(true)}
          >
            <Search aria-hidden />
          </Button>
          <QuickCreate />
          <NotificationMenu />
          <ThemeSwitcher />
          <UserMenu />
        </header>

        {isDemo && <DemoBar />}
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[96rem] flex-1 px-3 py-4 outline-none sm:px-5 sm:py-5"
        >
          {children}
        </main>
      </div>

      <CommandMenu />
      <JobCardSheet />
      <NewJobDialog />
    </div>
  );
}

const MODES: { value: DemoMode; label: string }[] = [
  { value: 'populated', label: 'Busy garage' },
  { value: 'new', label: 'New garage' },
];

/** Says clearly that the records are invented, and switches between the two previews. */
function DemoBar() {
  const { mode, setMode, snapshot } = useGarage();
  return (
    <div className="flex items-center justify-between gap-3 border-b px-3 py-1 text-xs sm:px-5">
      <p className="text-muted-foreground min-w-0">
        <strong className="bg-warning-soft text-warning rounded-sm px-1.5 py-0.5 font-semibold">
          Demo data
        </strong>
        <span className="ml-2 hidden md:inline">
          Invented records as of {formatDate(snapshot.today)}. Nothing is saved.
        </span>
        <Link href="/dashboard" className="text-primary ml-2 font-medium underline">
          Exit demo
        </Link>
      </p>
      <div role="group" aria-label="Demo preview" className="bg-card flex rounded-md border p-0.5">
        {MODES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              'h-7 rounded-sm px-2.5 text-xs font-medium whitespace-nowrap',
              mode === value ? 'bg-foreground text-background' : 'text-muted-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
