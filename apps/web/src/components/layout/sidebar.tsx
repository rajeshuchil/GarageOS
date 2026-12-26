'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoMark } from '@/components/shared/logo';
import { Tooltip } from '@/components/ui/tooltip';
import { useGarage } from '@/features/garage/garage-provider';
import { cn } from '@/lib/utils';
import { NAV_GROUPS } from './nav-config';

/** Brand, garage name and navigation. Used by the desktop sidebar and the mobile drawer. */
export function SidebarContent({
  collapsed = false,
  onNavigate,
  toggle,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  toggle?: ReactNode;
}) {
  const pathname = usePathname();
  const { garage } = useGarage().snapshot;
  const initials = garage.ownerName
    .split(' ')
    .map((word) => word[0])
    .join('');

  return (
    <>
      <div className={'flex h-14 shrink-0 items-center gap-2.5 px-4'}>
        <LogoMark />
        {!collapsed && <span className="text-[17px] font-semibold text-white">GarageOS</span>}
      </div>

      {!collapsed && (
        <div className="border-sidebar-border mx-3 mb-1 rounded-md border px-3 py-2">
          <p className="truncate text-sm font-medium text-white">{garage.name}</p>
          <p className="text-sidebar-muted truncate text-xs">{garage.location}</p>
        </div>
      )}

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-2">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.label ?? index} className={cn(index > 0 && 'mt-2')}>
            {group.label &&
              (collapsed ? (
                <div aria-hidden className="bg-sidebar-border mx-2 mb-3 h-px" />
              ) : (
                <p className="text-sidebar-muted px-3 pb-0.5 text-xs font-medium">{group.label}</p>
              ))}
            <ul className="grid gap-0.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                const link = (
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? label : undefined}
                    className={cn(
                      'relative flex h-10 items-center gap-3 rounded-md px-3 text-sm lg:h-8',
                      active
                        ? 'bg-sidebar-accent font-medium text-white'
                        : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-white',
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="bg-signal absolute inset-y-1.5 left-0 w-[3px] rounded-r"
                      />
                    )}
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {!collapsed && label}
                  </Link>
                );
                return (
                  <li key={href}>{collapsed ? <Tooltip label={label}>{link}</Tooltip> : link}</li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div
        className={cn(
          'border-sidebar-border flex shrink-0 items-center gap-2.5 border-t px-3 py-2',
          collapsed && 'flex-col',
        )}
      >
        <span
          aria-hidden
          className="bg-sidebar-accent grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
        >
          {initials}
        </span>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{garage.ownerName}</p>
            <p className="text-sidebar-muted text-xs">Owner</p>
          </div>
        )}
        {toggle}
      </div>
    </>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <aside
      className={cn(
        'bg-sidebar text-sidebar-foreground sticky top-0 hidden h-dvh shrink-0 flex-col transition-[width] duration-200 lg:flex',
        collapsed ? 'w-16' : 'w-58',
      )}
    >
      <SidebarContent
        collapsed={collapsed}
        toggle={
          <Tooltip label={label}>
            <button
              type="button"
              onClick={onToggle}
              aria-label={label}
              className="text-sidebar-muted hover:bg-sidebar-accent grid size-9 shrink-0 place-items-center rounded-md hover:text-white"
            >
              <Icon aria-hidden className="size-4" />
            </button>
          </Tooltip>
        }
      />
    </aside>
  );
}
