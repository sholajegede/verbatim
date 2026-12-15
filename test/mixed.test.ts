import { describe, expect, it } from 'vitest';
import { clauseLanguage, splitMixed } from '@/lib/server/mixed';

const seg = (text: string, language: 'pcm' | 'en' | 'yo' = 'pcm') => ({ start: 0, end: 10, text, language });

describe('code-switched turns', () => {
  it('finds Yorùbá, Igbo and Hausa clauses', () => {
    expect(clauseLanguage('Ẹ jọ̀ọ́,')).toBe('yo');
    expect(clauseLanguage('Ọlọ́run mọ̀.')).toBe('yo');
    expect(clauseLanguage('Biko,')).toBe('ig');
    expect(clauseLanguage('Chinekem,')).toBe('ig');
    expect(clauseLanguage('Wallahi,')).toBe('ha');
    expect(clauseLanguage('I dey my shop for Oshodi market,')).toBeNull();
  });

  it('splits a Pidgin turn where the witness moves into Yorùbá', () => {
    const parts = splitMixed(seg('My lord, Ẹ jọ̀ọ́, I no do am, I dey my shop for Oshodi. Ọlọ́run mọ̀.'));
    expect(parts.map((p) => p.language)).toEqual(['pcm', 'yo', 'pcm', 'yo']);
    expect(parts[1]!.text).toBe('Ẹ jọ̀ọ́,');
    expect(parts[0]!.start).toBe(0);
    expect(parts[3]!.end).toBeCloseTo(10);
  });

  it('leaves plain Pidgin and whole Yorùbá segments alone', () => {
    expect(splitMixed(seg('I no reach house until ten.'))).toHaveLength(1);
    expect(splitMixed(seg('Bàbá mi ló kọ́ ilé àkọ́kọ́ níbẹ̀.', 'yo'))).toHaveLength(1);
  });
});
