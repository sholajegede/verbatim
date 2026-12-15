import type { Language } from '@/lib/languages';
import type { Check, Heard, Spoken } from '@/lib/types';
import { visitHeaders } from './visitor';

async function read<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? 'Something went wrong. Try again.');
  return body;
}

export async function sendTurn(wav: Uint8Array, keyterms: string[]): Promise<Heard> {
  const form = new FormData();
  form.append('audio', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'turn.wav');
  form.append('keyterms', keyterms.join(','));
  return read<Heard>(await fetch('/api/turn', { method: 'POST', body: form, headers: visitHeaders() }));
}

export async function checkTurn(
  witness: { text: string; language: Language; english: string },
  interpreter: string,
): Promise<Check> {
  return read<Check>(
    await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...visitHeaders() },
      body: JSON.stringify({ witness, interpreter }),
    }),
  );
}

export async function speak(text: string, language: Language, voice?: string): Promise<Spoken> {
  return speakParts([{ text, language }], voice);
}

export async function speakParts(
  parts: { text: string; language: Language }[],
  voice?: string,
  purpose: 'readback' | 'sample' = 'readback',
): Promise<Spoken> {
  return read<Spoken>(
    await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...visitHeaders() },
      body: JSON.stringify({ parts, voice, purpose }),
    }),
  );
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Plays WAV bytes and resolves when playback ends. */
export function play(wav: Uint8Array, audio = new Audio()): Promise<void> {
  const url = URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' }));
  audio.src = url;
  return new Promise((resolve) => {
    const done = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
  });
}

export interface SaveBody {
  id?: string;
  caseNumber: string;
  title: string;
  caseType: string;
  startedAt: number;
  timeZone: string;
  entries: unknown[];
}

export async function saveRecord(body: SaveBody): Promise<{ id: string; fingerprint: string }> {
  return read(
    await fetch('/api/records', { method: 'POST', headers: { 'Content-Type': 'application/json', ...visitHeaders() }, body: JSON.stringify(body) }),
  );
}

export async function closeRecord(id: string): Promise<{ fingerprint: string }> {
  return read(await fetch(`/api/records/${id}/close`, { method: 'POST' }));
}
