import type { Language } from '@/lib/languages';
import type { Segment } from '@/lib/types';

/*
 * Plotweaver gives each segment one language. A witness who answers in Pidgin and drops into Igbo
 * ("Biko, my lord…") or Yorùbá ("Ọlọ́run mọ̀") inside the same sentence gets one Pidgin segment, and
 * the Igbo or Yorùbá words come back untranslated. So Pidgin and English segments are split into
 * clauses, and a clause that is plainly Yorùbá, Igbo or Hausa is translated from that language.
 */

const IGBO_LETTERS = /[ịụṅỊỤṄ]/;
const HAUSA_LETTERS = /[ƙɗɓƴƘƊƁƳ]/;
const YORUBA_LETTERS = /[ẹṣẸṢ]|[aeiouọAEIOUỌn][̀́]|[àáèéìíòóùúǹńÀÁÈÉÌÍÒÓÙÚ]/;

const WORDS: [Language, RegExp][] = [
  ['ig', /\b(biko|chineke ?m?|chukwu|nna m|nne m|daalu|imela|ewoo|nwanne m|chim o)\b/i],
  ['ha', /\b(wallahi|walahi|innalillahi|sannu|haba|yauwa|don allah|nagode|na gode)\b/i],
  ['yo', /\b(jowo|e jo|olorun|oluwa|ejo o|e ma binu)\b/i],
];

/** The African language a clause is plainly in, judged by its letters and a few common words. */
export function clauseLanguage(clause: string): Language | null {
  const text = clause.normalize('NFD');
  const composed = clause.normalize('NFC');
  if (IGBO_LETTERS.test(composed)) return 'ig';
  if (HAUSA_LETTERS.test(composed)) return 'ha';
  if (YORUBA_LETTERS.test(composed) || YORUBA_LETTERS.test(text)) return 'yo';
  // Igbo also writes ọ, so a bare ọ with no tone marks is read as Igbo.
  if (/[ọỌ]/.test(composed)) return 'ig';
  for (const [language, words] of WORDS) if (words.test(composed.normalize('NFD').replace(/[̀-ͯ]/g, ''))) return language;
  return null;
}

/** Splits a Pidgin or English segment where it moves into Yorùbá, Igbo or Hausa. Other segments come back as they are. */
export function splitMixed(segment: Segment): Segment[] {
  if (segment.language !== 'pcm' && segment.language !== 'en') return [segment];
  const clauses = segment.text.match(/[^,.;!?]+[,.;!?]*\s*/g) ?? [segment.text];
  const parts: { text: string; language: Language }[] = [];
  for (const clause of clauses) {
    const language = clauseLanguage(clause) ?? segment.language;
    const last = parts[parts.length - 1];
    if (last && last.language === language) last.text += clause;
    else parts.push({ text: clause, language });
  }
  if (parts.length === 1) return [segment];

  // Share the segment's time between its parts by length, so read-back and the record stay in order.
  const total = parts.reduce((n, p) => n + p.text.length, 0) || 1;
  const span = segment.end - segment.start;
  let at = segment.start;
  return parts.map((part) => {
    const end = at + (span * part.text.length) / total;
    const piece: Segment = { start: at, end, text: part.text.trim(), language: part.language };
    at = end;
    return piece;
  });
}
