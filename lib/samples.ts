import type { Language } from './languages';
import type { Speaker } from './types';

/** A stretch of speech in one language. A turn can hold several when the speaker switches. */
export interface Part {
  language: Language;
  text: string;
}

export interface SampleTurn {
  speaker: Speaker;
  parts: Part[];
}

export interface SampleHearing {
  id: string;
  caseType: string;
  title: string;
  court: string;
  /** What the sample shows, in one line. */
  shows: string;
  languages: string;
  keyterms: string[];
  /** Plotweaver voice for each speaker. Every built-in voice speaks all five Nigerian languages. */
  voices: Partial<Record<Speaker, string>>;
  turns: SampleTurn[];
}

const en = (text: string): Part => ({ language: 'en', text });
const pcm = (text: string): Part => ({ language: 'pcm', text });
const yo = (text: string): Part => ({ language: 'yo', text });
const ig = (text: string): Part => ({ language: 'ig', text });
const ha = (text: string): Part => ({ language: 'ha', text });

/**
 * Four short hearings, voiced by Plotweaver and then run through the same steps as a real
 * recording. Each witness is frightened or worried, and slips from Pidgin into Yorùbá, Igbo or
 * Hausa the way people do when they are, so every turn mixes languages.
 */
export const SAMPLES: SampleHearing[] = [
  {
    id: 'theft',
    caseType: 'Criminal trial',
    title: 'Theft charge: the alibi',
    court: 'Magistrate court, examination of the accused',
    shows: 'The interpreter shortens the alibi and drops the times and places.',
    languages: 'Pidgin and Yorùbá',
    keyterms: ['Oshodi', 'Ikeja'],
    voices: { counsel: 'anthony', witness: 'tega', interpreter: 'bisola' },
    turns: [
      { speaker: 'counsel', parts: [en('Where were you on the evening of the fourteenth of March?')] },
      {
        speaker: 'witness',
        parts: [
          pcm('My lord,'),
          yo('ẹ jọ̀ọ́,'),
          pcm(
            'I no do am. That evening, I dey my shop for Oshodi market. I close around seven o’clock, then I go see my sister for Ikeja. I no reach house until ten.',
          ),
          yo('Ọlọ́run mọ̀.'),
        ],
      },
      { speaker: 'interpreter', parts: [en('He says he did not do it. He was at his shop that evening, and then he went home.')] },
      { speaker: 'counsel', parts: [en('Did anyone see you at the shop?')] },
      {
        speaker: 'witness',
        parts: [pcm('Yes. The woman wey dey sell pepper near my shop see me, and my apprentice dey with me until I close.')],
      },
      {
        speaker: 'interpreter',
        parts: [en('Yes. The woman who sells pepper near his shop saw him, and his apprentice was with him until he closed.')],
      },
    ],
  },
  {
    id: 'tenancy',
    caseType: 'Tenancy',
    title: 'Recovery of premises: unpaid rent',
    court: 'Magistrate court, landlord against tenant',
    shows: 'The interpreter gets the amount wrong and leaves out what she fears.',
    languages: 'Pidgin and Igbo',
    keyterms: ['naira'],
    voices: { judge: 'henry', counsel: 'joseph', witness: 'amarachi', interpreter: 'bisola' },
    turns: [
      { speaker: 'counsel', parts: [en('The landlord says you have not paid any rent since January. Is that true?')] },
      {
        speaker: 'witness',
        parts: [
          ig('Biko,'),
          pcm('my lord, that one no true. I pay two hundred and fifty thousand naira for January, and the receipt dey my bag.'),
          ig('Chineke m,'),
          pcm('if dem throw us comot, my children no go get place to sleep.'),
        ],
      },
      { speaker: 'interpreter', parts: [en('She says she paid one hundred and fifty thousand naira in January, and she has a receipt.')] },
      { speaker: 'judge', parts: [en('Show the court the receipt.')] },
      { speaker: 'witness', parts: [pcm('Yes, my lord. Na this one.')] },
      { speaker: 'interpreter', parts: [en('Yes, my lord. This is it.')] },
    ],
  },
  {
    id: 'accident',
    caseType: 'Police statement',
    title: 'Hit and run: an eyewitness statement',
    court: 'Police station, statement of a witness',
    shows: 'The interpreter adds something the witness never said.',
    languages: 'Pidgin and Hausa',
    keyterms: ['okada'],
    voices: { officer: 'emmanuel', witness: 'aliyu', interpreter: 'peter' },
    turns: [
      { speaker: 'officer', parts: [en('Tell me what you saw at the junction.')] },
      {
        speaker: 'witness',
        parts: [
          ha('Wallahi,'),
          pcm(
            'I see am with my own eye. The okada rider dey cross the road, the black car hit am, and the car no stop, e just run go.',
          ),
          ha('Innalillahi.'),
        ],
      },
      { speaker: 'interpreter', parts: [en('He says he saw the black car hit the okada rider, and the driver was drunk and drove away.')] },
      { speaker: 'officer', parts: [en('Did you see the number plate?')] },
      { speaker: 'witness', parts: [pcm('I no fit see the letters, but the number na four hundred and fifty-eight.')] },
      { speaker: 'interpreter', parts: [en('He could not see the letters, but the number was four hundred and fifty-eight.')] },
    ],
  },
  {
    id: 'land',
    caseType: 'Land dispute',
    title: 'Family land: who owns the plot',
    court: 'High Court, examination of a witness',
    shows: 'A faithful interpretation, checked and passed.',
    languages: 'English, Yorùbá and Pidgin',
    keyterms: [],
    voices: { counsel: 'anthony', witness: 'olusegun', interpreter: 'bisola' },
    turns: [
      { speaker: 'counsel', parts: [en('How long has your family lived on this land?')] },
      {
        speaker: 'witness',
        parts: [en('My lord,'), yo('láti ọdún 1975 ni. Bàbá mi ló kọ́ ilé àkọ́kọ́ níbẹ̀.'), en('That land is all we have.')],
      },
      {
        speaker: 'interpreter',
        parts: [en('My lord, since 1975. His father built the first house there. That land is all they have.')],
      },
      { speaker: 'counsel', parts: [en('Does your family have any document for the land?')] },
      { speaker: 'witness', parts: [pcm('Yes. We get the receipt wey my papa collect for 1975, and the survey plan.')] },
      { speaker: 'interpreter', parts: [en('Yes. They have the receipt his father collected in 1975, and the survey plan.')] },
    ],
  },
];

export const findSample = (id: string | undefined) => SAMPLES.find((s) => s.id === id);
