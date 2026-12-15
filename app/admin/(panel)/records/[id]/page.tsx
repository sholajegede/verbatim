import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EntryRow } from '@/components/entry';
import { when } from '@/lib/format';
import { ADMIN, audit, getRecord, listAudit } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Record' };

export default async function RecordDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await getRecord(id);
  if (!record) notFound();
  await audit(ADMIN, 'record.viewed', id);
  const history = await listAudit(id, 50);
  return (
    <>
      <p className="hint" style={{ marginBottom: 10 }}><Link href="/admin/records">Records</Link></p>
      <h1 className="display">{record.case_number || record.title || 'Untitled'}</h1>
      <p className="admin-lead">
        {record.case_number && record.title ? `${record.title} · ` : ''}
        {record.case_type} at {record.court_name ?? 'an unknown court'}, taken by {record.clerk_name ?? 'an unknown clerk'}. Started{' '}
        {when(record.started_at)}. {record.status === 'closed' ? `Closed ${when(record.closed_at)}, so it can no longer change.` : 'Still open.'}
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}>
        <a className="btn small solid" href={`/admin/records/${id}/download`}>Download with fingerprint</a>
        <span className="pill">{record.turns} turns</span>
        {record.checked > 0 && (
          <span className={`pill ${record.flagged ? 'flag' : 'ok'}`}>
            {record.flagged ? `${record.flagged} of ${record.checked} checks flagged` : `${record.checked} checks faithful`}
          </span>
        )}
        <span className="pill">{record.encrypted ? 'Encrypted at rest' : 'Not encrypted at rest'}</span>
      </div>
      <div className="fingerprint" style={{ marginBottom: 24 }}>Fingerprint: {record.fingerprint}</div>
      <section aria-label="Record of proceedings" style={{ borderBottom: '1px solid var(--line)' }}>
        {record.entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} timeZone={record.session.timeZone} />
        ))}
      </section>
      <h2 className="display" style={{ fontSize: 22, margin: '32px 0 12px' }}>Who touched this record</h2>
      <table className="table">
        <tbody>
          {history.map((a) => (
            <tr key={a.id}>
              <td style={{ width: 190 }}>{when(a.at)}</td>
              <td>{a.actor_name}</td>
              <td className="mono" style={{ fontSize: 12 }}>{a.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
