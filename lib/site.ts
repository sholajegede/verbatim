/** One place for the facts the page, previews and crawler files repeat. */
export const SITE = {
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://plotweaver-verbatim.vercel.app',
  name: 'Verbatim',
  title: 'Verbatim: every word said in court, on the record',
  description:
    'Verbatim keeps what witnesses say in Yorùbá, Hausa, Igbo or Pidgin next to its English, checks the interpreter against the witness, and reads the statement back before it is signed.',
  repo: 'https://github.com/plotweaver-examples/verbatim',
  author: {
    name: 'Shola Jegede',
    url: 'https://sholajegede.com',
    sameAs: ['https://github.com/sholajegede', 'https://x.com/wani_shola', 'https://www.linkedin.com/in/sholajegede'],
  },
} as const;
