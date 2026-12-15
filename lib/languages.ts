export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'pcm', label: 'Pidgin' },
  { code: 'yo', label: 'Yorùbá' },
  { code: 'ha', label: 'Hausa' },
  { code: 'ig', label: 'Igbo' },
] as const;

export type Language = (typeof LANGUAGES)[number]['code'];

const CODES = new Set<string>(LANGUAGES.map((l) => l.code));

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && CODES.has(value);
}
