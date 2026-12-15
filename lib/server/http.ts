import { APICallError } from 'ai';
import { ConfigError } from './env';
import { VoiceError } from './voice';

export function fail(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/** Turns an upstream failure into an answer the page can show, and logs the detail. */
export function failFrom(error: unknown, step: string): Response {
  if (error instanceof ConfigError) return fail(500, error.message);
  console.error(`${step} failed:`, error);
  if (error instanceof VoiceError) {
    return fail(error.status === 429 ? 503 : 502, 'Plotweaver is busy. Try again in a moment.');
  }
  if (APICallError.isInstance(error)) {
    const busy = error.statusCode === 429 || error.statusCode === 529;
    return fail(busy ? 503 : 502, busy ? 'The service is busy. Try again in a moment.' : `${step} failed.`);
  }
  return fail(500, `${step} failed.`);
}
