import Link from 'next/link';
import type { ReactNode } from 'react';
import { ThemeSwitcher } from '@/components/layout/header-menus';
import { LogoMark } from '@/components/shared/logo';
import { JOB_STATUS } from '@/features/garage/status';

/** Sign-in and account pages: the form, beside what the product does for a vehicle. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <aside className="bg-sidebar text-sidebar-foreground hidden flex-col justify-between gap-10 p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <span className="text-lg font-semibold text-white">GarageOS</span>
        </div>
        <div>
          <p className="max-w-xs text-2xl leading-snug font-semibold text-white">
            Every vehicle, from arrival to handover.
          </p>
          <ol className="border-sidebar-border mt-6 border-t">
            {Object.values(JOB_STATUS)
              .slice(0, 6)
              .map(({ label, icon: Icon }) => (
                <li
                  key={label}
                  className="border-sidebar-border flex items-center gap-3 border-b py-2.5 text-sm"
                >
                  <Icon aria-hidden className="text-sidebar-muted size-4" />
                  {label}
                </li>
              ))}
          </ol>
        </div>
        <p className="text-sidebar-muted text-sm">
          <Link href="/demo" className="text-white underline underline-offset-4">
            Try the demo garage
          </Link>{' '}
          without an account.
        </p>
      </aside>
      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 lg:invisible">
            <LogoMark />
            <span className="font-semibold">GarageOS</span>
          </span>
          <ThemeSwitcher />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 pb-12">
          {children}
          <p className="text-muted-foreground mt-6 text-sm lg:hidden">
            <Link href="/demo" className="text-primary font-medium underline underline-offset-4">
              Try the demo garage
            </Link>{' '}
            without an account.
          </p>
        </main>
      </div>
    </div>
  );
}
