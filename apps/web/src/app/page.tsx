import { SystemStatus } from '@/features/system-status/system-status';

// Temporary development screen. Phase 2 replaces it with the real application.
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-5 py-12">
      <h1 className="text-4xl font-semibold tracking-tight">GarageOS</h1>
      <p className="text-muted-foreground mt-3 max-w-prose text-lg leading-relaxed">
        Software for running a garage: customers, vehicles, job cards, spare parts and invoices.
        This is a development build, and those features are not available yet.
      </p>
      <SystemStatus />
    </main>
  );
}
