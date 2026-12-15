import { gate } from '@/lib/server/gate';
import { z } from 'zod';
import { fail, failFrom } from '@/lib/server/http';
import { voice } from '@/lib/server/models';
import { LANGUAGES, type Language } from '@/lib/languages';
import type { Spoken } from '@/lib/types';
import { requestContext, track } from '@/lib/server/usage';

export const runtime = 'nodejs';
export const maxDuration = 60;

const codes = LANGUAGES.map((l) => l.code) as [string, ...string[]];
const part = z.object({ text: z.string().min(1).max(3000), language: z.enum(codes) });
const body = z.union([
  z.object({
    parts: z.array(part).min(1).max(12),
    voice: z.string().regex(/^[a-z0-9_-]{2,40}$/).optional(),
    purpose: z.enum(['readback', 'sample']).optional(),
  }),
  part.extend({ voice: z.string().regex(/^[a-z0-9_-]{2,40}$/).optional() }),
]);

// The sample hearings ask for the same lines again and again, so keep what was already voiced.
const cache = new Map<string, Spoken>();
const CACHE_LIMIT = 200;

/**
 * Reads text aloud in a native voice. Used for the read-back and to voice the sample hearings,
 * where one witness switches languages inside a turn and keeps the same voice throughout.
 */
export async function POST(request: Request): Promise<Response> {
  const blocked = await gate();
  if (blocked) return blocked;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, 'Send "text" and a "language", or a list of "parts".');
  const data = parsed.data;
  const parts = ('parts' in data ? data.parts : [{ text: data.text, language: data.language }]) as {
    text: string;
    language: Language;
  }[];
  const who = requestContext(request);
  if (!('purpose' in data) || data.purpose !== 'sample') track({ kind: 'readback', ...who, language: parts[0]!.language });
  const key = `${data.voice ?? ''}\n${parts.map((p) => `${p.language}:${p.text}`).join('\n')}`;
  const hit = cache.get(key);
  if (hit) return Response.json(hit);
  try {
    const v = voice();
    const spoken =
      parts.length === 1 ? await v.speak(parts[0]!.text, parts[0]!.language, data.voice) : await v.speakParts(parts, data.voice);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(key, spoken);
    return Response.json(spoken);
  } catch (error) {
    track({ kind: 'error', ...who, path: '/api/speak', detail: (error as Error).message });
    return failFrom(error, 'Reading aloud');
  }
}
