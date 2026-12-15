import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { adminSignIn } from '@/app/actions';
import { Nav } from '@/components/brand';
import { ActionForm } from '@/components/forms';
import { isAdmin } from '@/lib/server/auth';

export const metadata: Metadata = { title: 'Verbatim · Registrar sign in' };
export const dynamic = 'force-dynamic';

export default async function AdminLogin() {
  if (await isAdmin()) redirect('/admin');
  return (
    <>
      <Nav app />
      <main className="wrap">
        <div className="signin">
          <h1 className="display">Court admin</h1>
          <p className="hint">For the registrar. Add courtrooms and clerks, and open, search and export every record.</p>
          <ActionForm action={adminSignIn} submit="Sign in" resetOnOk={false}>
            <div className="field">
              <label htmlFor="password">Admin password</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
