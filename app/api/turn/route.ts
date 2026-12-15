import { gate } from '@/lib/server/gate';
import { fail, failFrom } from '@/lib/server/http';
import { voice } from '@/lib/server/models';
import { requestContext, track } from '@/lib/server/usage';

export const runtime = 'nodejs';
export const maxDuration = 60;

// About two and a half minutes of 16 kHz mono WAV.
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

/** Transcribes one turn, keeps the language of every stretch, and adds an English version. */
export async function POST(request: Request): Promise<Response> {
  const blocked = await gate();
  if (blocked) return blocked;
  const form = await request.formData().catch(() => null);
  const audio = form?.get('audio');
  if (!(audio instanceof File) || audio.size === 0) return fail(400, 'Send the turn as "audio".');
  if (audio.size > MAX_AUDIO_BYTES) return fail(413, 'Keep each turn under two and a half minutes.');
  const keyterms = String(form?.get('keyterms') ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  try {
    const bytes = new Uint8Array(await audio.arrayBuffer());
    const heard = await voice().hear(bytes, keyterms);
    if (heard.text.replace(/[^\p{L}\p{N}]/gu, '').length < 2) {
      return fail(422, 'Nothing was heard in that turn. Record it again.');
    }
    // A WAV header gives the bytes per second at offset 28, so the length of the turn is free to count.
    const byteRate = bytes.length > 44 ? new DataView(bytes.buffer, bytes.byteOffset).getUint32(28, true) : 0;
    const seconds = byteRate ? (bytes.length - 44) / byteRate : 0;
    track({ kind: 'turn', ...requestContext(request), language: heard.languages.join('+'), amount: seconds });
    return Response.json(heard);
  } catch (error) {
    track({ kind: 'error', ...requestContext(request), path: '/api/turn', detail: (error as Error).message });
    return failFrom(error, 'Transcribing');
  }
}
