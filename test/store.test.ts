import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportRecord } from '@/lib/client/record';
import type { SaveInput } from '@/lib/server/store';
import type { Entry } from '@/lib/client/record';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'verbatim-test-'));
process.env.RECORD_KEY = 'a test key that is long enough to use';

const store = await import('@/lib/server/store');
const { db } = await import('@/lib/server/db');

const entries: SaveInput['entries'] = [
  {
    id: 'a-1',
    n: 1,
    speaker: 'witness',
    at: Date.UTC(2026, 11, 15, 9, 0, 0),
    offset: 0,
    status: 'done',
    heard: { text: 'I dey for Oshodi market.', language: 'pcm', languages: ['pcm'], segments: [], english: 'I was at Oshodi market.', translated: true },
  },
  {
    id: 'a-2',
    n: 2,
    speaker: 'interpreter',
    at: Date.UTC(2026, 11, 15, 9, 0, 20),
    offset: 20,
    status: 'done',
    heard: { text: 'He was at the market.', language: 'en', languages: ['en'], segments: [], english: 'He was at the market.', translated: false },
    check: { against: 1, status: 'done', result: { verdict: 'incomplete', omitted: ['Oshodi'], added: [], changed: [], note: 'Left out where.' } },
  },
];

describe('court records', () => {
  let clerk: NonNullable<Awaited<ReturnType<typeof store.getClerk>>>;

  beforeAll(async () => {
    const courtId = await store.addCourt(store.ADMIN, 'Magistrate Court 3', 'Ikeja');
    await store.addClerk(store.ADMIN, { name: 'Ada Clerk', username: 'ada', courtId, password: 'long enough password' });
    const signedIn = await store.signInClerk('ada', 'long enough password');
    expect(signedIn).not.toBeNull();
    clerk = signedIn!;
  });

  it('refuses a wrong password and a turned-off clerk', async () => {
    expect(await store.signInClerk('ada', 'wrong password')).toBeNull();
    await store.setClerkActive(store.ADMIN, clerk.id, false);
    expect(await store.signInClerk('ada', 'long enough password')).toBeNull();
    await store.setClerkActive(store.ADMIN, clerk.id, true);
  });

  it('saves a record encrypted, and its fingerprint matches what the clerk downloads', async () => {
    const input = { caseNumber: 'MIK/12/2026', title: 'State v. Musa', caseType: 'Criminal trial' as const, startedAt: entries[0]!.at, timeZone: 'Africa/Lagos', entries };
    const { id, fingerprint } = await store.saveRecord(clerk, input);

    const [raw] = await (await db()).query<{ body: string; encrypted: boolean }>('select body, encrypted from records where id = $1', [id]);
    expect(raw!.encrypted).toBe(true);
    expect(raw!.body).not.toContain('Oshodi');

    const record = await store.getRecord(id);
    expect(record!.entries).toHaveLength(2);
    expect(record!.flagged).toBe(1);

    const download = await exportRecord(
      { caseTitle: 'State v. Musa', caseNumber: 'MIK/12/2026', caseType: 'Criminal trial', court: clerk.court_name, startedAt: input.startedAt, timeZone: 'Africa/Lagos' },
      entries as Entry[],
    );
    const check = await store.verify(download);
    expect(check.intact).toBe(true);
    expect(check.actual).toBe(fingerprint);
    expect(check.record?.id).toBe(id);

    const tampered = await store.verify(download.replace('Oshodi market', 'the market'));
    expect(tampered.intact).toBe(false);
    expect(tampered.record).toBeNull();
  });

  it('never changes a closed record', async () => {
    const { id } = await store.saveRecord(clerk, { caseNumber: 'X/1', title: 'Closed', caseType: 'Civil', startedAt: Date.now(), entries });
    await store.closeRecord(clerk, id);
    await expect(store.saveRecord(clerk, { id, caseNumber: 'X/1', title: 'Changed', caseType: 'Civil', startedAt: Date.now(), entries })).rejects.toThrow(
      store.RecordClosedError,
    );
    const actions = (await store.listAudit(id)).map((a) => a.action);
    expect(actions).toContain('record.closed');
  });
});
