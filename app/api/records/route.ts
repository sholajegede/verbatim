import { currentClerk } from '@/lib/server/auth';
import { fail } from '@/lib/server/http';
import { RecordClosedError, saveRecord, saveSchema } from '@/lib/server/store';
import { requestContext, track } from '@/lib/server/usage';

export const runtime = 'nodejs';

/** Saves the clerk's open record. Called after every finished turn. */
export async function POST(request: Request): Promise<Response> {
  const clerk = await currentClerk();
  if (!clerk) return fail(401, 'Sign in as a clerk to save records.');
  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, 'That record could not be read.');
  try {
    const saved = await saveRecord(clerk, parsed.data);
    if (!parsed.data.id) track({ kind: 'record', ...requestContext(request), detail: parsed.data.caseType });
    return Response.json(saved);
  } catch (error) {
    if (error instanceof RecordClosedError) return fail(409, error.message);
    console.error('Saving a record failed:', error);
    return fail(500, 'Saving the record failed.');
  }
}
