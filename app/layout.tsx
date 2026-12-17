import { PageView } from '@/components/page-view';
import type { Metadata, Viewport } from 'next';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import './globals.css';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.title,
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author.name, url: SITE.author.url }],
  creator: SITE.author.name,
  category: 'legal',
  keywords: [
    'court interpreter record Nigeria',
    'record of proceedings',
    'court transcription Yoruba',
    'court transcription Hausa',
    'court transcription Igbo',
    'Pidgin transcription',
    'police statement read back',
    'interpreter accuracy check',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE.name,
    locale: 'en_NG',
    title: 'Verbatim: every word said in court, on the record',
    description: SITE.description,
  },
  twitter: {
    card: 'summary_large_image',
    creator: '@wani_shola',
    title: 'Verbatim: every word said in court, on the record',
    description: SITE.description,
  },
  robots: { index: true, follow: true },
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
