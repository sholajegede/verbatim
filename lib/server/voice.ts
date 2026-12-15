import { generateSpeech } from 'ai';
import { createPlotweaver } from 'plotweaver-ai-provider';
import { splitMixed } from './mixed';
import { isLanguage, type Language } from '@/lib/languages';
import type { Heard, Segment, Spoken } from '@/lib/types';

export const DEFAULT_BASE_URL = 'https://api.plotweaver.app/v1';
const SPEECH_CHUNK = 260;
const TRANSLATION_CHUNK = 500;
const PARALLEL = 4;
const PCM_RATE = 24_000;
const PAUSE_SECONDS = 0.15;

export class VoiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'VoiceError';
  }
}

export interface Voice {
  /** Transcribes one turn with timed segments, the language of each, and an English version. */
  hear(audio: Uint8Array, keyterms: string[]): Promise<Heard>;
  translate(text: string, source: Language, target: Language): Promise<string>;
  /** Reads text aloud in a native voice for the language. */
  speak(text: string, language: Language, voice?: string): Promise<Spoken>;
  /** Reads several stretches in one voice, each in its own language, as one recording. */
  speakParts(parts: { text: string; language: Language }[], voice?: string): Promise<Spoken>;
}

interface RawSegment {
  start?: number;
  end?: number;
  text?: string;
  language?: string | null;
  languages?: string[] | null;
}

interface RawTranscription {
  text?: string;
  detected_language?: string | null;
  languages_detected?: string[] | null;
  segments?: RawSegment[] | null;
}

export function createVoice(apiKey: string, fetchFn: typeof fetch = fetch, baseUrl = DEFAULT_BASE_URL): Voice {
  async function call(path: string, init: RequestInit, attempt = 0): Promise<Response> {
    const response = await fetchFn(`${baseUrl}${path}`, {
      ...init,
      headers: { 'X-API-Key': apiKey, ...(init.headers ?? {}) },
    });
    if (response.status === 429 && attempt === 0) {
      const wait = Math.min(Number(response.headers.get('retry-after')) || 2, 5);
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      return call(path, init, 1);
    }
    if (!response.ok) throw new VoiceError(`Plotweaver ${path} failed (${response.status})`, response.status);
    return response;
  }

  async function translateChunk(text: string, source: Language, target: Language): Promise<string> {
    const response = await call('/translations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, source_language: source, target_language: target }),
    });
    const body = (await response.json()) as { translated_text?: string };
    if (!body.translated_text) throw new VoiceError('Plotweaver returned no translation', 502);
    return body.translated_text;
  }

  async function translate(text: string, source: Language, target: Language): Promise<string> {
    if (source === target || !text.trim()) return text;
    const parts = await inParallel(chunks(text, TRANSLATION_CHUNK), (chunk) => translateChunk(chunk, source, target));
    return parts.join(' ');
  }

  const plotweaver = createPlotweaver({ apiKey, fetch: fetchFn, baseURL: baseUrl });

  async function speakChunk(text: string, language: Language, voice?: string): Promise<Uint8Array> {
    const { audio } = await generateSpeech({
      model: plotweaver.speech(),
      text,
      language,
      voice,
      outputFormat: 'pcm',
      maxRetries: 1,
    });
    return audio.uint8Array;
  }

  return {
    translate,

    async hear(audio, keyterms) {
      const form = new FormData();
      form.append('file', new Blob([audio as BlobPart], { type: 'audio/wav' }), 'turn.wav');
      form.append('response_format', 'json');
      form.append('timestamps', 'segment');
      if (keyterms.length) form.append('keyterms', JSON.stringify(keyterms.slice(0, 20)));
      const response = await call('/transcriptions', { method: 'POST', body: form });
      const raw = (await response.json()) as RawTranscription;
      const read = readTranscription(raw);
      // Plotweaver gives a segment one language, so Yorùbá, Igbo or Hausa words inside a Pidgin
      // sentence are split out and translated from their own language.
      const segments = read.segments.flatMap(splitMixed);
      const languages = [...new Set([...read.languages, ...segments.map((s) => s.language)])];
      const heard = { ...read, segments, languages };

      // Translate each stretch from its own language. English stretches stay as they were said.
      const english = await inParallel(heard.segments, (segment) => translate(segment.text, segment.language, 'en'));
      return {
        ...heard,
        english: english.join(' ').replace(/\s+/g, ' ').trim(),
        translated: heard.segments.some((s) => s.language !== 'en'),
      };
    },

    async speak(text, language, voice) {
      const pieces = await inParallel(chunks(text, SPEECH_CHUNK), (piece) => speakChunk(piece, language, voice));
      const wav = pcmToWav(joinWithPauses(pieces, PCM_RATE, PAUSE_SECONDS), PCM_RATE);
      return { language, audio: Buffer.from(wav).toString('base64') };
    },

    async speakParts(parts, voice) {
      const work = parts.flatMap((part) => chunks(part.text, SPEECH_CHUNK).map((text) => ({ text, language: part.language })));
      const pieces = await inParallel(work, (piece) => speakChunk(piece.text, piece.language, voice));
      const wav = pcmToWav(joinWithPauses(pieces, PCM_RATE, PAUSE_SECONDS), PCM_RATE);
      return { language: parts[0]?.language ?? 'en', audio: Buffer.from(wav).toString('base64') };
    },
  };
}

/** Turns Plotweaver's response into segments that always carry a language we know. */
export function readTranscription(raw: RawTranscription): Omit<Heard, 'english' | 'translated'> {
  const overall: Language = isLanguage(raw.detected_language) ? raw.detected_language : 'en';
  const text = (raw.text ?? '').trim();
  const rawSegments = (raw.segments ?? []).filter((s) => (s.text ?? '').trim());
  const segments: Segment[] = rawSegments.length
    ? rawSegments.map((s) => {
        const own = isLanguage(s.language) ? s.language : (s.languages ?? []).find(isLanguage);
        return { start: s.start ?? 0, end: s.end ?? 0, text: (s.text ?? '').trim(), language: own ?? overall };
      })
    : text
      ? [{ start: 0, end: 0, text, language: overall }]
      : [];

  // Rank languages by how much was said in each.
  const weight = new Map<Language, number>();
  for (const s of segments) weight.set(s.language, (weight.get(s.language) ?? 0) + s.text.length);
  for (const code of raw.languages_detected ?? []) if (isLanguage(code) && !weight.has(code)) weight.set(code, 0);
  const languages = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code);

  return {
    text: text || segments.map((s) => s.text).join(' '),
    language: languages[0] ?? overall,
    languages: languages.length ? languages : [overall],
    segments,
  };
}

export async function inParallel<T, R>(items: T[], work: (item: T) => Promise<R>, limit = PARALLEL): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Joins 16-bit PCM pieces with a short silence between sentences. */
export function joinWithPauses(pieces: Uint8Array[], rate: number, seconds: number): Uint8Array {
  const gap = Math.round(rate * seconds) * 2;
  const total = pieces.reduce((sum, p) => sum + p.length, 0) + gap * Math.max(0, pieces.length - 1);
  const out = new Uint8Array(total);
  let offset = 0;
  pieces.forEach((piece, i) => {
    out.set(piece, offset);
    offset += piece.length + (i < pieces.length - 1 ? gap : 0);
  });
  return out;
}

/** Wraps raw 16-bit mono PCM in a WAV header so any browser can play it. */
export function pcmToWav(pcm: Uint8Array, rate: number): Uint8Array {
  const length = pcm.length - (pcm.length % 2);
  const out = new Uint8Array(44 + length);
  const view = new DataView(out.buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) out[offset + i] = value.charCodeAt(i);
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length, true);
  out.set(pcm.subarray(0, length), 44);
  return out;
}

/** Splits at sentence ends so each request gets whole sentences. */
export function chunks(text: string, max: number): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > max) {
      out.push(current.trim());
      current = '';
    }
    if (sentence.length > max) {
      for (let i = 0; i < sentence.length; i += max) out.push(sentence.slice(i, i + max).trim());
      continue;
    }
    current += sentence;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
