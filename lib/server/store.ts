import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { formatRecord, languageLabel, type Entry, type Session } from '@/lib/client/record';
import { LANGUAGES } from '@/lib/languages';
import { CASE_TYPES, SPEAKERS } from '@/lib/types';
import { db } from './db';
import { checkPassword, hashPassword, open, seal, sha256 } from './secure';

export { CASE_TYPES } from '@/lib/types';

export interface Actor {
  type: 'admin' | 'clerk' | 'system';
  id?: string;
  name: string;
}

export const ADMIN: Actor = { type: 'admin', id: 'admin', name: 'Registrar' };

const newId = () => randomUUID().replace(/-/g, '').slice(0, 16);

// ---------- Audit ----------

export async function audit(actor: Actor, action: string, target = '', detail = ''): Promise<void> {
  const d = await db();
  await d.query('insert into audit (actor_type, actor_id, actor_name, action, target, detail) values ($1, $2, $3, $4, $5, $6)', [
    actor.type,
    actor.id ?? null,
    actor.name,
    action,
    target,
    detail,
  ]);
}

export interface AuditRow {
  id: string;
  at: Date;
  actor_type: string;
  actor_name: string;
  action: string;
  target: string;
  detail: string;
}

export async function listAudit(target?: string, limit = 200): Promise<AuditRow[]> {
  const d = await db();
  return target
    ? d.query<AuditRow>('select * from audit where target = $1 order by at desc limit $2', [target, limit])
    : d.query<AuditRow>('select * from audit order by at desc limit $1', [limit]);
}

// ---------- Courts and clerks ----------

export interface Court {
  id: string;
  name: string;
  location: string;
  clerks: number;
  records: number;
}

export async function listCourts(): Promise<Court[]> {
  const d = await db();
  return d.query<Court>(
    `select c.id, c.name, c.location,
       (select count(*)::int from clerks k where k.court_id = c.id) as clerks,
       (select count(*)::int from records r where r.court_id = c.id) as records
     from courts c order by c.name`,
  );
}

export async function addCourt(actor: Actor, name: string, location: string): Promise<string> {
  const id = newId();
  const d = await db();
  await d.query('insert into courts (id, name, location) values ($1, $2, $3)', [id, name.trim(), location.trim()]);
  await audit(actor, 'court.added', id, name.trim());
  return id;
}

export interface Clerk {
  id: string;
  name: string;
  username: string;
  court_id: string;
  court_name: string;
  active: boolean;
  last_seen: Date | null;
  records: number;
}

export async function listClerks(): Promise<Clerk[]> {
  const d = await db();
  return d.query<Clerk>(
    `select k.id, k.name, k.username, k.court_id, c.name as court_name, k.active, k.last_seen,
       (select count(*)::int from records r where r.clerk_id = k.id) as records
     from clerks k join courts c on c.id = k.court_id order by c.name, k.name`,
  );
}

export async function getClerk(id: string): Promise<Clerk | null> {
  const d = await db();
  const rows = await d.query<Clerk>(
    `select k.id, k.name, k.username, k.court_id, c.name as court_name, k.active, k.last_seen, 0 as records
     from clerks k join courts c on c.id = k.court_id where k.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export const usernameOk = (u: string) => /^[a-z0-9._-]{3,32}$/.test(u);

export async function addClerk(actor: Actor, input: { name: string; username: string; courtId: string; password: string }) {
  const id = newId();
  const d = await db();
  await d.query('insert into clerks (id, name, username, court_id, pass_hash) values ($1, $2, $3, $4, $5)', [
    id,
    input.name.trim(),
    input.username.trim().toLowerCase(),
    input.courtId,
    hashPassword(input.password),
  ]);
  await audit(actor, 'clerk.added', id, `${input.name.trim()} (${input.username.trim().toLowerCase()})`);
  return id;
}

export async function setClerkActive(actor: Actor, id: string, active: boolean): Promise<void> {
  const d = await db();
  await d.query('update clerks set active = $2 where id = $1', [id, active]);
  await audit(actor, active ? 'clerk.enabled' : 'clerk.disabled', id);
}

export async function resetClerkPassword(actor: Actor, id: string, password: string): Promise<void> {
  const d = await db();
  await d.query('update clerks set pass_hash = $2 where id = $1', [id, hashPassword(password)]);
  await audit(actor, 'clerk.password_reset', id);
}

/** Returns the clerk when the username and password match an active account. */
export async function signInClerk(username: string, password: string): Promise<Clerk | null> {
  const d = await db();
  const rows = await d.query<{ id: string; pass_hash: string; active: boolean }>(
    'select id, pass_hash, active from clerks where username = $1',
    [username.trim().toLowerCase()],
  );
  const row = rows[0];
  if (!row || !row.active || !checkPassword(password, row.pass_hash)) return null;
  await d.query('update clerks set last_seen = now() where id = $1', [row.id]);
  return getClerk(row.id);
}

// ---------- Records ----------

const codes = LANGUAGES.map((l) => l.code) as [string, ...string[]];
const speakers = SPEAKERS.map((s) => s.id) as [string, ...string[]];
const segment = z.object({ start: z.number(), end: z.number(), text: z.string().max(4000), language: z.enum(codes) });
const heard = z.object({
  text: z.string().max(8000),
  language: z.enum(codes),
  languages: z.array(z.enum(codes)).max(5),
  segments: z.array(segment).max(200),
  english: z.string().max(8000),
  translated: z.boolean(),
});
const check = z.object({
  verdict: z.enum(['faithful', 'incomplete', 'changed']),
  omitted: z.array(z.string().max(500)).max(40),
  added: z.array(z.string().max(500)).max(40),
  changed: z.array(z.object({ witness: z.string().max(500), interpreter: z.string().max(500) })).max(40),
  note: z.string().max(1000),
});
export const entrySchema = z.object({
  id: z.string().max(60),
  n: z.number().int().min(1),
  speaker: z.enum(speakers),
  at: z.number(),
  offset: z.number(),
  status: z.literal('done'),
  heard,
  check: z.object({ against: z.number().int(), status: z.literal('done'), result: check }).optional(),
});

export const saveSchema = z.object({
  id: z.string().max(40).optional(),
  caseNumber: z.string().max(120),
  title: z.string().max(200),
  caseType: z.enum(CASE_TYPES),
  startedAt: z.number(),
  timeZone: z.string().max(60).optional(),
  entries: z.array(entrySchema).max(2000),
});

export type SaveInput = z.infer<typeof saveSchema>;

export class RecordClosedError extends Error {}

interface Stored {
  session: Session;
  entries: Entry[];
}

function summarise(entries: Entry[]) {
  const checks = entries.filter((e) => e.check?.status === 'done' && e.check.result);
  const langs = new Set(entries.flatMap((e) => e.heard?.languages ?? []));
  return {
    turns: entries.length,
    checked: checks.length,
    flagged: checks.filter((e) => e.check!.result!.verdict !== 'faithful').length,
    languages: [...langs].map(languageLabel).join(', '),
  };
}

/** Creates or updates an open record. A closed record can never be written again. */
export async function saveRecord(clerk: Clerk, input: SaveInput): Promise<{ id: string; fingerprint: string }> {
  const d = await db();
  const entries = input.entries as Entry[];
  const session: Session = {
    caseTitle: input.title,
    caseNumber: input.caseNumber || undefined,
    caseType: input.caseType,
    court: clerk.court_name,
    startedAt: input.startedAt,
    timeZone: input.timeZone,
  };
  const text = formatRecord(session, entries);
  const fingerprint = sha256(text);
  const { body, encrypted } = seal(JSON.stringify({ session, entries } satisfies Stored));
  const stats = summarise(entries);

  if (input.id) {
    const rows = await d.query<{ status: string; clerk_id: string }>('select status, clerk_id from records where id = $1', [input.id]);
    const row = rows[0];
    if (row && row.status !== 'open') throw new RecordClosedError('This record is closed and cannot be changed.');
    if (row && row.clerk_id !== clerk.id) throw new RecordClosedError('Only the clerk who opened this record can add to it.');
    if (row) {
      await d.query(
        `update records set case_number = $2, title = $3, case_type = $4, updated_at = now(), turns = $5, checked = $6,
           flagged = $7, languages = $8, body = $9, encrypted = $10, fingerprint = $11 where id = $1`,
        [input.id, input.caseNumber, input.title, input.caseType, stats.turns, stats.checked, stats.flagged, stats.languages, body, encrypted, fingerprint],
      );
      return { id: input.id, fingerprint };
    }
  }
  const id = newId();
  await d.query(
    `insert into records (id, case_number, title, case_type, court_id, clerk_id, started_at, turns, checked, flagged, languages, body, encrypted, fingerprint)
     values ($1, $2, $3, $4, $5, $6, to_timestamp($7 / 1000.0), $8, $9, $10, $11, $12, $13, $14)`,
    [id, input.caseNumber, input.title, input.caseType, clerk.court_id, clerk.id, input.startedAt, stats.turns, stats.checked, stats.flagged, stats.languages, body, encrypted, fingerprint],
  );
  await audit({ type: 'clerk', id: clerk.id, name: clerk.name }, 'record.opened', id, input.caseNumber || input.title);
  return { id, fingerprint };
}

export async function closeRecord(clerk: Clerk, id: string): Promise<string> {
  const d = await db();
  const rows = await d.query<{ status: string; clerk_id: string; fingerprint: string }>(
    'select status, clerk_id, fingerprint from records where id = $1',
    [id],
  );
  const row = rows[0];
  if (!row) throw new RecordClosedError('There is no such record.');
  if (row.clerk_id !== clerk.id) throw new RecordClosedError('Only the clerk who opened this record can close it.');
  if (row.status !== 'open') return row.fingerprint;
  await d.query("update records set status = 'closed', closed_at = now() where id = $1", [id]);
  await audit({ type: 'clerk', id: clerk.id, name: clerk.name }, 'record.closed', id, row.fingerprint);
  return row.fingerprint;
}

export interface RecordRow {
  id: string;
  case_number: string;
  title: string;
  case_type: string;
  court_id: string | null;
  court_name: string | null;
  clerk_name: string | null;
  status: string;
  started_at: Date;
  updated_at: Date;
  closed_at: Date | null;
  turns: number;
  checked: number;
  flagged: number;
  languages: string;
  fingerprint: string;
  encrypted: boolean;
}

const RECORD_COLUMNS = `r.id, r.case_number, r.title, r.case_type, r.court_id, c.name as court_name, k.name as clerk_name,
  r.status, r.started_at, r.updated_at, r.closed_at, r.turns, r.checked, r.flagged, r.languages, r.fingerprint, r.encrypted`;

export async function listRecords(filter: { q?: string; court?: string; type?: string; flagged?: boolean; status?: string } = {}) {
  const d = await db();
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.q) {
    params.push(`%${filter.q.toLowerCase()}%`);
    where.push(`(lower(r.case_number) like $${params.length} or lower(r.title) like $${params.length})`);
  }
  if (filter.court) {
    params.push(filter.court);
    where.push(`r.court_id = $${params.length}`);
  }
  if (filter.type) {
    params.push(filter.type);
    where.push(`r.case_type = $${params.length}`);
  }
  if (filter.status) {
    params.push(filter.status);
    where.push(`r.status = $${params.length}`);
  }
  if (filter.flagged) where.push('r.flagged > 0');
  return d.query<RecordRow>(
    `select ${RECORD_COLUMNS} from records r left join courts c on c.id = r.court_id left join clerks k on k.id = r.clerk_id
     ${where.length ? `where ${where.join(' and ')}` : ''} order by r.updated_at desc limit 500`,
    params,
  );
}

export async function getRecord(id: string): Promise<(RecordRow & Stored) | null> {
  const d = await db();
  const rows = await d.query<RecordRow & { body: string }>(
    `select ${RECORD_COLUMNS}, r.body from records r left join courts c on c.id = r.court_id left join clerks k on k.id = r.clerk_id where r.id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const stored = JSON.parse(open(row.body, row.encrypted)) as Stored;
  return { ...row, ...stored };
}

export async function stats() {
  const d = await db();
  const [row] = await d.query<{
    records: number;
    open: number;
    checked: number;
    flagged: number;
    courts: number;
    clerks: number;
    today: number;
  }>(
    `select (select count(*)::int from records) as records,
       (select count(*)::int from records where status = 'open') as open,
       (select coalesce(sum(checked), 0)::int from records) as checked,
       (select coalesce(sum(flagged), 0)::int from records) as flagged,
       (select count(*)::int from courts) as courts,
       (select count(*)::int from clerks where active) as clerks,
       (select count(*)::int from records where started_at > now() - interval '1 day') as today`,
  );
  return row!;
}

// ---------- Verifying a downloaded record ----------

const FOOTER = '\nFingerprint (SHA-256 of everything above this line): ';

export interface Verification {
  intact: boolean;
  claimed: string | null;
  actual: string;
  record: RecordRow | null;
}

/** Recomputes a downloaded record's fingerprint and finds the stored record it came from. */
export async function verify(text: string): Promise<Verification> {
  const normalised = text.replace(/\r\n/g, '\n');
  const at = normalised.lastIndexOf(FOOTER);
  const body = at >= 0 ? normalised.slice(0, at) : normalised;
  const claimed = at >= 0 ? normalised.slice(at + FOOTER.length).trim().slice(0, 64) : null;
  const actual = sha256(body);
  const d = await db();
  const rows = await d.query<RecordRow>(
    `select ${RECORD_COLUMNS} from records r left join courts c on c.id = r.court_id left join clerks k on k.id = r.clerk_id where r.fingerprint = $1 limit 1`,
    [actual],
  );
  return { intact: claimed === actual, claimed, actual, record: rows[0] ?? null };
}
