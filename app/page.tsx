import { createHash } from 'node:crypto';
import Link from 'next/link';
import { DotField, HeroArt, Scales, placeShape } from '@/components/art';
import { Footer, Nav } from '@/components/brand';
import { JsonLd } from '@/components/json-ld';
import { SITE } from '@/lib/site';
import { CheckLines, EntryRow } from '@/components/entry';
import { formatRecord, type Entry } from '@/lib/client/record';
import type { Check } from '@/lib/types';
import { PlotWeaverLogo } from '@/components/plotweaver-brand';

// What a checked turn looks like. The words come from the sample hearing in the app.
const T0 = Date.UTC(2026, 2, 16, 9, 14, 2);
const CHECK: Check = {
  verdict: 'changed',
  omitted: ['He closed the shop around seven o’clock.', 'He went to see his sister at Ikeja.', 'He did not get home until ten.'],
  added: [],
  changed: [{ witness: 'went to see his sister at Ikeja after closing', interpreter: 'went home' }],
  note: 'The interpreter shortened the answer to "at his shop, then home" and dropped the times and the visit to Ikeja.',
};
const DEMO: Entry[] = [
  {
    id: 'w', n: 2, speaker: 'witness', at: T0 + 7000, offset: 7, status: 'done',
    heard: {
      text: 'That evening, I dey my shop for Oshodi market. I close around seven o’clock, then I go see my sister for Ikeja. I no reach house until ten.',
      language: 'pcm', languages: ['pcm'], segments: [], translated: true,
      english: 'That evening, I was at my shop in Oshodi market. I closed around seven o’clock, then I went to see my sister in Ikeja. I did not get home until ten.',
    },
  },
  {
    id: 'i', n: 3, speaker: 'interpreter', at: T0 + 29000, offset: 29, status: 'done',
    heard: { text: 'He says he was at his shop that evening, and then he went home.', language: 'en', languages: ['en'], segments: [], english: '', translated: false },
    check: { against: 2, status: 'done', result: CHECK },
  },
];

const SEGMENTS = [
  { at: '00.0 – 00.9', lang: 'English', text: 'Yes, my lord.' },
  { at: '00.9 – 03.4', lang: 'Pidgin', text: 'That evening, I dey my shop for Oshodi market.' },
  { at: '03.4 – 07.1', lang: 'Pidgin', text: 'I close around seven o’clock, then I go see my sister for Ikeja.' },
  { at: '07.1 – 08.9', lang: 'Pidgin', text: 'I no reach house until ten.' },
];

const EXPORT = formatRecord({ caseTitle: 'Sample hearing', court: 'Examination of a witness', startedAt: T0 }, DEMO);
const EXPORT_LINES = EXPORT.split('\n').filter(Boolean).slice(0, 9);
const FINGERPRINT = createHash('sha256').update(EXPORT).digest('hex');

const CASES = [
  {
    year: 'Supreme Court · 1963',
    title: 'A summary, not the evidence.',
    soft: 'And nothing on the record to show it.',
    text: 'Two Yorùbá speakers tried in Hausa said their interpreter gave only a summary of the prosecution evidence. The record did not show who the interpreters were, and the court said that without a record of the proceedings as interpreted, it is almost impossible for an accused person to prove what was lost. It acquitted them.',
    case: 'Ajayi Julande v. Zaria Native Authority (1963)',
    href: 'https://nigerialii.org/akn/ng/judgment/ngsc/1963/45/eng@1963-03-25',
  },
  {
    year: 'Supreme Court · 2020',
    title: 'An interpreter was there.',
    soft: 'The record never says who.',
    text: 'The record said the charge was read and explained to the accused in his language, but it did not name the interpreter, and the defence argued on appeal that later proceedings did not show one at all. The court presumed one was there.',
    case: 'Olanrewaju v. State (2020)',
    href: 'https://lawcarenigeria.com/olanrewaju-v-state-2020/',
  },
  {
    year: 'Supreme Court · 2022',
    title: 'The evidence was in English.',
    soft: 'He only understood Yorùbá.',
    text: 'The appellant said no one interpreted the evidence against him from English into Yorùbá, and that the record did not show who translated the charge or whether an interpreter was in court. The court presumed the trial was regular.',
    case: 'Olatayo v. State (2022)',
    href: 'https://lawcarenigeria.com/olatayo-v-state-2022/',
  },
];

const USES = [
  {
    tag: 'Courts',
    label: 'Record of proceedings',
    text: 'The clerk taps who is speaking. Testimony is kept as it was said, with English beside it and every interpreter turn checked.',
  },
  {
    tag: 'Police',
    label: 'Statements',
    text: 'A statement is taken in the language the person speaks and read back to them in that language before they sign it.',
  },
  {
    tag: 'Law firms',
    label: 'Interviews and arbitration',
    text: 'Witness interviews and hearings where people switch between English and Pidgin, Yorùbá, Hausa or Igbo, with a record both sides can check.',
  },
];

const STRUCTURED = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any (runs in the browser), or self-hosted with Docker',
  inLanguage: ['en', 'pcm', 'yo', 'ha', 'ig'],
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
  audience: USES.map((u) => ({ '@type': 'Audience', audienceType: u.tag })),
  featureList: [
    'Keeps each witness turn in the language it was spoken, with English beside it',
    'Checks the interpreter against the witness and lists what was left out, added or changed',
    'Reads a statement back to the witness in Yorùbá, Hausa, Igbo, Pidgin or English before it is signed',
    'Exports the record with a SHA-256 fingerprint so any later change shows',
    'Runs on a court’s own machine with Docker',
  ],
  citation: CASES.map((c) => ({ '@type': 'CreativeWork', name: c.case, url: c.href })),
  author: { '@type': 'Organization', ...SITE.author },
  codeRepository: SITE.repo,
};

export default function Home() {
  return (
    <>
      <JsonLd data={STRUCTURED} />
      <Nav />
      <main>
        <section className="wrap hero">
          <div>
            <h1 className="display">Every word said in court, on the record as it was said.</h1>
            <p className="lede">
              Verbatim keeps what a witness says in Yorùbá, Hausa, Igbo or Pidgin next to its English, checks the
              interpreter against the witness, and reads the statement back before it is signed.
            </p>
            <div className="actions">
              <Link className="btn solid" href="/record">
                Open Verbatim <span className="arrow">→</span>
              </Link>
              <Link className="btn" href="/record?sample=1">
                Play a sample hearing
              </Link>
            </div>
          </div>
          <div className="hero-art">
            <HeroArt />
          </div>
        </section>

        <div className="strip">
          <div className="wrap strip-in">
            <div className="strip-col">
              <p className="mono">Raised on appeal at the Supreme Court of Nigeria</p>
              <div className="strip-boxes">
                <div className="dash-box"><p className="mono">1963</p><span>Was every sentence interpreted?</span></div>
                <div className="dash-box"><p className="mono">2020</p><span>Who was the interpreter?</span></div>
                <div className="dash-box"><p className="mono">2022</p><span>Was an interpreter in court?</span></div>
              </div>
            </div>
            <div className="strip-col">
              <p className="mono">Speech AI by</p>
              <div className="dash-box built-on"><PlotWeaverLogo /></div>
            </div>
          </div>
        </div>

        <section className="section" id="problem">
          <div className="wrap">
            <div className="section-head">
              <h2 className="display">
                The record is kept in English.
                <br />
                <span className="soft">The evidence often is not.</span>
              </h2>
            </div>
            <div className="cards">
              {CASES.map((c, i) => (
                <article className="card" key={c.year}>
                  <div className="card-art">
                    <DotField seed={20 + i} cols={40} rows={30} cell={10}
                      shape={(col, row) => problemShape(i, col, row)} />
                    <span className="mono" style={{ position: 'absolute', left: 14, top: 14, color: '#F2F4F0' }}>{c.year}</span>
                  </div>
                  <h3>
                    {c.title}
                    <span className="soft">{c.soft}</span>
                  </h3>
                  <p>{c.text}</p>
                  <p className="case-link"><a href={c.href}>{c.case}</a></p>
                  <div className="chips">
                    <span className="chip"><span className="sq" style={{ background: 'var(--warn)' }} /> Interpretation</span>
                    <span className="chip">Record of proceedings</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section alt" id="how">
          <div className="wrap">
            <div className="section-head">
              <h2 className="display">
                Two answers, side by side.
                <br />
                <span className="soft">One of them was shortened.</span>
              </h2>
              <p className="lede">
                The witness answers in Pidgin. The interpreter gives the court an English version. Verbatim puts both on
                the record and marks what the English left out.
              </p>
            </div>
            <div className="stage">
              <div className="box" style={{ background: 'var(--white)', padding: '6px 24px' }}>
                {DEMO.map((e) => (
                  <EntryRow entry={e} key={e.id} />
                ))}
              </div>
            </div>
            <p className="stage-caption">
              Every flag points back to the witness&apos;s own words, so the judge, both counsel and the appeal court can check it
              for themselves.
            </p>
          </div>
        </section>

        <section className="section">
          <div className="wrap">
            <div className="rows">
              <div className="row">
                <div className="row-text">
                  <span className="num">01</span>
                  <h3 className="display">
                    Every line in the language
                    <br />
                    <span className="soft">it was spoken in.</span>
                  </h3>
                  <p>
                    PlotWeaver hears English, Pidgin, Yorùbá, Hausa and Igbo, even mixed in one answer, and marks the language
                    of each stretch with its time. Each stretch is translated from its own language.
                  </p>
                </div>
                <div className="panel">
                  <div className="panel-head mono"><span>Turn 2 · witness</span><span>Timed segments</span></div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {SEGMENTS.map((s) => (
                      <div key={s.at} className="seg-row">
                        <span className="mono" style={{ color: 'var(--grey)' }}>{s.at}</span>
                        <span className="lang" style={{ justifySelf: 'start' }}>{s.lang}</span>
                        <span className="local" style={{ fontSize: 15 }}>{s.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="row">
                <div className="row-text">
                  <span className="num">02</span>
                  <h3 className="display">
                    The interpreter,
                    <br />
                    <span className="soft">checked against the witness.</span>
                  </h3>
                  <p>
                    Every interpreter turn is compared with the witness turn before it. Facts that were left out are struck
                    through, changes are shown side by side, and style and third person are left alone.
                  </p>
                </div>
                <div className="panel">
                  <div className="panel-head mono"><span>Check · turn 2 → turn 3</span><span>Changed what was said</span></div>
                  <div className="check" style={{ marginTop: 0 }}>
                    <div className="check-body"><CheckLines result={CHECK} /></div>
                  </div>
                </div>
              </div>

              <div className="row">
                <div className="row-text">
                  <span className="num">03</span>
                  <h3 className="display">
                    Read back in their language
                    <br />
                    <span className="soft">before they sign.</span>
                  </h3>
                  <p>
                    The witness hears their own words in a native Pidgin, Yorùbá, Hausa or Igbo voice, so they can confirm or
                    correct the statement before anyone signs it.
                  </p>
                </div>
                <div className="panel">
                  <div className="panel-head mono"><span>Read back · turn 2</span><span>PlotWeaver voice</span></div>
                  <div className="chips" style={{ marginBottom: 18 }}>
                    {['English', 'Pidgin', 'Yorùbá', 'Hausa', 'Igbo'].map((l) => (
                      <span className="chip" key={l} style={l === 'Pidgin' ? { background: 'var(--ink)', color: 'var(--lime)', borderColor: 'var(--ink)' } : undefined}>{l}</span>
                    ))}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span style={{ width: 54, height: 54, borderRadius: '50%', background: 'var(--lime)', border: '1px solid var(--ink)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                      <span style={{ width: 0, height: 0, borderLeft: '14px solid var(--ink)', borderTop: '9px solid transparent', borderBottom: '9px solid transparent', marginLeft: 4 }} />
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 40, flex: 1 }} aria-hidden="true">
                      {Array.from({ length: 34 }, (_, i) => (
                        <i key={i} style={{ flex: 1, height: `${18 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 82}%`, background: i < 13 ? 'var(--ink)' : 'var(--grey-2)' }} />
                      ))}
                    </div>
                  </div>
                  <p className="local" style={{ margin: '18px 0 0', fontSize: 15 }}>
                    That evening, I dey my shop for Oshodi market. I close around seven o’clock, then I go see my sister for Ikeja.
                  </p>
                </div>
              </div>

              <div className="row">
                <div className="row-text">
                  <span className="num">04</span>
                  <h3 className="display">
                    A record that shows
                    <br />
                    <span className="soft">if anyone changed it.</span>
                  </h3>
                  <p>
                    The record downloads as plain text with a SHA-256 fingerprint at the end. Change one word anywhere in it and
                    the fingerprint no longer matches.
                  </p>
                </div>
                <div className="panel" style={{ background: 'var(--white)' }}>
                  <div className="panel-head mono"><span>verbatim-record.txt</span><span>Plain text</span></div>
                  <pre style={{ margin: 0, font: '400 12px/1.7 var(--mono)', whiteSpace: 'pre-wrap', color: 'var(--ink)' }}>
                    {EXPORT_LINES.join('\n')}
                  </pre>
                  <div style={{ marginTop: 14, padding: '10px 12px', background: 'var(--paper-2)', font: '500 11px/1.6 var(--mono)', wordBreak: 'break-all' }}>
                    <span style={{ color: 'var(--grey)' }}>FINGERPRINT · SHA-256</span>
                    <br />
                    {FINGERPRINT}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="wrap band" id="who">
          <span className="band-tab">For the people who keep the record</span>
          <div className="dark band-body">
            <div>
              <h2 className="display">
                Built for the clerk,
                <br />
                <span className="soft">not a sound engineer.</span>
              </h2>
              <p>
                One laptop and one microphone. The clerk taps who is speaking and records each turn. Every record is saved to
                their court, and the registrar can open, search and export any of them.
              </p>
              <ul className="band-list">
                <li><span className="sq" /> Runs in the browser, on a server in the court&apos;s own building</li>
                <li><span className="sq" /> Records are encrypted, closed records can&apos;t be changed, and every view is logged</li>
                <li><span className="sq" /> Speech goes to PlotWeaver and the check to Claude or a model the court runs</li>
              </ul>
            </div>
            <Scales />
          </div>
        </section>

        <section className="section alt" style={{ marginTop: 120 }}>
          <div className="wrap">
            <div className="section-head center">
              <h2 className="display">Three places it fits.</h2>
            </div>
            <div className="uses">
              {USES.map((u, i) => (
                <article className="use" key={u.tag}>
                  <p className="mono"><span className="sq" /> {u.tag}</p>
                  <div className="use-art">
                    <DotField seed={40 + i} cols={56} rows={42} cell={10} lime={0.06} shape={placeShape(i)} />
                    <span className="label">{u.label}</span>
                  </div>
                  <p>{u.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="dark cta">
          <DotField className="cta-art left" seed={3} cols={15} rows={60} cell={10} density={0.3} />
          <DotField className="cta-art right" seed={4} cols={15} rows={60} cell={10} density={0.3} />
          <div className="wrap">
            <h2 className="display">
              Hear the sample hearings.
              <br />
              <span className="soft">Then record your own.</span>
            </h2>
            <div className="actions">
              <Link className="btn light solid" href="/record?sample=1">
                <span className="sq" /> Play a sample hearing
              </Link>
              <Link className="btn light" href="/record">
                Open Verbatim <span className="arrow">→</span>
              </Link>
            </div>
          </div>
        </section>
        <div className="dark">
          <Footer />
        </div>
      </main>
    </>
  );
}

/** Each problem card's art: the record with a part missing. */
function problemShape(card: number, col: number, row: number): number {
  const line = row % 4 === 1 || row % 4 === 2;
  if (!line || row < 5 || row > 26) return 0.015;
  if (card === 0) return row > 12 && row < 22 ? (col < 10 ? 0.8 : 0.04) : col < 34 ? 0.8 : 0;
  if (card === 1) return col < 30 ? (row > 20 && col < 14 ? 0.04 : 0.8) : 0;
  return col < 18 ? 0.8 : col > 22 && col < 36 && row < 14 ? 0.8 : 0.04;
}
