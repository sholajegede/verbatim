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

Both sides reach you through speech recognition, which can mishear letters and numbers that
sound alike (G and J, B and P, M and N, fifteen and fifty, thirteen and thirty). When a difference
is only that kind of sound-alike letter or number, still list it, but say in the note that it may
be a mishearing and the clerk should play the recording before relying on it. Numbers that sound
different when spoken (one hundred and fifty against two hundred and fifty) are a real change.
Mention mishearing or speech recognition in the note only when it applies, never to explain why
something is not one.

Speech recognition also sometimes adds a stray short sound at the very start or end of a turn
that is not a word the speaker meant (for example "ara", "ira" or "cm" after the last sentence).
A difference that is only such a stray token is not something the interpreter left out or added:
do not list it, and mention it in the note instead. A real word, however short, still counts.`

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
  return { verdict, omitted, added, changed, note: check.note.trim() };
}
