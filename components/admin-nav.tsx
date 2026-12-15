'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/records', label: 'Records' },
  { href: '/admin/courts', label: 'Courts' },
  { href: '/admin/clerks', label: 'Clerks' },
  { href: '/admin/verify', label: 'Check a record' },
  { href: '/admin/audit', label: 'Audit log' },
];

export function AdminNav({ footer }: { footer: React.ReactNode }) {
  const path = usePathname();
  const current = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  return (
    <nav className="admin-nav" aria-label="Court admin">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={current(l.href) ? 'page' : undefined}>
          {l.label}
        </Link>
      ))}
      <div className="who-line">{footer}</div>
    </nav>
  );
}
