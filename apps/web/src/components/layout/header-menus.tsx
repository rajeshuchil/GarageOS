'use client';

import {
  Activity,
  Bell,
  Car,
  IndianRupee,
  LogOut,
  Eye,
  Store,
  Monitor,
  Moon,
  Plus,
  Settings,
  Sun,
  UserPlus,
  ClipboardList,
  Check,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { ROLE_LABEL } from '@garageos/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useGarage } from '@/features/garage/garage-provider';
import { tasks } from '@/features/garage/selectors';
import { apiSend, messageOf } from '@/lib/api-client';
import { signOut } from '@/lib/auth-client';
import { initialsOf } from '@/lib/format';
import { comingSoon } from '@/lib/preview';
import { cn } from '@/lib/utils';

export function QuickCreate() {
  const { setNewJobOpen, can, isDemo } = useGarage();
  const router = useRouter();
  const add = (path: string, what: string) => () =>
    isDemo ? toast.info(`The demo saves nothing. ${what} in your own garage.`) : router.push(path);
  if (!can('jobs:manage')) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Create new">
          <Plus aria-hidden />
          <span className="hidden sm:inline">New</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => (isDemo ? setNewJobOpen(true) : router.push('/job-cards/new'))}
        >
          <ClipboardList aria-hidden /> Job card
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={add('/customers/new', 'Add customers')}>
          <UserPlus aria-hidden /> Customer
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={add('/vehicles/new', 'Add vehicles')}>
          <Car aria-hidden /> Vehicle
        </DropdownMenuItem>
        {can('finance:view') && (
          <DropdownMenuItem onSelect={() => comingSoon('Recording payments', 8)}>
            <IndianRupee aria-hidden /> Payment
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationMenu() {
  const { snapshot, openJob, link } = useGarage();
  const router = useRouter();
  // Read state lasts only until the page is reloaded; storing it needs the backend.
  const [read, setRead] = useState<string[]>([]);
  const items = tasks(snapshot).slice(0, 6);
  const unread = items.filter((item) => !read.includes(item.id));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          aria-label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
        >
          <Bell aria-hidden />
          {unread.length > 0 && (
            <span
              aria-hidden
              className="bg-destructive ring-card absolute top-1.5 right-1.5 size-2 rounded-full ring-2"
            />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1rem)]">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {items.length === 0 && (
          <p className="text-muted-foreground px-2.5 py-4 text-sm">
            Nothing yet. Reminders about approvals, pickups and stock appear here.
          </p>
        )}
        {items.map((item) => (
          <DropdownMenuItem
            key={item.id}
            className="items-start"
            onSelect={() => {
              setRead((ids) => [...ids, item.id]);
              if (item.jobId) openJob(item.jobId);
              else if (item.href) router.push(link(item.href));
            }}
          >
            <span
              aria-hidden
              className={cn(
                'mt-1.5 size-1.5 shrink-0 rounded-full',
                read.includes(item.id) ? 'bg-transparent' : 'bg-primary',
              )}
            />
            <span className="min-w-0">
              <span className="block font-medium">{item.title}</span>
              <span className="text-muted-foreground block text-xs">{item.detail}</span>
            </span>
          </DropdownMenuItem>
        ))}
        {unread.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                setRead(items.map((item) => item.id));
              }}
            >
              <Check aria-hidden /> Mark all as read
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Same as device', icon: Monitor },
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Change theme">
          {/* CSS picks the icon, so server and browser render the same HTML. */}
          <Sun aria-hidden className="dark:hidden" />
          <Moon aria-hidden className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {THEMES.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => setTheme(value)}>
            <Icon aria-hidden />
            <span className="flex-1">{label}</span>
            {theme === value && <Check aria-label="Selected" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserMenu() {
  const { snapshot, me, role, link } = useGarage();
  const router = useRouter();
  const { name: garageName, ownerName } = snapshot.garage;
  const person = me?.user.name ?? ownerName;

  const switchTo = async (garageId: string) => {
    try {
      await apiSend('PUT', '/me/active-garage', z.unknown(), { garageId });
      // A full page load, so nothing cached from the other garage can stay on screen.
      // A full page load on purpose: nothing cached from before may survive.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/dashboard');
    } catch (error) {
      toast.error(messageOf(error));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="bg-foreground text-background grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold"
        >
          {initialsOf(person)}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <span className="text-foreground block truncate text-sm">{person}</span>
          {me && <span className="block truncate">{me.user.email}</span>}
          <span className="block truncate">
            {ROLE_LABEL[role]}, {garageName}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {me && me.memberships.length > 1 && (
          <>
            <DropdownMenuLabel>Switch garage</DropdownMenuLabel>
            {me.memberships.map((m) => (
              <DropdownMenuItem
                key={m.garageId}
                onSelect={() => m.garageId !== me.activeGarageId && void switchTo(m.garageId)}
              >
                <Store aria-hidden />
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                {m.garageId === me.activeGarageId && <Check aria-label="Selected" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
          </>
        )}
        {me ? (
          <>
            <DropdownMenuItem onSelect={() => router.push('/settings')}>
              <Settings aria-hidden /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/onboarding?add=1')}>
              <Plus aria-hidden /> Add another garage
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/demo')}>
              <Eye aria-hidden /> View demo garage
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => router.push(link('/settings'))}>
              <Settings aria-hidden /> Settings
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push('/dashboard')}>
              <LogOut aria-hidden /> Exit demo
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem onSelect={() => router.push('/system-status')}>
          <Activity aria-hidden /> System status
        </DropdownMenuItem>
        {me && (
          <DropdownMenuItem onSelect={() => void signOut()}>
            <LogOut aria-hidden /> Sign out
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
