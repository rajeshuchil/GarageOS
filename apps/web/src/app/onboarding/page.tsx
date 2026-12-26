import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ThemeSwitcher } from '@/components/layout/header-menus';
import { LogoMark } from '@/components/shared/logo';
import { getMe } from '@/features/account/server-account';
import { SignOutButton } from '@/features/account/sign-out-button';
import { OnboardingWizard } from '@/features/onboarding/onboarding-wizard';

export const metadata: Metadata = { title: 'Set up your garage' };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const me = await getMe();
  if (!me) redirect('/login');
  const adding = (await searchParams).add === '1';
  const hasGarage = me.memberships.length > 0;
  if (hasGarage && !adding) redirect('/dashboard');

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 py-4">
      <header className="flex items-center gap-2">
        <LogoMark />
        <span className="flex-1 font-semibold">GarageOS</span>
        <ThemeSwitcher />
        <SignOutButton />
      </header>
      <main className="grid gap-5 pb-10">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {hasGarage ? 'Add another garage' : `Welcome, ${me.user.name.split(' ')[0]}`}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {hasGarage
              ? 'Its customers, team and records stay separate from your other garages.'
              : 'Set up your garage. It takes about two minutes.'}
          </p>
          {hasGarage && (
            <Link href="/dashboard" className="text-primary mt-2 inline-block text-sm font-medium">
              ← Cancel and go back
            </Link>
          )}
        </div>
        <OnboardingWizard
          email={me.user.email}
          storageKey={`garageos-onboarding:${me.user.id}${adding ? ':add' : ''}`}
        />
        <p className="text-muted-foreground text-sm">
          Joining someone else’s garage? Open the invitation link they sent you instead.
        </p>
      </main>
    </div>
  );
}
