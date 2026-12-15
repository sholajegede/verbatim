'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { count } from '@/lib/client/visitor';

/** Counts a page view for the owner's usage page, with where the visitor came from. */
export function PageView() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith('/admin') || path.startsWith('/owner')) return;
    const params = new URLSearchParams(window.location.search);
    let source = params.get('ref') ?? params.get('utm_source') ?? '';
    if (!source && document.referrer) {
      try {
        const host = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (host !== window.location.hostname) source = host;
      } catch {
        // A referrer that is not a URL is left out.
      }
    }
    count('view', undefined, { path, source: source || undefined });
  }, [path]);
  return null;
}
