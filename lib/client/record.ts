import { LANGUAGES, type Language } from '@/lib/languages';
import { SPEAKERS, type Check, type Heard, type Speaker } from '@/lib/types';

export interface CheckState {
  /** The witness turn this interpreter turn was checked against. */
  against: number;
  status: 'working' | 'done' | 'error';
  result?: Check;
  error?: string;
}

export interface Entry {
  id: string;
  /** Turn number, from 1. */
  n: number;
  speaker: Speaker;
  /** When the turn started, as epoch milliseconds. */
  at: number;
  /** Seconds since the session started. */
  offset: number;
  status: 'working' | 'done' | 'error';
  heard?: Heard;
  error?: string;
  check?: CheckState;
}

export interface Session {
  caseTitle: string;
  court: string;
  startedAt: number;
  /** The time zone clock times are written in, so the server and the browser write the same record. */
  timeZone?: string;
  caseNumber?: string;
  caseType?: string;
}

export const languageLabel = (code: Language) => LANGUAGES.find((l) => l.code === code)?.label ?? code;
export const speakerLabel = (id: Speaker) => SPEAKERS.find((s) => s.id === id)?.label ?? id;

export const DEFAULT_TIME_ZONE = 'Africa/Lagos';

export function clock(ms: number, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(ms);
}

export function elapsed(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** The witness turn an interpreter turn renders: the latest witness turn before it. */
export function witnessBefore(entries: Entry[], n: number): Entry | undefined {
  return [...entries].reverse().find((e) => e.n < n && e.speaker === 'witness');
}

/** The record as plain text, the way it would be filed. Everything shown on screen is in it. */
export function formatRecord(session: Session, entries: Entry[]): string {
  const lines: string[] = [
    'VERBATIM RECORD',
    `Case: ${session.caseTitle || 'Untitled'}`,
    ...(session.caseNumber ? [`Case number: ${session.caseNumber}`] : []),
    ...(session.caseType ? [`Type: ${session.caseType}`] : []),
    `Court: ${session.court || 'Not given'}`,
    `Started: ${new Date(session.startedAt).toISOString()}`,
    `Times: ${session.timeZone ?? DEFAULT_TIME_ZONE}`,
    '',
  ];
  for (const e of entries) {
    if (e.status !== 'done' || !e.heard) continue;
    const h = e.heard;
    const langs = h.languages.map(languageLabel).join(', ');
    lines.push(`[${elapsed(e.offset)} | ${clock(e.at, session.timeZone)}] Turn ${e.n}. ${speakerLabel(e.speaker).toUpperCase()} (${langs})`);
    lines.push(`As spoken: ${h.text}`);
    if (h.translated) lines.push(`English (machine translation): ${h.english}`);
    const c = e.check;
    if (c?.status === 'done' && c.result) {
      const r = c.result;
      lines.push(`Interpreter check against turn ${c.against}: ${r.verdict.toUpperCase()}. ${r.note}`);
      for (const item of r.omitted) lines.push(`  Left out: ${item}`);
      for (const item of r.added) lines.push(`  Added: ${item}`);
      for (const item of r.changed) lines.push(`  Witness: ${item.witness} / Interpreter: ${item.interpreter}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** SHA-256 of the record text. Change one character and it changes. */
/** The language to read a turn back in: the African language in it, when there is one. */
export function readBackLanguage(languages: Language[], fallback: Language): Language {
  return languages.find((l) => l !== 'en') ?? fallback;
}

export async function fingerprint(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function exportRecord(session: Session, entries: Entry[]): Promise<string> {
  const body = formatRecord(session, entries);
  return `${body}\nFingerprint (SHA-256 of everything above this line): ${await fingerprint(body)}\n`;
}
