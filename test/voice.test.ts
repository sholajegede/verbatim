import { describe, expect, it } from 'vitest';
import { createVoice, readTranscription } from '@/lib/server/voice';

describe('readTranscription', () => {
  it('keeps the language of each segment and ranks languages by how much was said', () => {
    const heard = readTranscription({
      text: 'I dey my shop that evening. Ẹ jọ̀ọ́, I close by seven.',
      detected_language: 'pcm',
      languages_detected: ['pcm', 'yo'],
      segments: [
        { start: 0, end: 2.1, text: 'I dey my shop that evening.', language: 'pcm' },
        { start: 2.1, end: 2.9, text: 'Ẹ jọ̀ọ́,', language: 'yo' },
        { start: 2.9, end: 4, text: 'I close by seven.', language: 'pcm' },
      ],
    });
    expect(heard.language).toBe('pcm');
    expect(heard.languages).toEqual(['pcm', 'yo']);
    expect(heard.segments.map((s) => s.language)).toEqual(['pcm', 'yo', 'pcm']);
  });

  it('falls back to the whole text when there are no segments', () => {
    const heard = readTranscription({ text: 'Yes, my lord.', detected_language: 'en' });
    expect(heard.segments).toEqual([{ start: 0, end: 0, text: 'Yes, my lord.', language: 'en' }]);
    expect(heard.languages).toEqual(['en']);
  });

  it('uses the segment languages list or the overall language when a segment has none', () => {
    const heard = readTranscription({
      text: 'a b',
      detected_language: 'ha',
      segments: [
        { start: 0, end: 1, text: 'a', language: null, languages: ['xx', 'ig'] },
        { start: 1, end: 2, text: 'b' },
      ],
    });
    expect(heard.segments.map((s) => s.language)).toEqual(['ig', 'ha']);
  });
});

describe('createVoice().hear', () => {
  it('translates each segment from its own language and leaves English as it was', async () => {
    const translated: { text: string; source: string }[] = [];
    const fake: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/transcriptions')) {
        const form = init?.body as FormData;
        expect(form.get('timestamps')).toBe('segment');
        return Response.json({
          text: 'Where were you? I dey my shop.',
          detected_language: 'pcm',
          segments: [
            { start: 0, end: 1, text: 'Where were you?', language: 'en' },
            { start: 1, end: 2, text: 'I dey my shop.', language: 'pcm' },
          ],
        });
      }
      if (url.endsWith('/translations')) {
        const body = JSON.parse(String(init?.body)) as { text: string; source_language: string };
        translated.push({ text: body.text, source: body.source_language });
        return Response.json({ translated_text: 'I was at my shop.' });
      }
      throw new Error(`unexpected ${url}`);
    };
    const heard = await createVoice('key', fake).hear(new Uint8Array([1, 2]), []);
    expect(translated).toEqual([{ text: 'I dey my shop.', source: 'pcm' }]);
    expect(heard.english).toBe('Where were you? I was at my shop.');
    expect(heard.translated).toBe(true);
  });
});
