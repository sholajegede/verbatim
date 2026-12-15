import { PageView } from '@/components/page-view';
import type { Metadata, Viewport } from 'next';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import './globals.css';

const DESCRIPTION =
  'Verbatim keeps what witnesses say in Yorùbá, Hausa, Igbo or Pidgin next to its English, checks the interpreter against the witness, and reads the statement back before it is signed.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://verbatim.sholajegede.com'),
  title: 'Verbatim: every word said in court, on the record',
  description: DESCRIPTION,
  openGraph: { title: 'Verbatim', description: DESCRIPTION, type: 'website' },
  twitter: { card: 'summary_large_image', title: 'Verbatim', description: DESCRIPTION },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0A1C1F' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PageView />
        {children}
      </body>
    </html>
  );
}
