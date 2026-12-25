import { dailyStats } from '@/lib/server/stats';
import { usageOn } from '@/lib/server/usage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/stats?from=YYYY-MM-DD with "Authorization: Bearer <STATS_SECRET>". At most the last 62 days. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.STATS_SECRET;
  if (!secret) return Response.json({ error: 'Stats are not set up' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!usageOn()) return Response.json({ rows: [] }, { headers: { 'Cache-Control': 'no-store' } });
  const earliest = new Date(Date.now() - 62 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const asked = new URL(request.url).searchParams.get('from');
  const from = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked > earliest ? asked : earliest;
  return Response.json({ rows: await dailyStats(from) }, { headers: { 'Cache-Control': 'no-store' } });
}
