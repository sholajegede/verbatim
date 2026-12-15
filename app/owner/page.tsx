import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ownerSignOut } from '@/app/actions';
import { Nav } from '@/components/brand';
import { languageLabel } from '@/lib/client/record';
import { when } from '@/lib/format';
import { isLanguage } from '@/lib/languages';
import { findSample } from '@/lib/samples';
import { isOwner } from '@/lib/server/auth';
import { usageOn, usageReport, type Count } from '@/lib/server/usage';

export const metadata: Metadata = { title: 'Verbatim · Usage', robots: { index: false } };
export const dynamic = 'force-dynamic';

const RANGES = [7, 30, 90];

const languages = (codes: string) =>
  codes
    .split('+')
    .map((c) => (isLanguage(c) ? languageLabel(c) : c))
    .join(' + ');

function Breakdown({ title, rows, label = (s: string) => s, empty }: { title: string; rows: Count[]; label?: (s: string) => string; empty: string }) {
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div>
      <h2 className="display usage-h">{title}</h2>
      {rows.length === 0 ? (
        <p className="hint">{empty}</p>
      ) : (
        <table className="table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td>{label(r.label)}</td>
                <td style={{ width: '42%' }}>
                  <span className="usage-bar" style={{ width: `${(r.count / top) * 100}%` }} />
                </td>
                <td style={{ width: 48, textAlign: 'right' }}>{r.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default async function Usage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!(await isOwner())) redirect('/owner/login');
  const days = RANGES.includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const r = await usageReport(days);
  const t = r.totals;
  const topDay = Math.max(1, ...r.byDay.map((d) => d.visitors));

  return (
    <>
      <Nav
        app
        end={
          <form action={ownerSignOut}>
            <button type="submit" className="btn small">Sign out</button>
          </form>
        }
      />
      <main className="wrap usage">
        <div className="usage-head">
          <div>
            <h1 className="display">Usage</h1>
            <p className="admin-lead">
              What people did with Verbatim in the last {days} days. Counts only: no words, no audio and no IP addresses are kept.
              Visitors whose browser sends Do Not Track are not counted as visits.
            </p>
          </div>
          <nav className="usage-range" aria-label="Range">
            {RANGES.map((n) => (
              <Link key={n} href={`/owner?days=${n}`} aria-current={n === days ? 'page' : undefined}>
                {n} days
              </Link>
            ))}
          </nav>
        </div>
        {!usageOn() && <p className="error-text">OWNER_PASSWORD is not set, so nothing is being counted.</p>}

        <div className="stats">
          <div className="stat"><b>{t.visitors}</b><span>visits, {t.views} pages opened</span></div>
          <div className="stat"><b>{t.samples}</b><span>sample hearings played</span></div>
          <div className="stat"><b>{t.turns}</b><span>turns heard, {t.minutes} minutes of speech</span></div>
          <div className="stat"><b>{t.checks}</b><span>interpreter checks, {t.flagged} flagged</span></div>
        </div>
        <div className="stats">
          <div className="stat"><b>{t.readbacks}</b><span>read-backs</span></div>
          <div className="stat"><b>{t.downloads}</b><span>records downloaded</span></div>
          <div className="stat"><b>{t.records}</b><span>records saved by clerks</span></div>
          <div className="stat"><b>{t.errors}</b><span>errors</span></div>
        </div>

        <h2 className="display usage-h">By day</h2>
        {r.byDay.length === 0 ? (
          <p className="hint">Nothing yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Day</th><th>Visits</th><th /><th>Pages</th><th>Turns</th><th>Checks</th></tr>
              </thead>
              <tbody>
                {r.byDay.map((d) => (
                  <tr key={d.day}>
                    <td style={{ whiteSpace: 'nowrap' }}>{d.day}</td>
                    <td style={{ width: 60 }}>{d.visitors}</td>
                    <td style={{ width: '36%' }}><span className="usage-bar" style={{ width: `${(d.visitors / topDay) * 100}%` }} /></td>
                    <td>{d.views}</td>
                    <td>{d.turns}</td>
                    <td>{d.checks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="usage-grid">
          <Breakdown title="Where visits came from" rows={r.sources} empty="No visits yet." />
          <Breakdown title="Where visitors are" rows={r.places} empty="Shown once it runs on Vercel." />
          <Breakdown title="Languages heard" rows={r.languages} label={languages} empty="No turns yet." />
          <Breakdown title="Samples played" rows={r.hearings} label={(id) => findSample(id)?.title ?? id} empty="No samples played yet." />
          <Breakdown title="Interpreter checks" rows={r.verdicts} empty="No checks yet." />
          <Breakdown title="Pages" rows={r.pages} empty="No visits yet." />
        </div>

        <h2 className="display usage-h">Latest errors</h2>
        {r.recentErrors.length === 0 ? (
          <p className="hint">None.</p>
        ) : (
          <table className="table">
            <tbody>
              {r.recentErrors.map((e, i) => (
                <tr key={i}>
                  <td style={{ width: 190 }}>{when(e.at)}</td>
                  <td className="mono" style={{ fontSize: 12, textTransform: 'none' }}>{e.path}</td>
                  <td className="hint">{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </>
  );
}
