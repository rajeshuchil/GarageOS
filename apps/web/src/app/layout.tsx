import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'GarageOS', template: '%s · GarageOS' },
  description: 'Garage management software for Indian workshops and service centres.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // next-themes changes the class on <html> before React starts, which React would report.
    <html
      lang="en-IN"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
