import type { Metadata } from 'next';
import { createClerk, resetPassword, toggleClerk } from '@/app/actions';
import { ActionForm, InlinePasswordReset } from '@/components/forms';
import { when } from '@/lib/format';
import { listClerks, listCourts } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Clerks' };

export default async function Clerks() {
  const [clerks, courts] = await Promise.all([listClerks(), listCourts()]);
  return (
    <>
      <h1 className="display">Clerks</h1>
      <p className="admin-lead">
        A clerk signs in at /signin and everything they record is saved to their court. Turning a clerk off signs them out at once. Their
        records stay.
      </p>
      <ActionForm action={createClerk} submit="Add clerk">
        <h2>Add a clerk</h2>
        <div className="form-row">
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" required />
          </div>
          <div className="field">
            <label htmlFor="court">Court</label>
            <select id="court" name="court" required defaultValue="">
              <option value="" disabled>{courts.length ? 'Pick a court' : 'Add a court first'}</option>
              {courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="off" placeholder="lowercase, no spaces" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" placeholder="At least 10 characters" required />
          </div>
        </div>
      </ActionForm>
      {clerks.length === 0 ? (
        <p className="hint">No clerks yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Clerk</th><th>Court</th><th>Records</th><th>Last sign in</th><th>Access</th><th>Password</th></tr>
            </thead>
            <tbody>
              {clerks.map((k) => (
                <tr key={k.id}>
                  <td>{k.name}<div className="hint mono">{k.username}</div></td>
                  <td>{k.court_name}</td>
                  <td>{k.records}</td>
                  <td>{when(k.last_seen)}</td>
                  <td>
                    <form action={toggleClerk}>
                      <input type="hidden" name="id" value={k.id} />
                      <input type="hidden" name="active" value={String(!k.active)} />
                      <button type="submit" className="btn small">{k.active ? 'Turn off' : 'Turn on'}</button>
                    </form>
                  </td>
                  <td><InlinePasswordReset id={k.id} action={resetPassword} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
