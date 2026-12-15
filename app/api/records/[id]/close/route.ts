import { currentClerk } from '@/lib/server/auth';
import { fail } from '@/lib/server/http';
import { closeRecord, RecordClosedError } from '@/lib/server/store';

export const runtime = 'nodejs';

/** Closes a record for good. After this it can be read and exported, never changed. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const clerk = await currentClerk();
  if (!clerk) return fail(401, 'Sign in as a clerk to close records.');
  const { id } = await params;
  try {
    return Response.json({ fingerprint: await closeRecord(clerk, id) });
  } catch (error) {
    if (error instanceof RecordClosedError) return fail(409, error.message);
    console.error('Closing a record failed:', error);
    return fail(500, 'Closing the record failed.');
  }
}
