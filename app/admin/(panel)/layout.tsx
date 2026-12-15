import { redirect } from 'next/navigation';
import { adminSignOut } from '@/app/actions';
import { AdminNav } from '@/components/admin-nav';
import { Nav } from '@/components/brand';
import { HostedNotice } from '@/components/hosted-notice';
import { isAdmin } from '@/lib/server/auth';
import { encryptionOn } from '@/lib/server/secure';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect('/admin/login');
  return (
    <>
      <HostedNotice />
      <Nav
        app
        end={
          <form action={adminSignOut}>
            <button type="submit" className="btn small">Sign out</button>
          </form>
        }
      />
      <main className="wrap admin">
        <AdminNav
          footer={
            <>
              Signed in as the registrar.
              <br />
              Records at rest: {encryptionOn() ? 'encrypted' : 'not encrypted (set RECORD_KEY)'}.
            </>
          }
        />
        <div>{children}</div>
      </main>
    </>
  );
}
