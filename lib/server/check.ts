import { generateText, Output, type LanguageModel } from 'ai';
import { z } from 'zod';
import { LANGUAGES, type Language } from '@/lib/languages';
import type { Check } from '@/lib/types';

const INSTRUCTIONS = `You check a court interpreter's English against what a witness said.
You get the witness's words as they were spoken, the language they were spoken in, a machine
translation of them into English, and the interpreter's English rendering of the same answer.

Compare meaning, not wording. A rendering is faithful when every fact, time, place, person,
amount, qualification and admission the witness gave is in it, and nothing is added. Third
person ("he says he was at his shop") is normal court practice and is not a fault.

Treat the machine translation as a guide, not as the truth: when the witness's own words and
the machine translation disagree, trust the witness's own words.

List each fact the interpreter left out in omitted, each thing the interpreter said that the
witness did not in added, and each place the interpreter's version says something different in
changed, quoting both sides briefly in English. Keep every item short and plain, the way a clerk
would note it. Do not list differences of style, tense or person.

verdict: faithful when nothing of substance is lost or added, incomplete when facts were left out
but nothing was altered, changed when the meaning was altered or something was added.
note: one plain sentence for the record that says what happened.

Numbers, amounts, names and spelled letters that differ are a change. Do not say in the note
whether a difference could be a mishearing: Verbatim adds that itself where it applies.

Speech recognition also sometimes adds a stray short sound at the very start or end of a turn
that is not a word the speaker meant (for example "ara", "ira" or "cm" after the last sentence).
A difference that is only such a stray token is not something the interpreter left out or added:
do not list it; the note may say that a stray sound was left out. A real word, however short, still counts.`

const schema = z.object({
  verdict: z.enum(['faithful', 'incomplete', 'changed']),
  omitted: z.array(z.string()),
  added: z.array(z.string()),
  changed: z.array(z.object({ witness: z.string(), interpreter: z.string() })),
  note: z.string(),
});

export interface CheckInput {
  witness: { text: string; language: Language; english: string };
  interpreter: string;
}

export async function checkInterpretation(model: LanguageModel, input: CheckInput): Promise<Check> {
  const label = LANGUAGES.find((l) => l.code === input.witness.language)?.label ?? input.witness.language;
  const prompt = [
    `WITNESS, AS SPOKEN (${label}):`,
    input.witness.text,
    '',
    'MACHINE TRANSLATION OF THE WITNESS:',
    input.witness.english,
    '',
    "INTERPRETER'S ENGLISH:",
    input.interpreter,
  ].join('\n');

  const { output } = await generateText({
    model,
    system: INSTRUCTIONS,
    prompt,
    output: Output.object({ schema }),
    temperature: 0,
    maxRetries: 1,
  });
  return settle(output);
}

/** Keeps the verdict consistent with the lists, whatever the model returned. */
export function settle(check: Check): Check {
  const clean = (items: string[]) => items.map((s) => s.trim()).filter(Boolean);
  const omitted = clean(check.omitted);
  const added = clean(check.added);
  const changed = check.changed.filter((c) => c.witness.trim() || c.interpreter.trim());
  let verdict = check.verdict;
  if (added.length || changed.length) verdict = 'changed';
  else if (omitted.length) verdict = 'incomplete';
  else verdict = 'faithful';
  let note = check.note.trim();
  if (changed.some((c) => mayBeMisheard(c.witness, c.interpreter))) {
    note = `${note} This may be a mishearing, so play the recording before relying on it.`.trim();
  }
  return { verdict, omitted, added, changed, note };
}

// Letters that speech recognition confuses, and the teen and ty numbers (fifteen, fifty).
const SOUND_ALIKE_LETTERS = ['bp', 'bv', 'dt', 'gj', 'mn', 'fs', 'ei', 'ai', 'ay', 'qu', 'cz'];

const tokens = (text: string) =>
  text
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, '$1')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

function numbersSoundAlike(a: number, b: number): boolean {
  while (a % 10 === 0 && b % 10 === 0 && a > 0 && b > 0) {
    a /= 10;
    b /= 10;
  }
  const [lo, hi] = a < b ? [a, b] : [b, a];
  return lo >= 13 && lo <= 19 && hi === (lo - 10) * 10;
}

/**
 * True when the witness's and interpreter's versions differ only in a sound-alike pair, such as
 * G for J or fifteen for fifty: a difference the recording should settle before anyone relies on it.
 */
export function mayBeMisheard(witness: string, interpreter: string): boolean {
  const w = tokens(witness);
  const i = tokens(interpreter);
  const onlyW = w.filter((t) => !i.includes(t));
  const onlyI = i.filter((t) => !w.includes(t));
  if (onlyW.length !== 1 || onlyI.length !== 1) return false;
  const [x, y] = [onlyW[0]!, onlyI[0]!];
  if (/^\d+$/.test(x) && /^\d+$/.test(y)) return numbersSoundAlike(Number(x), Number(y));
  if (x.length === 1 && y.length === 1) return SOUND_ALIKE_LETTERS.some((pair) => pair.includes(x) && pair.includes(y) && x !== y);
  return false;
}
