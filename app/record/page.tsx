import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { clerkSignOut } from '@/app/actions';
import { Nav } from '@/components/brand';
import { HostedNotice } from '@/components/hosted-notice';
import { RecordApp } from '@/components/record-app';
import { currentClerk } from '@/lib/server/auth';
import { config } from '@/lib/server/config';

export const metadata: Metadata = {
  title: 'Verbatim · Record of proceedings',
  description:
    'Record a hearing turn by turn in Yorùbá, Hausa, Igbo, Pidgin or English, with English beside each line and every interpreter turn checked. Sample hearings play without a microphone.',
  alternates: { canonical: '/record' },
};
export const dynamic = 'force-dynamic';

export default async function RecordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const clerk = await currentClerk();
  if (!clerk && config.requireSignIn()) redirect('/signin');
  const sample = typeof params.sample === 'string' ? params.sample : undefined;

  return (
    <>
      <HostedNotice />
      <Nav
        app
        end={
          clerk ? (
            <form action={clerkSignOut}>
              <button type="submit" className="btn small">Sign out</button>
            </form>
          ) : (
            <Link className="btn solid" href="/signin">Clerk sign in</Link>
          )
        }
      />
      <main>
        <RecordApp sample={sample} clerk={clerk ? { name: clerk.name, court: clerk.court_name } : null} />
      </main>
    </>
  );
}
