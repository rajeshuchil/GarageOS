import type { ReactNode } from 'react';
import { Allowed } from '@/features/account/allowed';

export default function Layout({ children }: { children: ReactNode }) {
  return <Allowed permission="vehicles:manage">{children}</Allowed>;
}
