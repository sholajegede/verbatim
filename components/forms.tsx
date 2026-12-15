'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type { FormState, VerifyState } from '@/app/actions';

type Action<S> = (state: S, form: FormData) => Promise<S>;

/** A form wired to a server action, with its error or confirmation shown under the fields. */
export function ActionForm({
  action,
  submit,
  children,
  className = 'form-card',
  resetOnOk = true,
}: {
  action: Action<FormState>;
  submit: string;
  children: React.ReactNode;
  className?: string;
  resetOnOk?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className={className} key={resetOnOk && state.ok ? state.ok : undefined}>
      {children}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="submit" className="btn small solid" disabled={pending}>
          {pending ? 'Working…' : submit}
        </button>
        {state.error && <p className="error-text" role="alert">{state.error}</p>}
        {state.ok && <p className="ok-text" role="status">{state.ok}</p>}
      </div>
    </form>
  );
}

export function InlinePasswordReset({ id, action }: { id: string; action: Action<FormState> }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className="inline-form" key={state.ok}>
      <input type="hidden" name="id" value={id} />
      <input type="password" name="password" placeholder="New password" aria-label="New password" autoComplete="new-password" required />
      <button type="submit" className="btn small" disabled={pending}>Reset</button>
      {state.error && <span className="error-text">{state.error}</span>}
      {state.ok && <span className="ok-text">{state.ok}</span>}
    </form>
  );
}

export function VerifyForm({ action }: { action: Action<VerifyState> }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <>
      <form action={run} className="form-card verify-box" style={{ maxWidth: 760 }}>
        <div className="field">
          <label htmlFor="file">Downloaded record (.txt)</label>
          <input id="file" name="file" type="file" accept=".txt,text/plain" />
        </div>
        <div className="field">
          <label htmlFor="text">Or paste it</label>
          <textarea id="text" name="text" placeholder="The full text, down to the fingerprint line" />
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button type="submit" className="btn small solid" disabled={pending}>{pending ? 'Checking…' : 'Check the record'}</button>
          {state.error && <p className="error-text" role="alert">{state.error}</p>}
        </div>
      </form>
      {state.actual && (
        <div className="form-card" style={{ maxWidth: 760 }} role="status">
          <h2>
            {state.intact && state.record
              ? 'This record has not been changed.'
              : state.intact
                ? 'The text matches its own fingerprint, but no record here has that fingerprint.'
                : 'This record was changed after it was downloaded.'}
          </h2>
          {state.record && (
            <p className="ok-text">
              It matches <Link href={`/admin/records/${state.record.id}`}>{state.record.case_number || state.record.title || 'a saved record'}</Link>
              {state.record.court_name ? ` at ${state.record.court_name}` : ''}, which is {state.record.status}.
            </p>
          )}
          {!state.intact && (
            <p className="ok-text">
              {state.claimed ? 'The fingerprint written at the bottom no longer matches the text above it.' : 'There is no fingerprint line at the bottom.'}
            </p>
          )}
          <div className="fingerprint">Fingerprint of this text: {state.actual}</div>
        </div>
      )}
    </>
  );
}
