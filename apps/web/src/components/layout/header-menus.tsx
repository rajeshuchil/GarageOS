'use client';

import {
  Activity,
  Bell,
  Car,
  IndianRupee,
  LogOut,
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
import { useState } from 'react';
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
import { comingSoon } from '@/lib/preview';
import { cn } from '@/lib/utils';

export function QuickCreate() {
  const { setNewJobOpen } = useGarage();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label="Create new">
          <Plus aria-hidden />
          <span className="hidden sm:inline">New</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setNewJobOpen(true)}>
          <ClipboardList aria-hidden /> Job card
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => comingSoon('Adding customers', 4)}>
          <UserPlus aria-hidden /> Customer
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => comingSoon('Adding vehicles', 4)}>
          <Car aria-hidden /> Vehicle
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => comingSoon('Recording payments', 8)}>
          <IndianRupee aria-hidden /> Payment
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NotificationMenu() {
  const { snapshot, openJob } = useGarage();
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
              else if (item.href) router.push(item.href);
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
  const { snapshot } = useGarage();
  const router = useRouter();
  const { ownerName, name } = snapshot.garage;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="bg-foreground text-background grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold"
        >
          {ownerName
            .split(' ')
            .map((word) => word[0])
            .join('')}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="text-foreground block text-sm">{ownerName}</span>
          Owner, {name}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push('/settings')}>
          <Settings aria-hidden /> Settings
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push('/system-status')}>
          <Activity aria-hidden /> System status
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <LogOut aria-hidden /> Sign out (Phase 3)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
