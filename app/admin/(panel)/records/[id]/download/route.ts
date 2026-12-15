import { formatRecord } from '@/lib/client/record';
import { isAdmin } from '@/lib/server/auth';
import { fail } from '@/lib/server/http';
import { ADMIN, audit, getRecord } from '@/lib/server/store';

export const runtime = 'nodejs';

/** The stored record as text, with the fingerprint line a clerk's download carries. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!(await isAdmin())) return fail(401, 'Sign in as the registrar.');
  const { id } = await params;
  const record = await getRecord(id);
  if (!record) return fail(404, 'There is no such record.');
  const body = formatRecord(record.session, record.entries);
  await audit(ADMIN, 'record.downloaded', id, record.fingerprint);
  const name = (record.case_number || record.id).replace(/[^A-Za-z0-9._-]+/g, '-');
  return new Response(`${body}\nFingerprint (SHA-256 of everything above this line): ${record.fingerprint}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="verbatim-${name}.txt"`,
      'Cache-Control': 'no-store',
    },
  });
}
