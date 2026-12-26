import type { ReactNode } from 'react';
import { Allowed } from '@/features/account/allowed';

export default function Layout({ children }: { children: ReactNode }) {
  return <Allowed permission="customers:manage">{children}</Allowed>;
}
