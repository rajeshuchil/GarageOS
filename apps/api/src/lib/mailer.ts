import type { Logger } from './logger';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  link: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
  /** Emails kept for the development preview, newest first. Always empty in production. */
  preview(): (Mail & { sentAt: string })[];
}

const KEPT = 50;

/**
 * No email provider exists yet. In development, emails are kept in memory and shown at
 * /dev/emails; they disappear when the API restarts. In production they are dropped, and the
 * link, which is as good as a password, is never written to the log.
 */
export function createMailer(mode: 'preview' | 'disabled', logger: Logger): Mailer {
  const outbox: (Mail & { sentAt: string })[] = [];
  return {
    async send(mail) {
      if (mode === 'disabled') {
        logger.warn({ subject: mail.subject }, 'Email not sent: no provider is configured');
        return;
      }
      outbox.unshift({ ...mail, sentAt: new Date().toISOString() });
      outbox.length = Math.min(outbox.length, KEPT);
      logger.info({ subject: mail.subject }, 'Email saved to the development preview');
    },
    preview: () => [...outbox],
  };
}
