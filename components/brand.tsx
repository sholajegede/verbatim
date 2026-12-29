import Link from 'next/link';
import { PlotWeaverLockup, PlotWeaverMark } from './plotweaver-brand';

export const GITHUB = 'https://github.com/plotweaver-examples/verbatim';

/** The PlotWeaver mark, used wherever Verbatim shows its logo. */
export function LogoMark() {
  return <PlotWeaverMark className="logo-mark" />;
}

export function Nav({ app = false, end }: { app?: boolean; end?: React.ReactNode }) {
  return (
    <div className="nav-wrap">
      <nav className="nav wrap" aria-label="Main">
        <Link className="logo" href="/">
          <PlotWeaverLockup name="Verbatim" />
        </Link>
        {!app && (
          <div className="nav-links">
            <a href="#problem">The problem</a>
            <a href="#how">How it works</a>
            <a href="#who">Who it&apos;s for</a>
          </div>
        )}
        <div className="nav-end">
          <a href={GITHUB}>GitHub</a>
          {end ?? (app ? (
            <Link className="btn solid" href="/record?sample=1">
              Sample hearing <span className="arrow">→</span>
            </Link>
          ) : (
            <Link className="btn solid" href="/record">
              Open Verbatim <span className="arrow">→</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-cols">
          <div>
            <h4>Verbatim</h4>
            <Link href="/record">Open Verbatim</Link>
            <Link href="/record?sample=1">Sample hearing</Link>
            <Link href="/#how">How it works</Link>
          </div>
          <div>
            <h4>Source</h4>
            <a href={GITHUB}>GitHub</a>
            <a href={`${GITHUB}#run-it`}>Run it yourself</a>
          </div>
          <div>
            <h4>Built on</h4>
            <a href="https://plotweaver.app">PlotWeaver speech AI</a>
            <a href="https://www.anthropic.com/claude">Claude</a>
          </div>
          <div>
            <h4>Made by</h4>
            <a href="https://sholajegede.com">Shola Jegede</a>
          </div>
        </div>
        <svg className="wordmark" viewBox="0 0 1000 236" aria-hidden="true">
          <text
            x="50%"
            y="192"
            textAnchor="middle"
            fontFamily="Bricolage Grotesque"
            fontWeight="600"
            fontSize="214"
            letterSpacing="-10"
            fill="none"
            stroke="#4c5f62"
            strokeWidth="1"
          >
            Verbatim
          </text>
        </svg>
        <div className="footer-base mono">
          <span>A PlotWeaver demo by Shola Jegede</span>
          <span>Runs on the court&apos;s own server</span>
        </div>
      </div>
    </footer>
  );
}
