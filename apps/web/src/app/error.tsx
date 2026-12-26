'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-5">
      <h1 className="text-2xl font-semibold">This page could not be shown</h1>
      <p className="text-muted-foreground">
        Try again. If it keeps happening, restart the app and look for errors in the terminal.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
