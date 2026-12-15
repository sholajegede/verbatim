import type { Metadata } from 'next';
import { RecordsTable } from '@/components/records-table';
import { CASE_TYPES } from '@/lib/types';
import { listCourts, listRecords } from '@/lib/server/store';

export const metadata: Metadata = { title: 'Verbatim · Records' };

export default async function Records({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const filter = { q: p.q?.trim() || undefined, court: p.court || undefined, type: p.type || undefined, status: p.status || undefined, flagged: p.flagged === '1' };
  const [rows, courts] = await Promise.all([listRecords(filter), listCourts()]);
  return (
    <>
      <h1 className="display">Records</h1>
      <p className="admin-lead">Search by case number or title. Open a record to read it, see the interpreter checks, or download it with its fingerprint.</p>
      <form className="filters" method="get">
        <div className="field">
          <label htmlFor="q">Case number or title</label>
          <input id="q" name="q" defaultValue={filter.q} />
        </div>
        <div className="field">
          <label htmlFor="court">Court</label>
          <select id="court" name="court" defaultValue={filter.court ?? ''}>
            <option value="">All courts</option>
            {courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="type">Type</label>
          <select id="type" name="type" defaultValue={filter.type ?? ''}>
            <option value="">All types</option>
            {CASE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={filter.status ?? ''}>
            <option value="">Open and closed</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        <label className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center', height: 38 }}>
          <input type="checkbox" name="flagged" value="1" defaultChecked={filter.flagged} /> Flagged only
        </label>
        <button type="submit" className="btn small solid" style={{ height: 38 }}>Search</button>
      </form>
      <RecordsTable rows={rows} empty="No records match." />
    </>
  );
}
