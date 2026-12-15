import { db } from './db';

/*
 * Usage for whoever runs this copy of Verbatim, at /owner. It counts what people do (pages opened,
 * samples played, turns heard, checks run) and never what was said: no words, no audio, no IP address.
 * It is on only when OWNER_PASSWORD is set, so a court's own install keeps none of it unless it asks to.
 */

export const USAGE_KINDS = ['view', 'sample', 'download', 'turn', 'check', 'readback', 'record', 'error'] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

export interface UsageEvent {
  kind: UsageKind;
  visitor?: string | null;
  path?: string | null;
  source?: string | null;
  country?: string | null;
  city?: string | null;
  language?: string | null;
  detail?: string | null;
  amount?: number | null;
}

export function usageOn(): boolean {
  return Boolean(process.env.OWNER_PASSWORD);
}

const clip = (value: string | null | undefined, max = 120) => (value ? value.slice(0, max) : null);

/** Who sent the request, as far as counting goes: an anonymous id the browser keeps for one visit, and the country. */
export function requestContext(request: Request): Pick<UsageEvent, 'visitor' | 'country' | 'city'> {
  const city = request.headers.get('x-vercel-ip-city');
  return {
    visitor: clip(request.headers.get('x-vb-visitor'), 40),
    country: clip(request.headers.get('x-vercel-ip-country'), 8),
    city: city ? clip(decodeURIComponent(city), 60) : null,
  };
}

/** Counts one event. Never throws and never slows the request it belongs to. */
export function track(event: UsageEvent): void {
  if (!usageOn()) return;
  void db()
    .then((d) =>
      d.query(
        'insert into usage (kind, visitor, path, source, country, city, language, detail, amount) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [
          event.kind,
          clip(event.visitor, 40),
          clip(event.path),
          clip(event.source),
          clip(event.country, 8),
          clip(event.city, 60),
          clip(event.language, 40),
          clip(event.detail, 200),
          event.amount ?? null,
        ],
      ),
    )
    .catch((error) => console.error('Counting usage failed:', error));
}

// ---------- Reading it back ----------

export interface Count {
  label: string;
  count: number;
}

export interface DayRow {
  day: string;
  visitors: number;
  views: number;
  turns: number;
  checks: number;
}

export async function usageReport(days: number) {
  const d = await db();
  const since = `now() - interval '${Math.max(1, Math.min(365, Math.floor(days)))} days'`;
  const one = async (sql: string) => (await d.query<{ n: number }>(sql))[0]?.n ?? 0;
  const list = (sql: string) => d.query<Count>(sql);

  const [visitors, views, samples, turns, minutes, checks, flagged, readbacks, downloads, records, errors] = await Promise.all([
    one(`select count(distinct visitor)::int as n from usage where at > ${since} and visitor is not null`),
    one(`select count(*)::int as n from usage where kind = 'view' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'sample' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'turn' and at > ${since}`),
    one(`select coalesce(round((sum(amount) / 60)::numeric, 1), 0)::float as n from usage where kind = 'turn' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'check' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'check' and detail <> 'faithful' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'readback' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'download' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'record' and at > ${since}`),
    one(`select count(*)::int as n from usage where kind = 'error' and at > ${since}`),
  ]);

  const [byDay, sources, places, pages, languages, hearings, verdicts, recentErrors] = await Promise.all([
    d.query<DayRow>(
      `select to_char(date_trunc('day', at at time zone 'Africa/Lagos'), 'YYYY-MM-DD') as day,
         count(distinct visitor)::int as visitors,
         count(*) filter (where kind = 'view')::int as views,
         count(*) filter (where kind = 'turn')::int as turns,
         count(*) filter (where kind = 'check')::int as checks
       from usage where at > ${since} group by 1 order by 1 desc`,
    ),
    list(`select coalesce(source, 'Direct') as label, count(distinct coalesce(visitor, id::text))::int as count from usage where kind = 'view' and at > ${since} group by 1 order by 2 desc limit 12`),
    list(`select concat_ws(', ', city, country) as label, count(distinct coalesce(visitor, id::text))::int as count from usage where country is not null and at > ${since} group by 1 order by 2 desc limit 12`),
    list(`select path as label, count(*)::int as count from usage where kind = 'view' and at > ${since} group by 1 order by 2 desc limit 12`),
    list(`select language as label, count(*)::int as count from usage where kind = 'turn' and at > ${since} group by 1 order by 2 desc limit 12`),
    list(`select detail as label, count(*)::int as count from usage where kind = 'sample' and at > ${since} group by 1 order by 2 desc`),
    list(`select detail as label, count(*)::int as count from usage where kind = 'check' and at > ${since} group by 1 order by 2 desc`),
    d.query<{ at: Date; path: string; detail: string }>(`select at, path, detail from usage where kind = 'error' and at > ${since} order by at desc limit 15`),
  ]);

  return {
    totals: { visitors, views, samples, turns, minutes, checks, flagged, readbacks, downloads, records, errors },
    byDay,
    sources,
    places,
    pages,
    languages,
    hearings,
    verdicts,
    recentErrors,
  };
}
