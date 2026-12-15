import type { Metadata } from 'next';
import Link from 'next/link';
import { when } from '@/lib/format';
import { listAudit } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Audit log' };

export default async function Audit() {
  const rows = await listAudit(undefined, 300);
  return (
    <>
      <h1 className="display">Audit log</h1>
      <p className="admin-lead">Every sign in, every record opened, closed, viewed or downloaded, and every change to courts and clerks. Nothing here can be edited.</p>
      {rows.length === 0 ? (
        <p className="hint">Nothing yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>When</th><th>Who</th><th>What</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{when(a.at)}</td>
                  <td>{a.actor_name}<div className="hint">{a.actor_type}</div></td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {a.action.startsWith('record.') && a.target ? <Link href={`/admin/records/${a.target}`}>{a.action}</Link> : a.action}
                  </td>
                  <td className="hint" style={{ wordBreak: 'break-all' }}>{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
