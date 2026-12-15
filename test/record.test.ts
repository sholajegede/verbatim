import { describe, expect, it } from 'vitest';
import { exportRecord, fingerprint, formatRecord, witnessBefore, type Entry } from '@/lib/client/record';

const session = { caseTitle: 'Sample hearing', court: 'Examination of a witness', startedAt: Date.UTC(2026, 11, 15, 9) };
const entries: Entry[] = [
  {
    id: 'a', n: 1, speaker: 'witness', at: session.startedAt + 5000, offset: 5, status: 'done',
    heard: { text: 'I dey my shop.', language: 'pcm', languages: ['pcm'], segments: [], english: 'I was at my shop.', translated: true },
  },
  {
    id: 'b', n: 2, speaker: 'interpreter', at: session.startedAt + 12000, offset: 12, status: 'done',
    heard: { text: 'He went home.', language: 'en', languages: ['en'], segments: [], english: 'He went home.', translated: false },
    check: { against: 1, status: 'done', result: { verdict: 'changed', omitted: [], added: [], changed: [{ witness: 'at his shop', interpreter: 'went home' }], note: 'The place was changed.' } },
  },
];

describe('the filed record', () => {
  it('keeps the words as spoken, the translation and the check', () => {
    const text = formatRecord(session, entries);
    expect(text).toContain('As spoken: I dey my shop.');
    expect(text).toContain('English (machine translation): I was at my shop.');
    expect(text).toContain('Interpreter check against turn 1: CHANGED. The place was changed.');
    expect(text).toContain('Witness: at his shop / Interpreter: went home');
    expect(text).not.toContain('English (machine translation): He went home.');
  });

  it('ends with a fingerprint that changes when one word changes', async () => {
    const out = await exportRecord(session, entries);
    const body = formatRecord(session, entries);
    expect(out.endsWith(`${await fingerprint(body)}\n`)).toBe(true);
    expect(await fingerprint(body.replace('shop.', 'house.'))).not.toBe(await fingerprint(body));
  });

  it('pairs an interpreter turn with the latest witness turn before it', () => {
    expect(witnessBefore(entries, 2)?.n).toBe(1);
    expect(witnessBefore(entries, 1)).toBeUndefined();
  });
});
