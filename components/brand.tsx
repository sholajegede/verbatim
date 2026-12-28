import Link from 'next/link';

export const GITHUB = 'https://github.com/plotweaver-examples/verbatim';

/** Two lines of a record, the second one checked. */
export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="0.5" y="0.5" width="21" height="21" fill="#0A1C1F" />
      <rect x="4" y="6" width="14" height="3" fill="#F2F4F0" />
      <rect x="4" y="13" width="9" height="3" fill="#C5FF00" />
      <rect x="15" y="13" width="3" height="3" fill="#F2F4F0" />
    </svg>
  );
}

export function Nav({ app = false, end }: { app?: boolean; end?: React.ReactNode }) {
  return (
    <div className="nav-wrap">
      <nav className="nav wrap" aria-label="Main">
        <Link className="logo" href="/">
          <LogoMark />
          Verbatim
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
            <a href="https://plotweaver.app">Plotweaver speech AI</a>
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
          <span>A Plotweaver demo by Shola Jegede</span>
          <span>Runs on the court&apos;s own server</span>
        </div>
      </div>
    </footer>
  );
}
