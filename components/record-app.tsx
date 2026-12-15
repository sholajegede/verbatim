'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EntryRow } from '@/components/entry';
import { base64ToBytes, checkTurn, closeRecord, play, saveRecord, sendTurn, speak, speakParts } from '@/lib/client/api';
import { TurnRecorder, MAX_TURN_SECONDS } from '@/lib/client/recorder';
import { count } from '@/lib/client/visitor';
import { DEFAULT_TIME_ZONE, elapsed, exportRecord, languageLabel, readBackLanguage, witnessBefore, type Entry, type Session } from '@/lib/client/record';
import type { Language } from '@/lib/languages';
import { SAMPLES, findSample, type SampleHearing } from '@/lib/samples';
import { CASE_TYPES, SPEAKERS, type CaseType, type Speaker } from '@/lib/types';

const METER_BARS = 18;

export interface ClerkInfo {
  name: string;
  court: string;
}

interface Props {
  /** A sample id from the link, or "1" to open the list of samples. */
  sample?: string;
  clerk: ClerkInfo | null;
}

const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
};

const freshSession = (clerk: ClerkInfo | null): Session => ({
  caseTitle: '',
  court: clerk?.court ?? '',
  startedAt: 0,
  timeZone: timeZone(),
});

type SaveState = { status: 'idle' | 'saving' | 'saved' | 'error' | 'closed'; at?: number; fingerprint?: string; error?: string };

export function RecordApp({ sample, clerk }: Props) {
  const [session, setSession] = useState<Session>(() => freshSession(clerk));
  const [caseNumber, setCaseNumber] = useState('');
  const [caseType, setCaseType] = useState<CaseType>('Criminal trial');
  const [names, setNames] = useState('');
  const [speaker, setSpeaker] = useState<Speaker>('witness');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(METER_BARS).fill(0.1));
  const [notice, setNotice] = useState('');
  const [running, setRunning] = useState<string | null>(null);
  const [showSamples, setShowSamples] = useState(sample === '1' || Boolean(findSample(sample)));
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [armed, setArmed] = useState<'clear' | 'close' | null>(null);
  const [save, setSave] = useState<SaveState>({ status: 'idle' });

  const entriesRef = useRef<Entry[]>([]);
  const sessionRef = useRef(session);
  const recordId = useRef<string | undefined>(undefined);
  const recorder = useRef<TurnRecorder | null>(null);
  const turnStart = useRef(0);
  const nextN = useRef(1);
  const pending = useRef(new Map<number, Promise<void>>());
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const turnAudio = useRef(new Map<string, Uint8Array>());

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  const closed = save.status === 'closed';

  const commit = useCallback((update: (list: Entry[]) => Entry[]) => {
    entriesRef.current = update(entriesRef.current);
    setEntries(entriesRef.current);
  }, []);

  const patch = useCallback(
    (id: string, change: Partial<Entry>) => commit((list) => list.map((e) => (e.id === id ? { ...e, ...change } : e))),
    [commit],
  );

  const keyterms = useCallback(() => names.split(',').map((n) => n.trim()).filter(Boolean), [names]);

  /** After an interpreter turn, compare it with the witness turn it renders. */
  const runCheck = useCallback(
    async (entry: Entry) => {
      const witness = witnessBefore(entriesRef.current, entry.n);
      if (!witness) return;
      await pending.current.get(witness.n);
      const w = entriesRef.current.find((e) => e.id === witness.id);
      const mine = entriesRef.current.find((e) => e.id === entry.id);
      if (!w?.heard || !mine?.heard || !w.heard.translated) return;
      patch(entry.id, { check: { against: w.n, status: 'working' } });
      try {
        const result = await checkTurn({ text: w.heard.text, language: w.heard.language, english: w.heard.english }, mine.heard.text);
        patch(entry.id, { check: { against: w.n, status: 'done', result } });
      } catch (error) {
        patch(entry.id, { check: { against: w.n, status: 'error', error: (error as Error).message } });
      }
    },
    [patch],
  );

  const transcribe = useCallback(
    (entry: Entry, wav: Uint8Array) => {
      const work = (async () => {
        try {
          const heard = await sendTurn(wav, keyterms());
          patch(entry.id, { status: 'done', heard, error: undefined });
          if (entry.speaker === 'interpreter') await runCheck(entry);
        } catch (error) {
          patch(entry.id, { status: 'error', error: (error as Error).message });
        }
      })();
      pending.current.set(entry.n, work);
      return work;
    },
    [keyterms, patch, runCheck],
  );

  /** Adds a turn to the record and transcribes it. The session clock starts at the first turn. */
  const addTurn = useCallback(
    (who: Speaker, wav: Uint8Array, at: number) => {
      if (!sessionRef.current.startedAt) {
        sessionRef.current = { ...sessionRef.current, startedAt: at };
        setSession(sessionRef.current);
      }
      const n = nextN.current++;
      const entry: Entry = { id: `${at}-${n}`, n, speaker: who, at, offset: (at - sessionRef.current.startedAt) / 1000, status: 'working' };
      commit((list) => [...list, entry]);
      turnAudio.current.set(entry.id, wav);
      return transcribe(entry, wav);
    },
    [commit, transcribe],
  );

  const retry = useCallback(
    (entry: Entry) => {
      const wav = turnAudio.current.get(entry.id);
      if (!wav) return;
      patch(entry.id, { status: 'working', error: undefined });
      void transcribe(entry, wav);
    },
    [patch, transcribe],
  );

  // Signed-in clerks: save the record after every finished turn.
  const busy = entries.some((e) => e.status === 'working' || e.check?.status === 'working');
  useEffect(() => {
    if (!clerk || closed || busy) return;
    const done = entries.filter((e) => e.status === 'done');
    if (!done.length) return;
    const timer = setTimeout(async () => {
      setSave((s) => ({ ...s, status: 'saving' }));
      try {
        const result = await saveRecord({
          id: recordId.current,
          caseNumber,
          title: session.caseTitle,
          caseType,
          startedAt: session.startedAt,
          timeZone: session.timeZone ?? DEFAULT_TIME_ZONE,
          entries: done.map((e) => ({ ...e, error: undefined, check: e.check?.status === 'done' ? e.check : undefined })),
        });
        recordId.current = result.id;
        setSave({ status: 'saved', at: Date.now(), fingerprint: result.fingerprint });
      } catch (error) {
        setSave((s) => ({ ...s, status: 'error', error: (error as Error).message }));
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [busy, caseNumber, caseType, clerk, closed, entries, session]);

  const stopRecording = useCallback(() => {
    const r = recorder.current;
    if (!r) return;
    const wav = r.stop();
    setRecording(false);
    setLevels(Array(METER_BARS).fill(0.1));
    if (!wav) {
      setNotice('That turn was too short to hold any words.');
      return;
    }
    void addTurn(speaker, wav, turnStart.current);
  }, [addTurn, speaker]);

  const startRecording = useCallback(async () => {
    setNotice('');
    try {
      recorder.current ??= new TurnRecorder();
      turnStart.current = Date.now();
      setSeconds(0);
      await recorder.current.start(
        (level) => setLevels((prev) => [...prev.slice(1), Math.max(0.08, level)]),
        () => stopRecording(),
      );
      setRecording(true);
    } catch {
      setNotice('Verbatim needs the microphone. Allow it in your browser and try again.');
    }
  }, [stopRecording]);

  const toggleRecording = useCallback(() => {
    if (running || closed) return;
    if (recording) stopRecording();
    else void startRecording();
  }, [closed, recording, running, startRecording, stopRecording]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSeconds(recorder.current?.seconds ?? 0), 250);
    return () => clearInterval(id);
  }, [recording]);

  // Number keys pick the speaker, the space bar starts and stops a turn.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable]')) return;
      const index = Number(event.key) - 1;
      if (index >= 0 && index < SPEAKERS.length && !recording) {
        setSpeaker(SPEAKERS[index]!.id);
        event.preventDefault();
      } else if (event.code === 'Space' && !target.closest('button, a')) {
        event.preventDefault();
        toggleRecording();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recording, toggleRecording]);

  useEffect(() => () => recorder.current?.close(), []);

  const stopPlayback = useCallback(() => {
    audioEl.current?.pause();
    setPlayingId(null);
  }, []);

  const readBack = useCallback(
    async (id: string, text: string, language: Language) => {
      if (playingId === id) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setPlayingId(id);
      try {
        const spoken = await speak(text, language);
        audioEl.current ??= new Audio();
        await play(base64ToBytes(spoken.audio), audioEl.current);
      } catch (error) {
        setNotice((error as Error).message);
      } finally {
        setPlayingId((current) => (current === id ? null : current));
      }
    },
    [playingId, stopPlayback],
  );

  /** Plays a turn exactly as it was recorded, to settle a word the check flagged. */
  const playRecording = useCallback(
    async (entry: Entry) => {
      const id = `rec-${entry.id}`;
      if (playingId === id) {
        stopPlayback();
        return;
      }
      const wav = turnAudio.current.get(entry.id);
      if (!wav) return;
      stopPlayback();
      setPlayingId(id);
      try {
        audioEl.current ??= new Audio();
        await play(wav, audioEl.current);
      } finally {
        setPlayingId((current) => (current === id ? null : current));
      }
    },
    [playingId, stopPlayback],
  );

  const witnessTurns = entries.filter((e) => e.speaker === 'witness' && e.heard?.translated);
  const lastWitness = witnessTurns[witnessTurns.length - 1]?.heard;
  const statementLanguage = lastWitness ? readBackLanguage(lastWitness.languages, lastWitness.language) : undefined;

  const readStatement = () => {
    if (!statementLanguage) return;
    const text = witnessTurns.map((e) => e.heard!.text).join(' ');
    void readBack('statement', text, statementLanguage);
  };

  const download = async () => {
    const text = await exportRecord({ ...sessionRef.current, caseNumber: caseNumber || undefined, caseType }, entriesRef.current);
    const stamp = new Date(sessionRef.current.startedAt || Date.now()).toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `verbatim-record-${stamp}.txt`;
    a.click();
    count('download');
    URL.revokeObjectURL(url);
  };

  const arm = (what: 'clear' | 'close') => {
    setArmed(what);
    setTimeout(() => setArmed((current) => (current === what ? null : current)), 3000);
  };

  /** Starts a new, empty session. A saved record stays in the court records. */
  const reset = useCallback(() => {
    stopPlayback();
    commit(() => []);
    nextN.current = 1;
    pending.current.clear();
    turnAudio.current.clear();
    recordId.current = undefined;
    setSave({ status: 'idle' });
    setCaseNumber('');
    setSession(freshSession(clerk));
    setArmed(null);
  }, [clerk, commit, stopPlayback]);

  const clear = () => {
    if (armed !== 'clear') return arm('clear');
    reset();
  };

  const close = async () => {
    if (!recordId.current) return;
    if (armed !== 'close') return arm('close');
    setArmed(null);
    try {
      const { fingerprint } = await closeRecord(recordId.current);
      setSave({ status: 'closed', at: Date.now(), fingerprint });
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  /** Voices a sample hearing with Plotweaver and runs each turn through the real steps. */
  const runSample = useCallback(
    async (hearing: SampleHearing) => {
      if (running || recording) return;
      reset();
      setRunning(hearing.id);
      setShowSamples(false);
      setNotice('');
      setSession((s) => ({ ...s, caseTitle: hearing.title, court: clerk?.court ?? hearing.court }));
      if (clerk) setCaseNumber(`SAMPLE-${hearing.id.toUpperCase()}`);
      setCaseType(hearing.caseType as CaseType);
      setNames(hearing.keyterms.join(', '));
      audioEl.current ??= new Audio();
      try {
        count('sample', hearing.id);
        const voiced = hearing.turns.map((t) => speakParts(t.parts, hearing.voices[t.speaker], 'sample'));
        voiced.forEach((p) => p.catch(() => undefined));
        for (let i = 0; i < hearing.turns.length; i++) {
          const turn = hearing.turns[i]!;
          setSpeaker(turn.speaker);
          const wav = base64ToBytes((await voiced[i]!).audio);
          void addTurn(turn.speaker, wav, Date.now());
          setPlayingId('sample');
          await play(wav, audioEl.current);
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      } catch (error) {
        setNotice(`The sample stopped: ${(error as Error).message}`);
      } finally {
        setPlayingId(null);
        setRunning(null);
      }
    },
    [addTurn, clerk, recording, reset, running],
  );

  const picked = findSample(sample);

  return (
    <div className="wrap app">
      <aside className="side" aria-label="Session">
        <div className="box">
          <div className="box-head mono">
            <span>Session</span>
            <span>{entries.length} {entries.length === 1 ? 'turn' : 'turns'}</span>
          </div>
          <div className="box-body">
            {clerk && (
              <p className="hint" style={{ color: 'var(--ink)' }}>
                {clerk.name}, {clerk.court}
              </p>
            )}
            {clerk && (
              <div className="field">
                <label htmlFor="number">Suit or case number</label>
                <input id="number" value={caseNumber} placeholder="For example MIK/123/2026" disabled={closed}
                  onChange={(e) => setCaseNumber(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label htmlFor="case">Case</label>
              <input id="case" value={session.caseTitle} placeholder="Title of the case" disabled={closed}
                onChange={(e) => setSession((s) => ({ ...s, caseTitle: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="type">Type of case</label>
              <select id="type" value={caseType} disabled={closed} onChange={(e) => setCaseType(e.target.value as CaseType)}>
                {CASE_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            {!clerk && (
              <div className="field">
                <label htmlFor="court">Court or room</label>
                <input id="court" value={session.court} placeholder="Where this is being taken"
                  onChange={(e) => setSession((s) => ({ ...s, court: e.target.value }))} />
              </div>
            )}
            <div className="field">
              <label htmlFor="names">Names and places, separated by commas</label>
              <input id="names" value={names} placeholder="Spelled the way the record should spell them"
                onChange={(e) => setNames(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="box">
          <div className="box-head mono">
            <span>Who is speaking</span>
            <span>Keys 1–{SPEAKERS.length}</span>
          </div>
          <div className="box-body">
            <div className="speakers" role="group" aria-label="Who is speaking">
              {SPEAKERS.map((s, i) => (
                <button key={s.id} type="button" className="speaker" aria-pressed={speaker === s.id}
                  disabled={recording || Boolean(running) || closed} onClick={() => setSpeaker(s.id)}>
                  {s.label} <kbd>{i + 1}</kbd>
                </button>
              ))}
            </div>
            <button type="button" className={`record-btn${recording ? ' on' : ''}`} onClick={toggleRecording}
              disabled={Boolean(running) || closed} aria-live="polite">
              <span className="dot" />
              {recording ? `Stop turn · ${elapsed(seconds)}` : `Record the ${SPEAKERS.find((s) => s.id === speaker)!.label.toLowerCase()}`}
            </button>
            <div className="meter" aria-hidden="true">
              {levels.map((l, i) => <i key={i} style={{ transform: `scaleY(${recording ? l : 0.1})` }} />)}
            </div>
            <p className="hint">Space starts and stops a turn. Each turn can run up to {MAX_TURN_SECONDS / 60} minutes.</p>
          </div>
        </div>

        <div className="box">
          <div className="box-head mono"><span>Before signing</span>{clerk && <SaveBadge save={save} />}</div>
          <div className="box-body">
            <button type="button" className={`tool${playingId === 'statement' ? ' playing' : ''}`} onClick={readStatement} disabled={!statementLanguage}>
              <span className="play" />
              {playingId === 'statement' ? 'Stop' : statementLanguage ? `Read the witness back in ${languageLabel(statementLanguage)}` : 'Read the witness back'}
            </button>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn small solid" onClick={download} disabled={!entries.some((e) => e.status === 'done')}>
                Download the record
              </button>
              {clerk && (
                <button type="button" className="btn small" onClick={close} disabled={!save.fingerprint || closed || busy}>
                  {armed === 'close' ? 'Press again to close for good' : 'Close the record'}
                </button>
              )}
              <button type="button" className="btn small" onClick={clear} disabled={!entries.length || Boolean(running)}>
                {armed === 'clear' ? 'Press again' : closed ? 'New record' : 'Clear'}
              </button>
            </div>
            {clerk ? (
              <p className="hint">
                Saved to {clerk.court} after every turn. Once closed, the record can be read and exported but never changed.
                {save.fingerprint && <><br /><span className="mono" style={{ fontSize: 10 }}>Fingerprint {save.fingerprint.slice(0, 16)}…</span></>}
              </p>
            ) : (
              <p className="hint">
                This record lives in this tab only. <Link href="/signin">Sign in as a clerk</Link> to save records to your court.
              </p>
            )}
          </div>
        </div>
      </aside>

      <section aria-label="Record of proceedings">
        <div className="main-head">
          <div>
            <p className="mono" style={{ color: 'var(--grey)', margin: '0 0 10px' }}>
              Record of proceedings{caseType ? ` · ${caseType}` : ''}{closed ? ' · Closed' : ''}
            </p>
            <h1 className="display">{session.caseTitle || 'New session'}</h1>
          </div>
          <button type="button" className="btn small" onClick={() => setShowSamples((v) => !v)} disabled={Boolean(running) || recording}>
            {running ? 'Playing the sample…' : showSamples ? 'Hide samples' : 'Sample hearings'}
          </button>
        </div>
        {notice && <p className="hint" role="status" style={{ padding: '14px 0 0', color: 'var(--ink)' }}>{notice}</p>}

        {showSamples && (
          <div className="samples" role="list" aria-label="Sample hearings">
            {SAMPLES.map((h) => (
              <button key={h.id} type="button" role="listitem" className={`sample${picked?.id === h.id ? ' picked' : ''}`}
                onClick={() => void runSample(h)}>
                <span className="mono">{h.caseType} · {h.languages}</span>
                <strong>{h.title}</strong>
                <span>{h.shows}</span>
                <span className="sample-play"><span className="play" /> Play</span>
              </button>
            ))}
          </div>
        )}

        {entries.length === 0 ? (
          !showSamples && (
            <div className="empty">
              <h2 className="display">Nothing on the record yet.</h2>
              <p>
                Pick who is speaking and record their turn. Turns in Yorùbá, Hausa, Igbo or Pidgin are kept as spoken with an
                English translation beside them, and every interpreter turn is checked against the witness turn before it.
              </p>
              <p>
                To see it work first, open the <button type="button" className="linklike" onClick={() => setShowSamples(true)}>sample hearings</button>.
                Plotweaver voices them and they go through the same steps.
              </p>
            </div>
          )
        ) : (
          <div>
            {entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} playing={playingId === entry.id} onRetry={retry}
                onReadBack={(e) => e.heard && void readBack(e.id, e.heard.text, readBackLanguage(e.heard.languages, e.heard.language))}
                onPlayRecording={turnAudio.current.has(entry.id) ? playRecording : undefined} playingRecording={playingId === `rec-${entry.id}`}
                timeZone={session.timeZone} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SaveBadge({ save }: { save: SaveState }) {
  const label =
    save.status === 'saving' ? 'Saving…' : save.status === 'saved' ? 'Saved' : save.status === 'closed' ? 'Closed' : save.status === 'error' ? 'Not saved' : '';
  return <span title={save.error} style={{ color: save.status === 'error' ? '#b33a1d' : undefined }}>{label}</span>;
}
