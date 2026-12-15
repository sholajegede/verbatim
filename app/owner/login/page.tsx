import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ownerSignIn } from '@/app/actions';
import { Nav } from '@/components/brand';
import { ActionForm } from '@/components/forms';
import { isOwner } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Verbatim · Usage sign in', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function OwnerLogin() {
  if (await isOwner()) redirect('/owner');
  return (
    <>
      <Nav app />
      <main className="wrap">
        <div className="signin">
          <h1 className="display">Usage</h1>
          <p className="hint">For whoever runs this copy of Verbatim. How many people visit, play the samples and record turns.</p>
          <ActionForm action={ownerSignIn} submit="Sign in" resetOnOk={false}>
            <div className="field">
              <label htmlFor="password">Owner password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
