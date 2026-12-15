import type { Metadata } from 'next';
import Link from 'next/link';
import { RecordsTable } from '@/components/records-table';
import { listCourts, listRecords, stats } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Court admin' };

export default async function Overview() {
  const [s, recent, courts] = await Promise.all([stats(), listRecords(), listCourts()]);
  const flagRate = s.checked ? Math.round((s.flagged / s.checked) * 100) : 0;
  return (
    <>
      <h1 className="display">Overview</h1>
      <p className="admin-lead">Every record taken in your courts, who took it, and how often the interpretation was flagged.</p>
      <div className="stats">
        <div className="stat"><b>{s.records}</b><span>records, {s.open} still open</span></div>
        <div className="stat"><b>{s.today}</b><span>started in the last day</span></div>
        <div className="stat"><b>{s.checked}</b><span>interpreter turns checked</span></div>
        <div className="stat"><b>{flagRate}%</b><span>{s.flagged} flagged for a closer look</span></div>
      </div>
      {courts.length === 0 ? (
        <div className="form-card">
          <h2>Start with a courtroom</h2>
          <p className="hint">Add the courts or rooms you record in, then give each clerk a sign in.</p>
          <div><Link className="btn small solid" href="/admin/courts">Add a court</Link></div>
        </div>
      ) : null}
      <h2 className="display" style={{ fontSize: 22, margin: '8px 0 12px' }}>Latest records</h2>
      <RecordsTable rows={recent.slice(0, 10)} empty="No records yet. They appear here as soon as a signed-in clerk records a turn." />
      {recent.length > 10 && <p><Link href="/admin/records">See all records</Link></p>}
    </>
  );
}
