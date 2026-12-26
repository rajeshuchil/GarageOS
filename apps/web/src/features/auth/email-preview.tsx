'use client';

import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api-client';

const schema = z.array(
  z.object({
    to: z.string(),
    subject: z.string(),
    text: z.string(),
    link: z.string(),
    sentAt: z.string(),
  }),
);

/** Stands in for an inbox while no email provider exists. The API serves it in development only. */
export function EmailPreview() {
  const emails = useQuery({
    queryKey: ['dev-emails'],
    queryFn: ({ signal }) => apiGet('/dev/emails', schema, signal),
    refetchInterval: 3000,
    retry: false,
  });

  return (
    <main className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)] gap-4 px-3 py-6 sm:px-5">
      <PageHeader
        title="Development emails"
        description="Nothing here was really sent. The list empties when the API restarts."
      />
      {emails.isError ? (
        <p role="alert" className="bg-card rounded-lg border p-4 text-sm">
          The preview is not available. It works only while the API runs in development mode.
        </p>
      ) : !emails.data?.length ? (
        <div className="bg-card rounded-lg border">
          <EmptyState icon={Mail} title="No emails yet">
            Register, invite someone or ask for a password reset.
          </EmptyState>
        </div>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {emails.data.map((mail) => (
            <li key={mail.link} className="bg-card grid min-w-0 gap-1 rounded-lg border p-4">
              <p className="text-muted-foreground text-xs break-all">To {mail.to}</p>
              <h2 className="font-semibold">{mail.subject}</h2>
              <p className="text-sm">{mail.text}</p>
              <Button asChild variant="outline" size="sm" className="mt-2 justify-self-start">
                <a href={mail.link}>Open link</a>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
