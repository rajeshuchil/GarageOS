import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-5">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">Check the address, or go back to the start page.</p>
      <Button asChild>
        <Link href="/">Go to start page</Link>
      </Button>
    </main>
  );
}
