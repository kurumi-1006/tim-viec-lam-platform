'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export function DashboardAwareFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname?.split('/').includes('dashboard')) return null;
  return children;
}
