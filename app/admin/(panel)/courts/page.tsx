import type { Metadata } from 'next';
import Link from 'next/link';
import { createCourt } from '@/app/actions';
import { ActionForm } from '@/components/forms';
import { listCourts } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Courts' };

export default async function Courts() {
  const courts = await listCourts();
  return (
    <>
      <h1 className="display">Courts</h1>
      <p className="admin-lead">Each courtroom or interview room gets its own records. Clerks belong to one court and their records are filed under it.</p>
      <ActionForm action={createCourt} submit="Add court">
        <h2>Add a court</h2>
        <div className="form-row">
          <div className="field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" placeholder="For example Magistrate Court 3" required />
          </div>
          <div className="field">
            <label htmlFor="location">Where</label>
            <input id="location" name="location" placeholder="For example Ikeja, Lagos" />
          </div>
        </div>
      </ActionForm>
      {courts.length === 0 ? (
        <p className="hint">No courts yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Court</th><th>Where</th><th>Clerks</th><th>Records</th></tr>
          </thead>
          <tbody>
            {courts.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/admin/records?court=${c.id}`}>{c.name}</Link></td>
                <td>{c.location || '—'}</td>
                <td>{c.clerks}</td>
                <td>{c.records}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
