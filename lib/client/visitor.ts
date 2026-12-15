/*
 * An anonymous id for one visit, so the owner's usage page can count visits rather than requests.
 * It lives in sessionStorage, so it is gone when the tab closes. Browsers that send Do Not Track get none.
 */
let memory: string | null | undefined;

export function visitorId(): string | null {
  if (memory !== undefined) return memory;
  if (typeof navigator === 'undefined' || navigator.doNotTrack === '1') return (memory = null);
  try {
    memory = sessionStorage.getItem('vb-visit');
    if (!memory) {
      memory = crypto.randomUUID().slice(0, 18);
      sessionStorage.setItem('vb-visit', memory);
    }
  } catch {
    memory = crypto.randomUUID().slice(0, 18);
  }
  return memory;
}

export function visitHeaders(): Record<string, string> {
  const id = visitorId();
  return id ? { 'x-vb-visitor': id } : {};
}

/** Counts something that only the browser knows about, such as a sample played or a record downloaded. */
export function count(kind: 'view' | 'sample' | 'download', detail?: string, extra: { path?: string; source?: string } = {}): void {
  if (kind === 'view' && visitorId() === null) return;
  try {
    void fetch('/api/usage', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...visitHeaders() },
      body: JSON.stringify({ kind, detail, ...extra }),
    }).catch(() => undefined);
  } catch {
    // Counting never gets in the way.
  }
}
