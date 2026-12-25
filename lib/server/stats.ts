import { db } from './db';

/*
 * Daily counts for the PlotWeaver DevRel workstation, from the usage table:
 * pages opened, samples played, turns heard, interpreter checks and records
 * saved, by the utm_source a page view came with. Counts only, never what was said.
 */

export const STAT_METRICS: Record<string, string> = { view: 'views', sample: 'samples', turn: 'turns', check: 'checks', record: 'records' };

export type StatRow = { day: string; metric: string; source: string; value: number };

export function toRows(raw: { day: string; kind: string; source: string | null; n: number | string }[]): StatRow[] {
  return raw
    .filter((r) => STAT_METRICS[r.kind])
    .map((r) => ({ day: r.day, metric: STAT_METRICS[r.kind]!, source: (r.source || 'direct').toLowerCase().slice(0, 60), value: Number(r.n) }));
}

export async function dailyStats(from: string): Promise<StatRow[]> {
  const d = await db();
  const raw = await d.query<{ day: string; kind: string; source: string | null; n: number | string }>(
    `select to_char(at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as day, kind, source, count(*) as n
       from usage
      where at >= ($1::date - interval '1 hour')
        and kind = any($2)
      group by 1, 2, 3
      order by 1, 2, 3`,
    [from, Object.keys(STAT_METRICS)],
  );
  return toRows(raw);
}
