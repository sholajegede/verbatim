import Link from 'next/link';
import { when } from '@/lib/format';
import type { RecordRow } from '@/lib/server/store';

export function RecordsTable({ rows, empty }: { rows: RecordRow[]; empty: string }) {
  if (!rows.length) return <p className="hint">{empty}</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Case</th>
            <th>Court</th>
            <th>Clerk</th>
            <th>Turns</th>
            <th>Interpreter</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/admin/records/${r.id}`}>{r.case_number || r.title || 'Untitled'}</Link>
                <div className="hint">
                  {r.case_number && r.title ? `${r.title} · ` : ''}
                  {r.case_type} {r.status === 'open' ? <span className="pill">Open</span> : <span className="pill dark">Closed</span>}
                </div>
              </td>
              <td>{r.court_name ?? '—'}</td>
              <td>{r.clerk_name ?? '—'}</td>
              <td>
                {r.turns}
                <div className="hint">{r.languages}</div>
              </td>
              <td>
                {r.checked === 0 ? (
                  <span className="hint">No checks</span>
                ) : r.flagged > 0 ? (
                  <span className="pill flag">{r.flagged} of {r.checked} flagged</span>
                ) : (
                  <span className="pill ok">{r.checked} faithful</span>
                )}
              </td>
              <td>{when(r.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
