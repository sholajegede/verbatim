import { gate } from '@/lib/server/gate';
import { z } from 'zod';
import { checkInterpretation } from '@/lib/server/check';
import { fail, failFrom } from '@/lib/server/http';
import { checker } from '@/lib/server/models';
import { LANGUAGES } from '@/lib/languages';
import { requestContext, track } from '@/lib/server/usage';

export const runtime = 'nodejs';
export const maxDuration = 60;

const codes = LANGUAGES.map((l) => l.code) as [string, ...string[]];
const body = z.object({
  witness: z.object({
    text: z.string().min(1).max(6000),
    language: z.enum(codes),
    english: z.string().min(1).max(6000),
  }),
  interpreter: z.string().min(1).max(6000),
});

/** Compares the interpreter's English with what the witness said. */
export async function POST(request: Request): Promise<Response> {
  const blocked = await gate();
  if (blocked) return blocked;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, 'Send the witness turn and the interpreter turn.');
  try {
    const input = parsed.data as Parameters<typeof checkInterpretation>[1];
    const result = await checkInterpretation(checker(), input);
    track({ kind: 'check', ...requestContext(request), language: input.witness.language, detail: result.verdict });
    return Response.json(result);
  } catch (error) {
    track({ kind: 'error', ...requestContext(request), path: '/api/check', detail: (error as Error).message });
    return failFrom(error, 'Checking the interpretation');
  }
}
