import { z } from 'zod';
import { requestContext, track, usageOn } from '@/lib/server/usage';

export const runtime = 'nodejs';

const body = z.object({
  kind: z.enum(['view', 'sample', 'download']),
  detail: z.string().max(80).optional(),
  path: z.string().max(120).optional(),
  source: z.string().max(80).optional(),
});

/** Counts what only the browser sees: a page opened, a sample played, a record downloaded. */
export async function POST(request: Request): Promise<Response> {
  if (!usageOn()) return new Response(null, { status: 204 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 204 });
  track({ ...parsed.data, ...requestContext(request) });
  return new Response(null, { status: 204 });
}
