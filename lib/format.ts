const DATE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function when(value: Date | string | null | undefined): string {
  if (!value) return '—';
  return DATE.format(new Date(value));
}
