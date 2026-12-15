import type { Language } from './languages';

export const SPEAKERS = [
  { id: 'judge', label: 'Judge' },
  { id: 'counsel', label: 'Counsel' },
  { id: 'witness', label: 'Witness' },
  { id: 'interpreter', label: 'Interpreter' },
  { id: 'officer', label: 'Officer' },
] as const;

export type Speaker = (typeof SPEAKERS)[number]['id'];

export function isSpeaker(value: unknown): value is Speaker {
  return typeof value === 'string' && SPEAKERS.some((s) => s.id === value);
}

/** One stretch of speech with the language Plotweaver heard in it. */
export interface Segment {
  start: number;
  end: number;
  text: string;
  language: Language;
}

/** What one turn at the microphone came out as. */
export interface Heard {
  text: string;
  /** The language most of the turn was in. */
  language: Language;
  /** Every language heard in the turn, most first. */
  languages: Language[];
  segments: Segment[];
  /** The turn in English. Machine translation when it was not said in English. */
  english: string;
  translated: boolean;
}

export interface Check {
  /** faithful: nothing of substance lost. incomplete: parts left out. changed: meaning altered. */
  verdict: 'faithful' | 'incomplete' | 'changed';
  /** Facts the witness gave that the interpreter left out, in English. */
  omitted: string[];
  /** Things the interpreter said that the witness did not. */
  added: string[];
  /** Places where the interpreter's version says something different. */
  changed: { witness: string; interpreter: string }[];
  /** One sentence for the record. */
  note: string;
}

export interface Spoken {
  language: Language;
  /** WAV, base64. */
  audio: string;
}

export const CASE_TYPES = [
  'Criminal trial',
  'Civil',
  'Tenancy',
  'Land dispute',
  'Family',
  'Police statement',
  'Arbitration',
  'Other',
] as const;

export type CaseType = (typeof CASE_TYPES)[number];
