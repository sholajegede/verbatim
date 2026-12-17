import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { clerkSignIn } from '@/app/actions';
import { Nav } from '@/components/brand';
import { ActionForm } from '@/components/forms';
import { HostedNotice } from '@/components/hosted-notice';
import { currentClerk } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Verbatim · Clerk sign in', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SignInPage() {
  if (await currentClerk()) redirect('/record');
  return (
    <>
      <HostedNotice />
      <Nav app end={<Link className="btn" href="/admin">Registrar</Link>} />
      <main className="wrap">
        <div className="signin">
          <h1 className="display">Clerk sign in</h1>
          <p className="hint">The registrar gives each clerk a username. Records you take are saved to your court after every turn.</p>
          <ActionForm action={clerkSignIn} submit="Sign in" className="form-card" resetOnOk={false}>
            <div className="field">
              <label htmlFor="username">Username</label>
              <input id="username" name="username" autoComplete="username" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
