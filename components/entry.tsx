import { clock, elapsed, languageLabel, readBackLanguage, speakerLabel, type CheckState, type Entry } from '@/lib/client/record';
import type { Check } from '@/lib/types';

const VERDICT: Record<Check['verdict'], string> = {
  faithful: 'Faithful',
  incomplete: 'Left things out',
  changed: 'Changed what was said',
};

export function CheckCard({ check, turn }: { check: CheckState; turn: number }) {
  return (
    <div className="check" role="group" aria-label={`Interpreter check for turn ${turn}`}>
      <div className="check-head mono">
        <span>
          Check · turn {check.against} → turn {turn}
        </span>
        {check.status === 'done' && check.result && (
          <span className={`verdict ${check.result.verdict}`}>
            <span className="sq" />
            <b>{VERDICT[check.result.verdict]}</b>
          </span>
        )}
      </div>
      <div className="check-body">
        {check.status === 'working' && (
          <span className="working">
            <span className="dots"><i /><i /><i /></span> Checking against the witness
          </span>
        )}
        {check.status === 'error' && <span className="error">{check.error}</span>}
        {check.status === 'done' && check.result && <CheckLines result={check.result} />}
      </div>
    </div>
  );
}

export function CheckLines({ result }: { result: Check }) {
  return (
    <>
      {result.omitted.map((item) => (
        <div className="diff out" key={`o-${item}`}>
          <span className="mark" />
          <span>{item}</span>
        </div>
      ))}
      {result.changed.map((item) => (
        <div key={`c-${item.witness}-${item.interpreter}`} style={{ display: 'grid', gap: 2 }}>
          <div className="diff was">
            <span className="mark" />
            <span>Witness: {item.witness}</span>
          </div>
          <div className="diff now">
            <span className="mark" />
            <span>Interpreter: {item.interpreter}</span>
          </div>
        </div>
      ))}
      {result.added.map((item) => (
        <div className="diff add" key={`a-${item}`}>
          <span className="mark" />
          <span>Added: {item}</span>
        </div>
      ))}
      {result.note && <p className="check-note">{result.note}</p>}
    </>
  );
}

interface EntryProps {
  entry: Entry;
  playing?: boolean;
  onReadBack?: (entry: Entry) => void;
  onRetry?: (entry: Entry) => void;
  /** Plays the turn as it was recorded, when the audio is still in this tab. */
  onPlayRecording?: (entry: Entry) => void;
  playingRecording?: boolean;
  timeZone?: string;
}

export function EntryRow({ entry, playing, onReadBack, onRetry, onPlayRecording, playingRecording, timeZone }: EntryProps) {
  const heard = entry.heard;
  return (
    <article className="entry" aria-label={`Turn ${entry.n}, ${speakerLabel(entry.speaker)}`}>
      <div className="entry-time mono">
        <span>{elapsed(entry.offset)}</span>
        <span style={{ opacity: 0.7 }}>{clock(entry.at, timeZone)}</span>
      </div>
      <div>
        <div className="entry-head">
          <span className={`who ${entry.speaker}`}>{speakerLabel(entry.speaker)}</span>
          {heard?.languages.map((code) => (
            <span className="lang" key={code}>
              {languageLabel(code)}
            </span>
          ))}
          <span className="mono" style={{ color: 'var(--grey)', marginLeft: 'auto' }}>
            Turn {entry.n}
          </span>
        </div>

        {entry.status === 'working' && (
          <p className="working">
            <span className="dots"><i /><i /><i /></span> Transcribing with Plotweaver
          </p>
        )}
        {entry.status === 'error' && (
          <p className="error">
            {entry.error}{' '}
            {onRetry && (
              <button type="button" className="tool" onClick={() => onRetry(entry)}>
                Try again
              </button>
            )}
          </p>
        )}

        {heard && (
          <>
            <p className="said" lang={heard.language}>
              {heard.segments.length > 1
                ? heard.segments.map((s, i) => (
                    <span className="seg" data-lang={s.language} lang={s.language} key={`${s.start}-${i}`}>
                      {s.text}{' '}
                    </span>
                  ))
                : <span className="seg" data-lang={heard.language}>{heard.text}</span>}
            </p>
            {heard.translated && (
              <div className="english">
                <span className="mono">English · machine translation</span>
                {heard.english}
              </div>
            )}
            {(onPlayRecording || (entry.speaker === 'witness' && heard.translated && onReadBack)) && (
              <div className="entry-tools">
                {onPlayRecording && (
                  <button
                    type="button"
                    className={`tool${playingRecording ? ' playing' : ''}`}
                    onClick={() => onPlayRecording(entry)}
                    aria-label={`Play the recording of turn ${entry.n}`}
                  >
                    <span className="play" /> {playingRecording ? 'Stop' : 'Play the recording'}
                  </button>
                )}
                {entry.speaker === 'witness' && heard.translated && onReadBack && (
                  <button
                    type="button"
                    className={`tool${playing ? ' playing' : ''}`}
                    onClick={() => onReadBack(entry)}
                    aria-label={`Read turn ${entry.n} back in ${languageLabel(readBackLanguage(heard.languages, heard.language))}`}
                  >
                    <span className="play" /> {playing ? 'Stop' : `Read back in ${languageLabel(readBackLanguage(heard.languages, heard.language))}`}
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {entry.check && <CheckCard check={entry.check} turn={entry.n} />}
      </div>
    </article>
  );
}
